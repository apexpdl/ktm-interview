function clamp(value, min = 0, max = 1) {
  return Math.max(min, Math.min(max, value));
}

export function createRiskState() {
  return {
    immigrantIntentRisk: 0.3,
    financialRisk: 0.26,
    consistencyScore: 0.88,
    confidenceScore: 0.6,
    behavioralNervousness: 0.28,
    answerLengthDeviation: 0,
    knowledgeGapRisk: 0.18
  };
}

export function updateRiskState({
  riskState,
  parsedTurn,
  contradictions,
  sessionSeed,
  currentTopic
}) {
  const contradictionPenalty = contradictions.reduce((sum, item) => sum + item.severity, 0);
  const ramblingPenalty = parsedTurn.overExplaining ? 0.08 : 0;
  const silencePenalty = parsedTurn.blankAnswer ? 0.06 : 0;
  const nervousness = clamp(
    parsedTurn.fillerRatio * 2 +
      (parsedTurn.answerDurationMs > 18000 ? 0.12 : 0) +
      (parsedTurn.speechConfidence < 0.4 ? 0.12 : 0) +
      (parsedTurn.eyeContactScore < 0.45 ? 0.12 : 0)
  );

  riskState.behavioralNervousness = clamp(
    riskState.behavioralNervousness * 0.55 + nervousness * 0.45
  );
  riskState.answerLengthDeviation = clamp(
    parsedTurn.wordCount > 40 ? 0.72 : parsedTurn.wordCount < 3 ? 0.42 : 0.16
  );
  riskState.confidenceScore = clamp(
    0.7 -
      riskState.behavioralNervousness * 0.35 -
      contradictionPenalty * 0.08 -
      ramblingPenalty
  );
  riskState.consistencyScore = clamp(riskState.consistencyScore - contradictionPenalty * 0.34);
  riskState.knowledgeGapRisk = clamp(
    riskState.knowledgeGapRisk * 0.74 +
      (parsedTurn.blankAnswer ? 0.4 : parsedTurn.wordCount < 3 ? 0.28 : 0.08) * 0.26
  );

  if (parsedTurn.triggers.stayLanguage || parsedTurn.triggers.weakHomeTies) {
    riskState.immigrantIntentRisk = clamp(
      riskState.immigrantIntentRisk + 0.18 * sessionSeed.embassyProfile.relativesWeight
    );
  }

  if (parsedTurn.triggers.relativeWeight) {
    riskState.immigrantIntentRisk = clamp(
      riskState.immigrantIntentRisk + 0.08 * sessionSeed.embassyProfile.relativesWeight
    );
  }

  if (parsedTurn.triggers.lowFunds || parsedTurn.triggers.unclearFunding) {
    riskState.financialRisk = clamp(
      riskState.financialRisk + 0.14 * sessionSeed.embassyProfile.fundingWeight
    );
  }

  if (parsedTurn.blankAnswer) {
    if (currentTopic === "funding" || currentTopic === "sponsorIncome") {
      riskState.financialRisk = clamp(riskState.financialRisk + 0.1);
    }

    if (currentTopic === "university" || currentTopic === "major" || currentTopic === "career") {
      riskState.immigrantIntentRisk = clamp(riskState.immigrantIntentRisk + 0.06);
    }
  }

  riskState.financialRisk = clamp(
    riskState.financialRisk +
      contradictionPenalty * 0.08 +
      ramblingPenalty * 0.4 +
      silencePenalty * 0.2
  );

  console.log("[RISK]", { ...riskState });
  return riskState;
}

export function buildDecision({
  riskState,
  sessionSeed,
  evidence
}) {
  const variance = (sessionSeed.rng() - 0.5) * sessionSeed.ApprovalThresholdVariance;
  const riskScore =
    riskState.immigrantIntentRisk * 0.35 +
    riskState.financialRisk * 0.25 +
    (1 - riskState.consistencyScore) * 0.2 +
    riskState.behavioralNervousness * 0.1 +
    riskState.knowledgeGapRisk * 0.14 +
    Math.max(0, 2 - (evidence?.coreKnown || 0)) * 0.06 +
    variance;

  const decisionThreshold = 0.49 + sessionSeed.OfficerStrictnessIndex * 0.16;
  const approved =
    riskScore < decisionThreshold &&
    (evidence?.coreKnown || 0) >= 2 &&
    Boolean(evidence?.hasUniversityOrProgram) &&
    Boolean(evidence?.hasFundingOrPlan);

  console.log("[DECISION]", {
    riskScore,
    decisionThreshold,
    evidence
  });

  return {
    approved,
    riskScore,
    decisionThreshold,
    line: approved
      ? "Your visa is approved."
      : "I’m sorry. I cannot issue your visa today under Section 214(b).",
    passportAction: approved ? "retained" : "returned"
  };
}
