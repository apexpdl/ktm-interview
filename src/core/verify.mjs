import { buildModelBundle } from "../data/probabilisticModel.js";
import { PUBLIC_REPORTS_SAMPLE } from "../data/publicReportsSample.js";
import { seedSession } from "./sessionSeeder.js";
import { InterviewStateMachine, STATES } from "./stateMachine.js";
import { createBehavioralEngine } from "../behavior/behavioralEngine.js";

if (typeof globalThis.crypto === "undefined") {
  globalThis.crypto = (await import("node:crypto")).webcrypto;
}

const model = buildModelBundle(PUBLIC_REPORTS_SAMPLE).active;
const intake = {
  name: "Test Applicant",
  university: "Arizona State University",
  coa: "28000 after full scholarship",
  relativesInUs: "Brother on F-1 in Texas",
  extraNotes: "Return to Nepal after graduation."
};

const stateMachine = new InterviewStateMachine(STATES.IDLE);
stateMachine.transition(STATES.PREP, "verify boot");
stateMachine.transition(STATES.OFFICER_READY, "verify pre");
stateMachine.transition(STATES.OFFICER_SPEAKING, "verify speaking");
stateMachine.transition(STATES.LISTENING, "verify listening");
stateMachine.transition(STATES.PROCESSING, "verify processing");
stateMachine.transition(STATES.OFFICER_READY, "verify back to ready");
stateMachine.transition(STATES.DECISION_PENDING, "verify pending");
stateMachine.transition(STATES.DECISION, "verify decision");
stateMachine.transition(STATES.POST_DECISION, "verify post decision");
stateMachine.transition(STATES.SUMMARY_DISPLAY, "verify summary");
stateMachine.transition(STATES.COMPLETE, "verify complete");

const sessionSeed = seedSession({
  intake,
  officerId: "young-indian-vo",
  model
});

const engine = createBehavioralEngine({
  intake,
  sessionSeed,
  model
});

engine.beginInterview();
const outcome = engine.receiveApplicantAnswer({
  text: "Here you go officer.",
  answerDurationMs: 1500,
  gaze: { eyeContactScore: 0.56 }
});

console.log(
  JSON.stringify(
    {
      state: stateMachine.currentState,
      profile: sessionSeed.embassyProfile.id,
      nextTopic: outcome.nextTurn?.topic || "decision",
      approved: outcome.decision?.approved ?? null
    },
    null,
    2
  )
);
