import { ACTIVE_MODEL } from "./src/data/generatedModel.js";
import { InterviewStateMachine, STATES } from "./src/core/stateMachine.js";
import { seedSession } from "./src/core/sessionSeeder.js";
import { createConsularInterviewEngine } from "./engine.js";
import { createCharacterSystem, OFFICER_OPTIONS } from "./character.js";
import { createSpeechSystem } from "./speech.js";
import { buildInterviewSummary } from "./src/behavior/postInterviewSummary.js";

const elements = {
  app: document.querySelector("#app"),
  intakeStage: document.querySelector("#intakeStage"),
  interviewStage: document.querySelector("#interviewStage"),
  startButton: document.querySelector("#startButton"),
  intakeNotice: document.querySelector("#intakeNotice"),
  setupForm: document.querySelector("#setupForm"),
  officerSelect: document.querySelector("#officerSelect"),
  tokenNumber: document.querySelector("#tokenNumber"),
  windowNumber: document.querySelector("#windowNumber"),
  statusBadge: document.querySelector("#statusBadge"),
  officerLine: document.querySelector("#officerLine"),
  transcriptLine: document.querySelector("#transcriptLine"),
  typingFallback: document.querySelector("#typingFallback"),
  fallbackNote: document.querySelector("#fallbackNote"),
  preOverlay: document.querySelector("#preOverlay"),
  preToken: document.querySelector("#preToken"),
  preMessage: document.querySelector("#preMessage"),
  avatarMount: document.querySelector("#avatarMount"),
  passportCard: document.querySelector("#passportCard"),
  decisionOverlay: document.querySelector("#decisionOverlay"),
  decisionLine: document.querySelector("#decisionLine"),
  summaryOverlay: document.querySelector("#summaryOverlay"),
  summaryDecision: document.querySelector("#summaryDecision"),
  summaryStrengths: document.querySelector("#summaryStrengths"),
  summaryWeaknesses: document.querySelector("#summaryWeaknesses"),
  summaryNotes: document.querySelector("#summaryNotes"),
  summaryAdvice: document.querySelector("#summaryAdvice"),
  summaryTranscript: document.querySelector("#summaryTranscript"),
  exportSummaryButton: document.querySelector("#exportSummaryButton"),
  printSummaryButton: document.querySelector("#printSummaryButton"),
  resetButton: document.querySelector("#resetButton"),
  debugLine: document.querySelector("#debugLine"),
  hiddenVideo: document.querySelector("#hiddenVideo")
};

const runtime = {
  selectedOfficerId: "auto",
  stateMachine: new InterviewStateMachine(STATES.IDLE),
  sessionSeed: null,
  engine: null,
  speech: null,
  character: null,
  answerStartMs: 0,
  lastTranscript: "",
  speechSupported: true,
  speaking: false,
  sessionStartedAt: 0,
  sessionLog: [],
  latestSummary: null
};

function formatRiskSummary(riskState) {
  if (!riskState) {
    return "";
  }
  return `risk ${riskState.immigrantIntentRisk.toFixed(2)}/${riskState.financialRisk.toFixed(2)}`;
}

