export const STATES = Object.freeze({
  IDLE: "IDLE",
  PREP: "PREP",
  OFFICER_READY: "OFFICER_READY",
  OFFICER_SPEAKING: "OFFICER_SPEAKING",
  LISTENING: "LISTENING",
  PROCESSING: "PROCESSING",
  DECISION_PENDING: "DECISION_PENDING",
  DECISION: "DECISION",
  POST_DECISION: "POST_DECISION",
  SUMMARY_DISPLAY: "SUMMARY_DISPLAY",
  COMPLETE: "COMPLETE"
});

const ALLOWED_TRANSITIONS = Object.freeze({
  [STATES.IDLE]: [STATES.PREP],
  [STATES.PREP]: [STATES.OFFICER_READY],
  [STATES.OFFICER_READY]: [STATES.OFFICER_SPEAKING, STATES.DECISION_PENDING],
  [STATES.OFFICER_SPEAKING]: [STATES.LISTENING, STATES.DECISION_PENDING],
  [STATES.LISTENING]: [STATES.PROCESSING, STATES.DECISION_PENDING],
  [STATES.PROCESSING]: [STATES.OFFICER_READY, STATES.DECISION_PENDING],
  [STATES.DECISION_PENDING]: [STATES.DECISION],
  [STATES.DECISION]: [STATES.POST_DECISION],
  [STATES.POST_DECISION]: [STATES.SUMMARY_DISPLAY],
  [STATES.SUMMARY_DISPLAY]: [STATES.COMPLETE],
  [STATES.COMPLETE]: [STATES.PREP, STATES.IDLE]
});

export class InterviewStateMachine {
  constructor(initialState = STATES.IDLE) {
    this.currentState = initialState;
    this.listeners = new Set();
    console.log("[STATE]", this.currentState);
  }

  canTransition(nextState) {
    return (ALLOWED_TRANSITIONS[this.currentState] || []).includes(nextState);
  }

  transition(nextState, reason, detail = {}) {
    if (!this.canTransition(nextState)) {
      const error = `Invalid state transition: ${this.currentState} -> ${nextState}`;
      console.error("[STATE]", error, { reason, detail });
      throw new Error(error);
    }

    const previousState = this.currentState;
    this.currentState = nextState;
    console.log("[STATE]", `${previousState} -> ${nextState}`, { reason, detail });

    for (const listener of this.listeners) {
      listener({
        previousState,
        nextState,
        reason,
        detail
      });
    }
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
