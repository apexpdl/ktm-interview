export const SCRIPTED_QUESTIONS = Object.freeze({
  opening: ["Good morning. Documents, please."],
  university: [
    "Which university are you going to?",
    "So why this school?",
    "Tell me about this program."
  ],
  major: [
    "What will you be studying?",
    "Why this field?",
    "What was your background before this?"
  ],
  funding: [
    "Who is paying for this?",
    "How are you covering the cost?",
    "What is the funding plan?"
  ],
  sponsorIncome: [
    "What is the annual income?",
    "How much does your sponsor make?",
    "What does he earn in a year?"
  ],
  relatives: [
    "Do you have anyone in the U.S.?",
    "What status is he on?",
    "When did he move there?"
  ],
  career: [
    "What is the plan after graduation?",
    "What job do you expect back home?",
    "Why return after the program?"
  ],
  currentJob: [
    "What are you doing right now?",
    "What is your current job?",
    "How long have you been there?"
  ],
  assets: [
    "Do you have any assets?",
    "Any property in your name?",
    "What do you have back home?"
  ],
  travelHistory: [
    "Have you traveled abroad before?",
    "Any previous visas?",
    "What travel history do you have?"
  ],
  revisit: [
    "Earlier you mentioned that.",
    "Come back to that for me.",
    "Say that again."
  ]
});

export function openingRemark(intake) {
  const scholarshipText = `${intake.coa || ""} ${intake.extraNotes || ""}`.toLowerCase();
  if (/full scholarship|full ride|fully funded|100%|assistantship/i.test(scholarshipText)) {
    return intake.university ? `Full scholarship at ${intake.university}?` : "Full scholarship?";
  }

  if (intake.university) {
    return `Student visa. ${intake.university}.`;
  }

  return "Student visa?";
}

export function shortQuestion(topic, index = 0) {
  const set = SCRIPTED_QUESTIONS[topic] || SCRIPTED_QUESTIONS.career;
  return set[index % set.length];
}
