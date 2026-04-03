import { openingRemark } from "../dialogue/scriptedQuestions.js";
import { buildPromptForTopic, selectNextTopic } from "../dialogue/followUpTree.js";
import {
  createTopicMemory,
  markContradiction,
  markQuestionAsked,
  storeAnswer
} from "./topicMemory.js";
import { detectContradictions } from "../dialogue/contradictionDetector.js";
import { chooseInterruption } from "./interruptionModel.js";
import { buildDecision, createRiskState, updateRiskState } from "./riskModel.js";

const UNIVERSITY_PATTERN =
  /\b([A-Z][A-Za-z&.'-]+(?:\s+[A-Z][A-Za-z&.'-]+){0,5}\s+(?:University|College|Institute|State|School))\b/;
const MAJOR_PATTERN =
  /\b(computer science|data science|information systems|electrical engineering|civil engineering|mechanical engineering|business analytics|mba|finance|public health|biology|chemistry|physics|economics)\b/i;
const FUNDING_PATTERN =
  /\b(parent|parents|father|mother|brother|sister|uncle|aunt|self|loan|scholarship|assistantship|bank)\b/i;
const RELATIVE_PATTERN =
  /\b(brother|sister|uncle|aunt|cousin|husband|wife|fiance|fiancée|spouse)\b/i;
const STATUS_PATTERN =
  /\b(citizen|green card|permanent resident|f-1|h-1b|h1b|opt|student|visitor)\b/i;
const INCOME_PATTERN = /\b(\d{2,3}(?:,\d{3})+|\d{4,6})\b/;
const RETURN_PATTERN = /\b(return|come back|work in|job in|back home|home country)\b/i;
const HUMOR_PATTERN = /\b(haha|lol|joke|funny)\b/i;
const STAY_PATTERN = /\b(stay in the u\.?s\.?|better life|settle|live there permanently)\b/i;

function normalizeText(value) {
  return String(value || "").trim();
}

function hasContent(value) {
  return normalizeText(value).length > 0;
}

function countWords(text) {
  return normalizeText(text).split(/\s+/).filter(Boolean).length;
}

function countFillers(text) {
  return text.match(/\b(uh|um|like|actually|you know|basically)\b/gi)?.length || 0;
}

function repetitionScore(text) {
  const words = normalizeText(text).toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) {
    return 0;
  }
  const uniqueWords = new Set(words);
  return 1 - uniqueWords.size / words.length;
}

function parseEntities(text) {
  const cleaned = normalizeText(text);
  const university = cleaned.match(UNIVERSITY_PATTERN)?.[1] || "";
  const major = cleaned.match(MAJOR_PATTERN)?.[1] || "";
  const fundingSource = cleaned.match(FUNDING_PATTERN)?.[1] || "";
  const relativeMention = cleaned.match(RELATIVE_PATTERN)?.[1] || "";
  const relativeStatus = cleaned.match(STATUS_PATTERN)?.[1] || "";
  const sponsorIncome = cleaned.match(INCOME_PATTERN)?.[1]?.replace(/,/g, "") || "";

  return {
    university,
    major,
    fundingSource,
    relativeMention,
    relativeStatus,
    sponsorIncome
  };
}

