export class AnimationController {
  constructor(element) {
    this.element = element;
    this.blinkTimer = null;
  }

  start() {
    this.scheduleBlink();
  }

  scheduleBlink() {
    if (!this.element) {
      return;
    }

    const nextBlinkMs = 3000 + Math.random() * 4000;
    this.blinkTimer = window.setTimeout(() => {
      this.element.classList.add("avatar--blink");
      window.setTimeout(() => {
        this.element.classList.remove("avatar--blink");
        this.scheduleBlink();
      }, 180);
    }, nextBlinkMs);
  }

  stop() {
    if (this.blinkTimer) {
      clearTimeout(this.blinkTimer);
      this.blinkTimer = null;
    }
  }
}