function sleep(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function updateDebugLine(extra = "") {
  const suffix = extra ? ` | ${extra}` : "";
  const strictness = runtime.sessionSeed
    ? ` | strict ${runtime.sessionSeed.OfficerStrictnessIndex.toFixed(2)}`
    : "";
  elements.debugLine.textContent = `STATE ${runtime.stateMachine.currentState}${strictness}${suffix}`;
}

function elapsedSeconds() {
  if (!runtime.sessionStartedAt) {
    return 0;
  }
  return (Date.now() - runtime.sessionStartedAt) / 1000;
}

function logSessionEntry(role, text, kind = "turn") {
  if (!text) {
    return;
  }
  runtime.sessionLog.push({
    role,
    text,
    kind,
    seconds: elapsedSeconds()
  });
}

function setStage(stageName) {
  const intakeActive = stageName === "intake";
  elements.app.dataset.stage = stageName;
  elements.intakeStage.classList.toggle("is-active", intakeActive);
  elements.interviewStage.classList.toggle("is-active", !intakeActive);
  elements.intakeStage.setAttribute("aria-hidden", String(!intakeActive));
  elements.interviewStage.setAttribute("aria-hidden", String(intakeActive));
}

function setStatus(text) {
  elements.statusBadge.textContent = text;
}

function setTranscript(text, mode = "live") {
  elements.transcriptLine.textContent = text || "";
  elements.transcriptLine.dataset.mode = mode;
}

function intakePayload() {
  const formData = new FormData(elements.setupForm);
  return {
    name: String(formData.get("name") || "").trim(),
    university: String(formData.get("university") || "").trim(),
    coa: String(formData.get("coa") || "").trim(),
    relativesInUs: String(formData.get("relativesInUs") || "").trim(),
    extraNotes: String(formData.get("extraNotes") || "").trim()
  };
}

function renderOfficerSelector() {
  elements.officerSelect.replaceChildren();
  for (const option of OFFICER_OPTIONS) {
    const node = document.createElement("option");
    node.value = option.id;
    node.textContent = option.label;
    node.selected = runtime.selectedOfficerId === option.id;
    elements.officerSelect.appendChild(node);
  }
}

function enableTypingFallback(message) {
  runtime.speechSupported = false;
  elements.fallbackNote.hidden = false;
  elements.fallbackNote.textContent = message;
  elements.typingFallback.hidden = false;
}

function resetInterviewSurface() {
  elements.decisionOverlay.hidden = true;
  elements.summaryOverlay.hidden = true;
  elements.preOverlay.hidden = true;
  elements.passportCard.dataset.action = "waiting";
  elements.decisionLine.textContent = "";
  elements.officerLine.textContent = "Waiting.";
  setTranscript("", "live");
  setStatus("Waiting");
  elements.fallbackNote.hidden = true;
  elements.typingFallback.hidden = true;
  elements.typingFallback.value = "";
  elements.summaryDecision.textContent = "Decision";
  elements.summaryStrengths.replaceChildren();
  elements.summaryWeaknesses.replaceChildren();
  elements.summaryAdvice.replaceChildren();
  elements.summaryNotes.textContent = "";
  elements.summaryTranscript.replaceChildren();
  runtime.sessionLog = [];
  runtime.latestSummary = null;
}

function renderSummaryList(target, items) {
  target.replaceChildren();
  const rows = items.length ? items : ["None recorded."];
  for (const item of rows) {
    const entry = document.createElement("li");
    entry.textContent = item;
    target.appendChild(entry);
  }
}

function renderSummaryTranscript(entries) {
  elements.summaryTranscript.replaceChildren();
  for (const entry of entries) {
    const row = document.createElement("div");
    row.className = "summary-transcript__entry";

    const time = document.createElement("span");
    time.className = "summary-transcript__time";
    time.textContent = entry.timestamp;

    const role = document.createElement("span");
    role.className = "summary-transcript__role";
    role.textContent = entry.role;

    const text = document.createElement("div");
    text.className = "summary-transcript__text";
    text.textContent = entry.text;

    row.append(time, role, text);
    elements.summaryTranscript.appendChild(row);
  }
}

function renderSummary(summary) {
  elements.summaryDecision.textContent = summary.decisionLabel;
  renderSummaryList(elements.summaryStrengths, summary.strengths);
  renderSummaryList(elements.summaryWeaknesses, summary.weaknesses);
  renderSummaryList(elements.summaryAdvice, summary.advice);
  elements.summaryNotes.textContent = summary.officerNotes;
  renderSummaryTranscript(summary.transcript);
}

function buildSummaryText(summary) {
  const lines = [
    `Decision: ${summary.decisionLabel}`,
    `Embassy Profile: ${summary.embassyProfile}`,
    `Strictness Index: ${summary.strictnessIndex.toFixed(2)}`,
    "",
    "Strengths:"
  ];

  for (const item of summary.strengths.length ? summary.strengths : ["None recorded."]) {
    lines.push(`- ${item}`);
  }

  lines.push("", "Weaknesses / Red Flags:");
  for (const item of summary.weaknesses.length ? summary.weaknesses : ["None recorded."]) {
    lines.push(`- ${item}`);
  }

  lines.push("", `Officer Notes: ${summary.officerNotes}`, "", "Advice / Reflection:");
  for (const item of summary.advice.length ? summary.advice : ["None recorded."]) {
    lines.push(`- ${item}`);
  }

  lines.push("", "Transcript:");
  for (const entry of summary.transcript) {
    lines.push(`${entry.timestamp} ${entry.role}: ${entry.text}`);
  }

  return lines.join("\n");
}

async function speakLine(text, mode = "speaking") {
  runtime.speaking = true;
  runtime.character?.setMode(mode);
  elements.officerLine.textContent = text;
  await runtime.speech.output.speak(text, {
    onStart: () => {
      setStatus("Speaking");
      runtime.character?.setMode(mode);
    },
    onEnd: () => runtime.character?.setMode("typing")
  });
  runtime.speaking = false;
}

async function startListeningCycle() {
  runtime.stateMachine.transition(STATES.LISTENING, "speech cycle start");
  runtime.answerStartMs = performance.now();
  setStatus("Listening");
  setTranscript("Heard: ", "interim");
  runtime.character?.setMode("listening");
  updateDebugLine("listening");

  if (!runtime.speechSupported) {
    enableTypingFallback("Voice not supported in this browser.");
    elements.typingFallback.focus();
    return;
  }

  const started = runtime.speech.recognition.start();
  console.log("[RECOGNIZER_STATUS]", started ? "started" : "start-failed");
  if (!started) {
    enableTypingFallback("Voice not supported in this browser.");
    elements.typingFallback.focus();
  }
}

async function deliverOfficerTurn(turn, leadLines = []) {
  if (runtime.stateMachine.currentState === STATES.PROCESSING) {
    runtime.stateMachine.transition(STATES.OFFICER_READY, "processing complete", {
      topic: turn.topic
    });
  }

  if (runtime.stateMachine.currentState !== STATES.OFFICER_READY) {
    throw new Error(`Officer turn requested from ${runtime.stateMachine.currentState}`);
  }

  console.log("[TOPIC]", turn.topic);
  runtime.stateMachine.transition(STATES.OFFICER_SPEAKING, "officer prompt", { topic: turn.topic });
  updateDebugLine(`topic ${turn.topic}`);
  await sleep(runtime.speech.delays.preQuestionPause());

  for (const line of leadLines.filter(Boolean)) {
    logSessionEntry("Officer", line, "reaction");
    await speakLine(line, "typing");
    await sleep(220);
  }

  logSessionEntry("Officer", turn.prompt, "question");
  await speakLine(turn.prompt, "speaking");
  await sleep(520);
  await startListeningCycle();
}

async function runPreInterview() {
  setStage("interview");
  runtime.stateMachine.transition(STATES.PREP, "start clicked");
  setStatus("Queue");
  elements.preOverlay.hidden = false;
  elements.preToken.textContent = runtime.sessionSeed.tokenNumber;
  elements.preMessage.textContent = `Token ${runtime.sessionSeed.tokenNumber}. Proceed to window ${runtime.sessionSeed.windowNumber}.`;
  await runtime.speech.room.start();
  await sleep(1200);
  elements.preMessage.textContent = "Wait for the officer.";
  runtime.character?.setMode("typing");
  await sleep(2000 + runtime.sessionSeed.rng() * 3000);
  runtime.stateMachine.transition(STATES.OFFICER_READY, "pre interview complete");
  runtime.character?.setMode("typing");
  await sleep(420);
  runtime.character?.setMode("idle");
  elements.preOverlay.hidden = true;
}

async function deliverDecision(outcome, leadLines) {
  if (runtime.stateMachine.currentState === STATES.PROCESSING) {
    runtime.stateMachine.transition(STATES.OFFICER_READY, "decision preparation");
  }

  if (runtime.stateMachine.currentState === STATES.OFFICER_READY) {
    runtime.stateMachine.transition(STATES.OFFICER_SPEAKING, "decision prelude");
    for (const line of leadLines.filter(Boolean)) {
      logSessionEntry("Officer", line, "reaction");
      await speakLine(line, outcome.expression || "typing");
      await sleep(200);
    }
  }

  runtime.stateMachine.transition(STATES.DECISION_PENDING, "decision triggered", outcome.decision);
  console.log("[DECISION_TRIGGER]", outcome.decision);
  updateDebugLine("decision pending");
  runtime.character?.setMode("typing");
  await sleep(runtime.speech.delays.decisionPause());
  runtime.stateMachine.transition(STATES.DECISION, "deliver decision");
  setStatus("Decision");
  runtime.character?.setMode("decision");
  logSessionEntry("Officer", outcome.decision.line, "decision");
  await speakLine(outcome.decision.line, "decision");
  elements.passportCard.dataset.action = outcome.decision.passportAction;
  elements.decisionLine.textContent = outcome.decision.line;
  elements.decisionOverlay.hidden = false;
  await sleep(680);
  runtime.stateMachine.transition(STATES.POST_DECISION, "decision animation complete");
  elements.decisionOverlay.hidden = true;

  const summary = buildInterviewSummary({
    decision: outcome.decision,
    snapshot: runtime.engine.getDebugSnapshot(),
    sessionLog: runtime.sessionLog,
    embassyProfile: runtime.sessionSeed.embassyProfile.id,
    strictnessIndex: runtime.sessionSeed.OfficerStrictnessIndex
  });
  runtime.latestSummary = summary;
  renderSummary(summary);
  runtime.stateMachine.transition(STATES.SUMMARY_DISPLAY, "summary visible");
  elements.summaryOverlay.hidden = false;
  setStatus("Summary");
  runtime.stateMachine.transition(STATES.COMPLETE, "session complete");
  updateDebugLine("complete");
}

async function repeatForMissedAudio() {
  if (runtime.stateMachine.currentState === STATES.PROCESSING) {
    runtime.stateMachine.transition(STATES.OFFICER_READY, "repeat capture");
  }

  await deliverOfficerTurn(
    {
      topic: "repeat",
      prompt: "I didn't catch that. Please repeat."
    },
    []
  );
}

async function handleApplicantTurn(text, meta = {}) {
  if (runtime.stateMachine.currentState !== STATES.LISTENING) {
    return;
  }

  runtime.speech.recognition.stop();
  runtime.stateMachine.transition(STATES.PROCESSING, "applicant turn captured");
  setStatus("Processing");
  runtime.character?.setMode("processing");
  runtime.lastTranscript = text || "";
  console.log("[TranscriptLength]", runtime.lastTranscript.length);

  if (!runtime.lastTranscript) {
    setTranscript("You: ", "final");
    await sleep(runtime.speech.delays.typingPause(1));
    await repeatForMissedAudio();
    return;
  }

  logSessionEntry("Applicant", runtime.lastTranscript, "answer");
  setTranscript(`You: ${runtime.lastTranscript}`, "final");
  console.log("[TRANSCRIPT]", runtime.lastTranscript);

  const outcome = runtime.engine.receiveApplicantAnswer({
    text: runtime.lastTranscript,
    answerDurationMs: performance.now() - runtime.answerStartMs,
    gaze: runtime.speech.gaze.getSnapshot()
  });

  console.log("[DEBUG]", outcome.debug);
  console.log("[InterruptTriggered]", Boolean(outcome.interruption));
  updateDebugLine(
    `${outcome.debug?.currentTopic || "processing"} | ${formatRiskSummary(outcome.debug?.riskState)}`
  );
  runtime.character?.setMode(outcome.expression || "processing");
  await sleep(runtime.speech.delays.typingPause(runtime.sessionSeed.TypingPauseProbability));

  const leadLines = [outcome.interruption, outcome.microReaction].filter(Boolean);

  if (outcome.decision) {
    await deliverDecision(outcome, leadLines);
    return;
  }

  await deliverOfficerTurn(outcome.nextTurn, leadLines);
}

async function beginInterview() {
  if (runtime.speaking) {
    return;
  }

  elements.startButton.disabled = true;
  elements.intakeNotice.textContent = "Starting interview.";

  try {
    resetInterviewSurface();
    const intake = intakePayload();
    runtime.speechSupported = true;
    runtime.sessionStartedAt = Date.now();
    runtime.sessionSeed = seedSession({
      intake,
      officerId: runtime.selectedOfficerId,
      model: ACTIVE_MODEL
    });

    runtime.engine = createConsularInterviewEngine({
      intake,
      sessionSeed: runtime.sessionSeed,
      model: ACTIVE_MODEL
    });

    runtime.character?.destroy?.();
    runtime.character = createCharacterSystem({
      mount: elements.avatarMount,
      officer: runtime.sessionSeed.officer
    });

    await runtime.speech.initialize();
    if (!runtime.speech.recognition.supported) {
      enableTypingFallback("Voice not supported in this browser.");
    } else {
      await runtime.speech.recognition.prime();
    }

    elements.tokenNumber.textContent = runtime.sessionSeed.tokenNumber;
    elements.windowNumber.textContent = runtime.sessionSeed.windowNumber;
    await runPreInterview();
    const openingTurn = runtime.engine.beginInterview();
    await deliverOfficerTurn(openingTurn);
    elements.intakeNotice.textContent = "Interview in progress.";
  } catch (error) {
    console.error(error);
    elements.intakeNotice.textContent = "Interview failed to start. Reload and try again.";
  } finally {
    elements.startButton.disabled = false;
  }
}

function bindEvents() {
  elements.startButton.addEventListener("click", () => {
    beginInterview();
  });

  elements.officerSelect.addEventListener("change", (event) => {
    runtime.selectedOfficerId = event.target.value;
  });

  elements.typingFallback.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      const text = elements.typingFallback.value.trim();
      elements.typingFallback.value = "";
      handleApplicantTurn(text);
    }
  });

  elements.resetButton.addEventListener("click", () => {
    window.location.reload();
  });

  elements.exportSummaryButton.addEventListener("click", () => {
    if (!runtime.latestSummary) {
      return;
    }
    const payload = buildSummaryText(runtime.latestSummary);
    const blob = new Blob([payload], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `visa-interview-summary-${Date.now()}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  });

  elements.printSummaryButton.addEventListener("click", () => {
    window.print();
  });
}

function createSystems() {
  runtime.speech = createSpeechSystem({
    onTranscript(text, meta) {
      const transcript = text || "";
      setTranscript(
        meta?.isFinal ? `You: ${transcript}` : `Heard: ${transcript}`,
        meta?.isFinal ? "final" : "interim"
      );
      elements.typingFallback.value = transcript;
    },
    onFinal(text, meta) {
      const transcript = (text || elements.typingFallback.value || "").trim();
      elements.typingFallback.value = transcript;
      handleApplicantTurn(transcript, meta);
      elements.typingFallback.value = "";
    },
    onUnsupported() {
      enableTypingFallback("Voice not supported in this browser.");
      updateDebugLine("voice unsupported");
    },
    onFallback(message) {
      enableTypingFallback(message);
      updateDebugLine("voice fallback");
      elements.typingFallback.focus();
    },
    onRecognizerStatus(status) {
      console.log("[RECOGNIZER_STATUS]", status);
      updateDebugLine(status);
    },
    videoElement: elements.hiddenVideo,
    rng: () => runtime.sessionSeed?.rng?.() ?? Math.random()
  });
}

runtime.stateMachine.subscribe(() => {
  updateDebugLine();
});

createSystems();
renderOfficerSelector();
bindEvents();
resetInterviewSurface();
setStage("intake");
updateDebugLine();
