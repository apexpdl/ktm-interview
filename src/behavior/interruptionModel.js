export function chooseInterruption({
  answerDurationMs,
  wordCount,
  contradictionCount,
  riskState,
  sessionSeed,
  speechConfidence,
  blankAnswer,
  currentTopic,
  repetitionScore
}) {
  const veryLongAnswer = answerDurationMs > 25000 || wordCount > 120;
  const moderatelyLong = answerDurationMs > 18000 || wordCount > 72;
  const repeating = repetitionScore > 0.34 && wordCount > 24;
  const weakFit =
    moderatelyLong &&
    (speechConfidence < 0.34 || riskState.behavioralNervousness > 0.72 || contradictionCount > 0);

  const probability =
    sessionSeed.InterruptProbability * 0.32 +
    (veryLongAnswer ? 0.18 : 0) +
    (repeating ? 0.12 : 0) +
    (weakFit ? 0.08 : 0) +
    (contradictionCount > 0 ? 0.06 : 0);

  if (blankAnswer || sessionSeed.rng() > probability) {
    return null;
  }

  if (contradictionCount > 0) {
    return sessionSeed.rng() < 0.5 ? "Hold on a second." : "Alright, that is different from earlier.";
  }

  if (veryLongAnswer || repeating) {
    return currentTopic === "career"
      ? "Okay... I understand. Just answer the question directly."
      : "Alright. Just answer the question directly.";
  }

  if (moderatelyLong && riskState.behavioralNervousness > 0.72) {
    return "Okay. One point at a time.";
  }

  return null;
}
