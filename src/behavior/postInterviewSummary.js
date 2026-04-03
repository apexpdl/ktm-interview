function hasText(value) {
  return String(value || "").trim().length > 0;
}

function titleCaseTopic(topic) {
  return String(topic || "")
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (char) => char.toUpperCase())
    .trim();
}

function formatTimestamp(seconds) {
  const total = Math.max(0, Math.round(seconds || 0));
  const minutes = String(Math.floor(total / 60)).padStart(2, "0");
  const remainder = String(total % 60).padStart(2, "0");
  return `${minutes}:${remainder}`;
}

function buildStrengths(snapshot) {
  const strengths = [];
  const { answers, evidence } = snapshot;

  if (hasText(answers.university?.value)) {
    strengths.push("University choice was stated clearly.");
  }

  if (hasText(answers.funding?.value) || hasText(answers.sponsorIncome?.amount)) {
    strengths.push("Funding source was identified.");
  }

  if (hasText(answers.career?.value)) {
    strengths.push("Post-study plan was described.");
  }

  if ((evidence?.coreKnown || 0) >= 3) {
    strengths.push("Officer had enough basic case detail to make a decision.");
  }

  if (snapshot.riskState.confidenceScore > 0.58) {
    strengths.push("Responses stayed reasonably controlled under pressure.");
  }

  return strengths;
}

function buildWeaknesses(snapshot) {
  const weaknesses = [];
  const { answers, contradictionTopics, riskState } = snapshot;

  if (!hasText(answers.university?.value)) {
    weaknesses.push("University or program details remained unclear.");
  }

  if (!hasText(answers.funding?.value) && !hasText(answers.sponsorIncome?.amount)) {
    weaknesses.push("Funding explanation remained weak or incomplete.");
  }

  if (!hasText(answers.career?.value)) {
    weaknesses.push("Return plan after graduation was not established clearly.");
  }

  if ((contradictionTopics || []).length) {
    weaknesses.push(
      `Inconsistency detected in ${contradictionTopics.map(titleCaseTopic).join(", ")}.`
    );
  }

  if (riskState.financialRisk > 0.58) {
    weaknesses.push("Financial credibility risk stayed elevated.");
  }

  if (riskState.immigrantIntentRisk > 0.58) {
    weaknesses.push("Home-country ties or return intent remained vulnerable.");
  }

  if (riskState.knowledgeGapRisk > 0.52) {
    weaknesses.push("Several core facts were still missing by decision time.");
  }

  return weaknesses;
}

function buildOfficerNotes(decision, snapshot, embassyProfile) {
  const reasons = [];

  if (snapshot.riskState.financialRisk < 0.4 && hasText(snapshot.answers.funding?.value)) {
    reasons.push("funding verified");
  }

  if (snapshot.riskState.immigrantIntentRisk < 0.42 && hasText(snapshot.answers.career?.value)) {
    reasons.push("return plan stated clearly");
  }

  if ((snapshot.contradictionTopics || []).length) {
    reasons.push(
      `inconsistency around ${snapshot.contradictionTopics
        .map((topic) => titleCaseTopic(topic))
        .join(", ")}`
    );
  }

  if (!reasons.length) {
    reasons.push(decision.approved ? "basic case points were sufficiently covered" : "basic case points remained weak");
  }

  return `${embassyProfile} profile. ${reasons.join(", ")} -> ${
    decision.approved ? "APPROVED" : "REFUSED"
  }`;
}

function buildAdvice(snapshot, decision) {
  const advice = [];

  if (!hasText(snapshot.answers.university?.value)) {
    advice.push("State the university and program immediately when asked.");
  }

  if (!hasText(snapshot.answers.funding?.value)) {
    advice.push("Give a direct funding answer before adding extra detail.");
  }

  if (!hasText(snapshot.answers.career?.value)) {
    advice.push("Prepare a short post-graduation plan tied to home-country work.");
  }

  if ((snapshot.contradictionTopics || []).length) {
    advice.push("Keep names, funding claims, and timelines consistent throughout.");
  }

  if (decision.approved && !advice.length) {
    advice.push("Current answer pattern was concise enough for this session.");
  }

  return advice;
}

function buildTranscript(log) {
  return (log || [])
    .filter((entry) => entry.kind !== "reaction")
    .map((entry) => ({
      timestamp: formatTimestamp(entry.seconds),
      role: entry.role,
      text: entry.text
    }));
}

export function buildInterviewSummary({
  decision,
  snapshot,
  sessionLog,
  embassyProfile,
  strictnessIndex
}) {
  const strengths = buildStrengths(snapshot);
  const weaknesses = buildWeaknesses(snapshot);
  const advice = buildAdvice(snapshot, decision);
  const transcript = buildTranscript(sessionLog);

  return {
    decisionLabel: decision.approved ? "Approved" : "Rejected",
    strengths,
    weaknesses,
    officerNotes: buildOfficerNotes(decision, snapshot, embassyProfile),
    advice,
    transcript,
    strictnessIndex,
    embassyProfile,
    riskState: snapshot.riskState,
    evidence: snapshot.evidence
  };
}
