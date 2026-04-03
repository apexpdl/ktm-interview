function normalizeText(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

export class BrowserSpeechRecognition {
  constructor({ onTranscript, onFinal, onStatus, onUnsupported, onFallback }) {
    this.RecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition || null;
    this.onTranscript = onTranscript;
    this.onFinal = onFinal;
    this.onStatus = onStatus;
    this.onUnsupported = onUnsupported;
    this.onFallback = onFallback;
    this.recognizer = null;
    this.active = false;
    this.supported = Boolean(this.RecognitionCtor);
    this.silenceTimer = null;
    this.partialTranscript = "";
    this.finalTranscript = "";
    this.finalized = false;
    this.pendingFinalize = false;
    this.priming = false;
    this.manualStop = false;
    this.restartRequested = false;
    this.crashCount = 0;
    this.listenStartedAt = 0;
    this.firstSpeechAt = 0;

    if (!this.supported) {
      console.log("[RECOGNIZER]", "unsupported");
      this.onUnsupported?.();
      return;
    }

    this.recognizer = new this.RecognitionCtor();
    this.recognizer.lang = "en-US";
    this.recognizer.continuous = true;
    this.recognizer.interimResults = true;
    this.recognizer.maxAlternatives = 1;

    this.recognizer.onstart = () => {
      this.active = true;
      this.manualStop = false;
      this.listenStartedAt = Date.now();
      console.log("[RECOGNIZER]", "listening");
      this.onStatus?.("listening");
    };

    this.recognizer.onresult = (event) => {
      let interim = "";

      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const chunk = normalizeText(event.results[index][0]?.transcript || "");
        if (!chunk) {
          continue;
        }
        if (!this.firstSpeechAt) {
          this.firstSpeechAt = Date.now();
        }
        if (event.results[index].isFinal) {
          this.finalTranscript = normalizeText(`${this.finalTranscript} ${chunk}`);
        } else {
          interim = normalizeText(`${interim} ${chunk}`);
        }
      }

      this.partialTranscript = interim;
      const transcript = normalizeText(`${this.finalTranscript} ${this.partialTranscript}`);
      console.log("[RECOGNIZER]", "transcript", transcript);
      this.onTranscript?.(transcript, {
        isFinal: false,
        transcriptLength: transcript.length
      });
      this.resetSilenceTimer();
    };

    this.recognizer.onerror = (event) => {
      console.log("[RECOGNIZER]", "error", event.error);
      this.onStatus?.(`error:${event.error}`);

      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        this.supported = false;
        this.onFallback?.("Microphone access required. You can type your response instead.");
        return;
      }

      if (event.error === "audio-capture") {
        this.supported = false;
        this.onFallback?.("Microphone access required. You can type your response instead.");
        return;
      }

      if (this.crashCount < 1) {
        this.crashCount += 1;
        this.restartRequested = true;
        this.onStatus?.("restarting");
        this.stop();
        return;
      }

      this.supported = false;
      this.onFallback?.("Speech recognition stopped. You can type your response instead.");
    };

    this.recognizer.onspeechend = () => {
      this.onStatus?.("speech-end");
      this.resetSilenceTimer(this.firstSpeechAt ? 900 + Math.random() * 450 : 1800);
    };

    this.recognizer.onend = () => {
      this.active = false;
      this.clearSilenceTimer();
      console.log("[RECOGNIZER]", "idle");
      this.onStatus?.("idle");

      if (this.restartRequested && !this.priming) {
        this.restartRequested = false;
        window.setTimeout(() => {
          if (this.supported && !this.active) {
            this.start(true);
          }
        }, 260);
        return;
      }

      if (this.pendingFinalize && !this.priming) {
        this.finalize("end");
      }
    };
  }

  clearSilenceTimer() {
    if (this.silenceTimer) {
      window.clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
  }

  resetSilenceTimer(delayMs = this.firstSpeechAt ? 900 + Math.random() * 450 : 2200) {
    this.clearSilenceTimer();
    this.silenceTimer = window.setTimeout(() => {
      const elapsed = Date.now() - this.listenStartedAt;
      if (elapsed < 1000) {
        this.resetSilenceTimer(1000 - elapsed + 1500);
        return;
      }
      this.pendingFinalize = true;
      this.stop();
    }, delayMs);
  }

  resetCycle() {
    this.clearSilenceTimer();
    this.partialTranscript = "";
    this.finalTranscript = "";
    this.finalized = false;
    this.pendingFinalize = false;
    this.manualStop = false;
    this.restartRequested = false;
    this.firstSpeechAt = 0;
  }

  finalize(reason = "manual") {
    if (this.finalized) {
      return;
    }

    this.finalized = true;
    this.pendingFinalize = false;
    const transcript = normalizeText(`${this.finalTranscript} ${this.partialTranscript}`);
    const durationMs = this.firstSpeechAt ? Date.now() - this.firstSpeechAt : 0;
    console.log("[RECOGNIZER]", "final", { reason, transcript });
    this.onFinal?.(transcript, {
      empty: transcript.length === 0,
      durationMs
    });
  }

  async prime() {
    if (!this.supported || this.active) {
      return;
    }

    this.resetCycle();
    try {
      this.priming = true;
      this.recognizer.start();
      await new Promise((resolve) => window.setTimeout(resolve, 220));
      this.pendingFinalize = false;
      this.manualStop = true;
      this.stop();
      await new Promise((resolve) => window.setTimeout(resolve, 120));
    } catch {
      // noop
    } finally {
      this.priming = false;
      this.manualStop = false;
    }
  }

  start(isRestart = false) {
    if (!this.supported || this.active) {
      return false;
    }

    if (!isRestart) {
      this.crashCount = 0;
      this.resetCycle();
    } else {
      this.manualStop = false;
      this.pendingFinalize = false;
    }

    try {
      this.recognizer.start();
      this.resetSilenceTimer(this.firstSpeechAt ? 900 + Math.random() * 450 : 2200);
      return true;
    } catch (error) {
      console.log("[RECOGNIZER]", "start-failed", error?.message || error);
      return false;
    }
  }

  stop() {
    if (!this.supported || !this.recognizer) {
      return;
    }

    if (!this.active) {
      if (this.pendingFinalize && !this.priming) {
        this.finalize("inactive");
      }
      return;
    }

    try {
      this.recognizer.stop();
    } catch {
      if (this.pendingFinalize && !this.priming) {
        this.finalize("stop-error");
      }
    }
  }
}