function deriveTurnMetrics({
  text,
  answerDurationMs,
  gaze
}) {
  const wordCount = countWords(text);
  const fillerCount = countFillers(text);
  const fillerRatio = wordCount ? fillerCount / wordCount : 0;
  const repeated = repetitionScore(text);
  const blankAnswer = wordCount === 0;
  const overExplaining = wordCount > 52 || answerDurationMs > 18000;
  const speechConfidence = Math.max(
    0,
    Math.min(
      1,
      0.82 -
        fillerRatio * 1.1 -
        repeated * 0.18 -
        (overExplaining ? 0.14 : 0) -
        (blankAnswer ? 0.22 : 0)
    )
  );

  return {
    wordCount,
    fillerRatio,
    repetitionScore: repeated,
    blankAnswer,
    overExplaining,
    answerDurationMs,
    speechConfidence,
    eyeContactScore: gaze.eyeContactScore,
    triggers: {
      stayLanguage: STAY_PATTERN.test(text),
      weakHomeTies: !RETURN_PATTERN.test(text) && /career|job|return/i.test(text),
      relativeWeight: Boolean(parseEntities(text).relativeMention),
      lowFunds: /\bloan|borrow|sell property|property sale\b/i.test(text),
      unclearFunding: /\bnot sure|maybe|probably|somehow\b/i.test(text),
      humor: HUMOR_PATTERN.test(text)
    }
  };
}

function determineTopicStorage(topic, intake, entities, text) {
  switch (topic) {
    case "opening":
      return { value: text };
    case "university":
      return { value: entities.university || intake.university || text };
    case "major":
      return { value: entities.major || text };
    case "funding":
      return { value: entities.fundingSource || intake.coa || text };
    case "sponsorIncome":
      return { amount: entities.sponsorIncome || "" };
    case "relatives":
      return {
        value: entities.relativeMention || intake.relativesInUs || text,
        status: entities.relativeStatus || ""
      };
    case "career":
      return { value: text };
    default:
      return { value: text };
  }
}

function evaluateEvidence({ intake, memory }) {
  const universityValue = memory.answers.university?.value || intake.university;
  const fundingValue = memory.answers.funding?.value || intake.coa;
  const relativeValue = memory.answers.relatives?.value || intake.relativesInUs;
  const majorValue = memory.answers.major?.value;
  const careerValue = memory.answers.career?.value || memory.answers.currentJob?.value;
  const sponsorIncome = memory.answers.sponsorIncome?.amount;

  const coreKnown = [
    hasContent(universityValue),
    hasContent(majorValue),
    hasContent(fundingValue) || hasContent(sponsorIncome),
    hasContent(relativeValue),
    hasContent(careerValue)
  ].filter(Boolean).length;

  return {
    coreKnown,
    hasUniversityOrProgram: hasContent(universityValue) || hasContent(majorValue),
    hasFundingOrPlan:
      hasContent(fundingValue) || hasContent(sponsorIncome) || hasContent(careerValue),
    hasRelativesInfo: hasContent(relativeValue)
  };
}

function buildMicroReaction({
  contradictions,
  parsedTurn,
  currentTopic,
  intake
}) {
  if (currentTopic === "opening") {
    return openingRemark(intake);
  }

  if (contradictions.length) {
    return "Hmm.";
  }

  if (parsedTurn.triggers.humor) {
    return "";
  }

  if (currentTopic === "funding" && parsedTurn.blankAnswer) {
    return "";
  }

  if (currentTopic === "relatives" && parsedTurn.triggers.relativeWeight) {
    return "";
  }

  return "";
}

function chooseExpression({
  contradictions,
  parsedTurn
}) {
  if (contradictions.length) {
    return "skeptical";
  }
  if (parsedTurn.triggers.humor) {
    return "smirk";
  }
  if (parsedTurn.overExplaining) {
    return "lean";
  }
  return "typing";
}

