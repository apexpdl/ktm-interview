export function createDelayModel(rng) {
  function range(min, max) {
    return Math.round(min + (max - min) * rng());
  }

  return {
    preQuestionPause() {
      return range(220, 600);
    },
    questionLeadIn() {
      return range(320, 760);
    },
    typingPause(probability) {
      return rng() < probability ? range(2100, 5000) : range(1500, 3500);
    },
    decisionPause() {
      return range(2000, 6000);
    }
  };
}
