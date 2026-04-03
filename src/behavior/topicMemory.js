const TOPICS = [
  "opening",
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

export function createTopicMemory() {
  return {
    askedTopics: Object.fromEntries(TOPICS.map((topic) => [topic, false])),
    answers: {},
    questionHistory: [],
    contradictionTopics: new Set()
  };
}

export function markQuestionAsked(memory, topic, question) {
  memory.askedTopics[topic] = true;
  memory.questionHistory.push({
    topic,
    question,
    askedAt: Date.now()
  });
}

export function storeAnswer(memory, topic, payload) {
  memory.answers[topic] = {
    ...(memory.answers[topic] || {}),
    ...payload
  };
}

export function markContradiction(memory, topic) {
  if (topic) {
    memory.contradictionTopics.add(topic);
  }
}

export function clearContradiction(memory, topic) {
  memory.contradictionTopics.delete(topic);
}

export function topicWasAsked(memory, topic) {
  return Boolean(memory.askedTopics[topic]);
}
