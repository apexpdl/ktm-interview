export class RoomAcoustics {
  constructor() {
    this.context = null;
    this.noiseSource = null;
  }

  async start() {
    if (!window.AudioContext || this.context) {
      return;
    }

    this.context = new window.AudioContext();
    const master = this.context.createGain();
    master.gain.value = 0.02;
    master.connect(this.context.destination);

    const hum = this.context.createOscillator();
    hum.type = "triangle";
    hum.frequency.value = 56;
    hum.connect(master);
    hum.start();

    const buffer = this.context.createBuffer(1, this.context.sampleRate * 2, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < data.length; index += 1) {
      data[index] = (Math.random() * 2 - 1) * 0.2;
    }

    const noise = this.context.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 380;
    filter.Q.value = 0.7;
    const noiseGain = this.context.createGain();
    noiseGain.gain.value = 0.01;
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(master);
    noise.start();

    this.noiseSource = noise;
  }
}