export function createBehavioralEngine({ intake, sessionSeed }) {
  const memory = createTopicMemory();
  const riskState = createRiskState();
  let currentTopic = "opening";
  let currentQuestion = "Good morning. Documents, please.";
  let askedCount = 0;

  function beginInterview() {
    markQuestionAsked(memory, "opening", currentQuestion);
    askedCount += 1;
    console.log("[TOPIC]", "opening");
    return {
      topic: "opening",
      prompt: currentQuestion,
      expression: "idle"
    };
  }

  function receiveApplicantAnswer({
    text,
    answerDurationMs,
    gaze
  }) {
    const normalized = normalizeText(text);
    const entities = parseEntities(normalized);
    const parsedTurn = deriveTurnMetrics({
      text: normalized,
      answerDurationMs,
      gaze
    });
    const contradictions = detectContradictions(memory, entities);

    for (const contradiction of contradictions) {
      markContradiction(memory, contradiction.topic);
    }

    storeAnswer(
      memory,
      currentTopic,
      determineTopicStorage(currentTopic, intake, entities, normalized)
    );

    updateRiskState({
      riskState,
      parsedTurn,
      contradictions,
      sessionSeed,
      currentTopic
    });

    const interruption = chooseInterruption({
      answerDurationMs,
      wordCount: parsedTurn.wordCount,
      contradictionCount: contradictions.length,
      riskState,
      sessionSeed,
      speechConfidence: parsedTurn.speechConfidence,
      blankAnswer: parsedTurn.blankAnswer,
      currentTopic,
      repetitionScore: parsedTurn.repetitionScore
    });

    const evidence = evaluateEvidence({
      intake,
      memory
    });

    riskState.knowledgeGapRisk = Math.max(
      0,
      Math.min(1, 0.78 - evidence.coreKnown * 0.16 + (parsedTurn.blankAnswer ? 0.06 : 0))
    );

    const highRisk =
      riskState.immigrantIntentRisk > 0.86 ||
      riskState.financialRisk > 0.84 ||
      riskState.consistencyScore < 0.34;
    const hasDecisionBasis = evidence.coreKnown >= 2;
    const hardQuestionFloor = hasDecisionBasis ? 4 : 6;
    const shouldDecide =
      highRisk ||
      (askedCount >= Math.max(sessionSeed.targetQuestionCount, hardQuestionFloor) &&
        (hasDecisionBasis || askedCount >= 7)) ||
      (askedCount >= 4 &&
        (Date.now() - (memory.questionHistory[0]?.askedAt || Date.now())) >
          sessionSeed.targetDurationMs &&
        (hasDecisionBasis || askedCount >= 7));

    console.log("[TRANSCRIPT]", normalized);

    if (shouldDecide) {
      return {
        decision: buildDecision({
          riskState,
          sessionSeed,
          evidence
        }),
        microReaction: buildMicroReaction({
          contradictions,
          parsedTurn,
          currentTopic,
          intake
        }),
        interruption,
        expression: chooseExpression({ contradictions, parsedTurn }),
        debug: {
          currentTopic,
          riskState: { ...riskState },
          contradictions,
          evidence
        }
      };
    }

    const nextTopic = selectNextTopic({
      memory,
      intake,
      riskState,
      entities,
      contradictions,
      sessionSeed,
      currentTopic
    });
    currentTopic = nextTopic;
    currentQuestion = buildPromptForTopic({
      topic: nextTopic,
      intake,
      memory
    });
    markQuestionAsked(memory, nextTopic, currentQuestion);
    askedCount += 1;

    console.log("[TOPIC]", nextTopic);

    return {
      microReaction: buildMicroReaction({
        contradictions,
        parsedTurn,
        currentTopic,
        intake
      }),
      interruption,
      nextTurn: {
        topic: nextTopic,
        prompt: currentQuestion
      },
      expression: chooseExpression({ contradictions, parsedTurn }),
      debug: {
        currentTopic: nextTopic,
        riskState: { ...riskState },
        contradictions,
        evidence
      }
    };
  }

  return {
    beginInterview,
    receiveApplicantAnswer,
    getDebugSnapshot() {
      const evidence = evaluateEvidence({
        intake,
        memory
      });

      return {
        currentTopic,
        riskState: { ...riskState },
        askedCount,
        askedTopics: { ...memory.askedTopics },
        answers: { ...memory.answers },
        evidence,
        contradictionTopics: Array.from(memory.contradictionTopics),
        questionHistory: memory.questionHistory.map((entry) => ({ ...entry }))
      };
    }
  };
}
