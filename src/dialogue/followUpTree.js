import { shortQuestion } from "./scriptedQuestions.js";
import { topicWasAsked } from "../behavior/topicMemory.js";

function weightedPick(items, rng) {
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  let cursor = rng() * total;
  for (const item of items) {
    cursor -= item.weight;
    if (cursor <= 0) {
      return item;
    }
  }
  return items[items.length - 1];
}

function orderedFallback(memory) {
  const orderedTopics = [
    "university",
    "major",
    "funding",
    "sponsorIncome",
    "relatives",
    "career",
    "currentJob",
    "assets",
    "travelHistory"
  ];

  return orderedTopics.find((topic) => !topicWasAsked(memory, topic)) || "career";
}

function revisitCandidate(memory, currentTopic) {
  const revisitPool = memory.questionHistory
    .map((entry) => entry.topic)
    .filter((topic, index, allTopics) => topic !== "opening" && topic !== currentTopic && allTopics.indexOf(topic) === index);

  return revisitPool[0] || "career";
}

export function selectNextTopic({
  memory,
  intake,
  riskState,
  entities,
  contradictions,
  sessionSeed,
  currentTopic
}) {
  if (contradictions.length) {
    return contradictions[0].topic || "career";
  }

  if (
    memory.questionHistory.length > 3 &&
    sessionSeed.rng() < sessionSeed.TopicRevisitChance &&
    sessionSeed.rng() < riskState.immigrantIntentRisk + riskState.financialRisk * 0.4
  ) {
    return revisitCandidate(memory, currentTopic);
  }

  if (currentTopic === "opening") {
    if (intake.university || entities.university) {
      return "university";
    }
    if (intake.coa || entities.fundingSource) {
      return "funding";
    }
    return "university";
  }

  if (entities.fundingSource && !topicWasAsked(memory, "sponsorIncome")) {
    return "sponsorIncome";
  }

  if ((intake.relativesInUs || entities.relativeMention) && !topicWasAsked(memory, "relatives")) {
    return "relatives";
  }

  if (entities.major && !topicWasAsked(memory, "major")) {
    return "major";
  }

  const weightedTopics = [
    {
      topic: "university",
      weight: !topicWasAsked(memory, "university")
        ? 1.1 * sessionSeed.embassyProfile.universityWeight
        : 0.15
    },
    {
      topic: "major",
      weight: !topicWasAsked(memory, "major") ? 1 : 0.18
    },
    {
      topic: "funding",
      weight: !topicWasAsked(memory, "funding")
        ? 1.2 * sessionSeed.embassyProfile.fundingWeight
        : 0.12
    },
    {
      topic: "sponsorIncome",
      weight: !topicWasAsked(memory, "sponsorIncome")
        ? 0.9 * sessionSeed.embassyProfile.fundingWeight
        : 0.1
    },
    {
      topic: "relatives",
      weight: !topicWasAsked(memory, "relatives")
        ? 0.95 * sessionSeed.embassyProfile.relativesWeight
        : 0.1
    },
    {
      topic: "career",
      weight: !topicWasAsked(memory, "career") ? 1 : 0.24 + riskState.immigrantIntentRisk
    },
    {
      topic: "currentJob",
      weight: !topicWasAsked(memory, "currentJob") ? 0.74 : 0.12
    },
    {
      topic: "assets",
      weight: !topicWasAsked(memory, "assets")
        ? 0.5 + riskState.financialRisk * 0.6
        : 0.08
    },
    {
      topic: "travelHistory",
      weight: !topicWasAsked(memory, "travelHistory") ? 0.38 : 0.08
    }
  ];

  const availableTopics = weightedTopics.filter((item) => !topicWasAsked(memory, item.topic));
  if (!availableTopics.length) {
    return revisitCandidate(memory, currentTopic);
  }

  const pick = weightedPick(availableTopics, sessionSeed.rng);
  return pick?.topic || orderedFallback(memory);
}

export function buildPromptForTopic({ topic, intake, memory }) {
  const timesAsked = memory.questionHistory.filter((entry) => entry.topic === topic).length;

  if (topic === "university") {
    if (intake.university && !memory.answers.university?.value) {
      return `You are going to ${intake.university}. Why this school?`;
    }
    if (memory.answers.university?.value && !memory.answers.major?.value) {
      return "What will you study there?";
    }
    return shortQuestion("university", timesAsked);
  }

  if (topic === "funding") {
    if (intake.coa && !memory.answers.funding?.value) {
      return "Who is covering that amount?";
    }
    if (memory.answers.funding?.value && !memory.answers.sponsorIncome?.amount) {
      return "What does your sponsor earn?";
    }
    return shortQuestion("funding", timesAsked);
  }

  if (topic === "relatives" && intake.relativesInUs && !memory.answers.relatives?.value) {
    return "You mentioned family in the U.S.?";
  }

  if (topic === "career" && memory.answers.major?.value) {
    return "After that program, what is the plan back home?";
  }

  if (topic === "currentJob" && intake.extraNotes) {
    return "Tell me about what you are doing now.";
  }

  return shortQuestion(topic, timesAsked);
}
