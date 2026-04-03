import { createBehavioralEngine } from "./src/behavior/behavioralEngine.js";

export function createConsularInterviewEngine({ intake, sessionSeed, model }) {
  return createBehavioralEngine({
    intake,
    sessionSeed,
    model
  });
}
