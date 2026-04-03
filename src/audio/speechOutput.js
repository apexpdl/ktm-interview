function pickBestVoice(voices) {
  const english = voices.filter((voice) => voice.lang?.toLowerCase().startsWith("en"));
  return (
    english.find((voice) => /us|american|samantha|alex|daniel|victoria|karen|zira/i.test(voice.name)) ||
    english[0] ||
    voices[0] ||
    null
  );
}

function shapeUtterance(text) {
  return String(text || "")
    .replace(/\?/g, "...?")
    .replace(/\bU\.S\.\b/g, "U.S.")
    .replace(/\.\s+/g, ". ");
}

export class SpeechOutput {
  constructor(rng) {
    this.rng = rng;
    this.voice = null;
  }

  prime() {
    if (!window.speechSynthesis) {
      return;
    }
    this.voice = pickBestVoice(window.speechSynthesis.getVoices());
    window.speechSynthesis.addEventListener("voiceschanged", () => {
      this.voice = pickBestVoice(window.speechSynthesis.getVoices());
    });
  }

  async speak(text, hooks = {}) {
    if (!window.speechSynthesis) {
      return;
    }

    const payload = new SpeechSynthesisUtterance(shapeUtterance(text));
    if (this.voice) {
      payload.voice = this.voice;
    }

    payload.rate = 0.88 + this.rng() * 0.06;
    payload.pitch = 0.9 + this.rng() * 0.04;
    payload.volume = 1;

    console.log("[VOICE]", text);

    await new Promise((resolve) => {
      payload.onstart = () => hooks.onStart?.();
      payload.onend = () => {
        hooks.onEnd?.();
        resolve();
      };
      payload.onerror = () => resolve();
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(payload);
    });
  }
}
