export class GazeTracker {
  constructor(videoElement) {
    this.videoElement = videoElement;
    this.stream = null;
  }

  async start(stream) {
    this.stream = stream;
    this.videoElement.srcObject = stream;
    await this.videoElement.play().catch(() => undefined);
  }

  getSnapshot() {
    return {
      eyeContactScore: 0.56,
      nervousnessScore: 0.32,
      movementInstabilityScore: 0.26
    };
  }
}
