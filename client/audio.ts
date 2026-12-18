export class SoundEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private engine: AudioBufferSourceNode | null = null;
  private engineGain: GainNode | null = null;

  enabled = false;

  async enable(value: boolean) {
    this.enabled = value;

    if (!value) {
      this.stopRocket();

      if (this.master && this.context) {
        this.master.gain.setTargetAtTime(
          0,
          this.context.currentTime,
          0.025
        );
      }

      return;
    }

    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();

      this.master.gain.value = 0.35;
      this.master.connect(this.context.destination);
    }

    await this.context.resume();

    this.master!.gain.setTargetAtTime(
      0.35,
      this.context.currentTime,
      0.025
    );

    this.click();
  }

  private noise(seconds: number) {
    const ctx = this.context!;

    const buffer = ctx.createBuffer(
      1,
      Math.floor(ctx.sampleRate * seconds),
      ctx.sampleRate
    );

    const channel = buffer.getChannelData(0);

    for (let i = 0; i < channel.length; i++) {
      channel[i] = Math.random() * 2 - 1;
    }

    const source = ctx.createBufferSource();

    source.buffer = buffer;

    return source;
  }

  private tone(
    frequency: number,
    duration: number,
    volume: number,
    type: OscillatorType = "sine",
    delay = 0
  ) {
    if (!this.enabled || !this.context || !this.master) return;

    const ctx = this.context;
    const time = ctx.currentTime + delay;

    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, time);

    gain.gain.setValueAtTime(0.0001, time);

    gain.gain.exponentialRampToValueAtTime(
      volume,
      time + 0.008
    );

    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      time + duration
    );

    oscillator.connect(gain);
    gain.connect(this.master);

    oscillator.start(time);
    oscillator.stop(time + duration + 0.02);
  }

  click() {
    this.tone(940, 0.09, 0.15, "triangle");
    this.tone(1680, 0.055, 0.07);
  }

  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, 0.55, 0.13, "sine", i * 0.09);
    });
  }

  tick() {
    this.tone(1350, 0.025, 0.08, "triangle");
  }

  roulette() {
    if (!this.enabled) return;

    for (let i = 0; i < 46; i++) {
      const t = i / 46;

      this.tone(
        1100 + Math.random() * 400,
        0.045,
        0.06,
        "triangle",
        4.8 * t ** 1.65
      );
    }

    this.filteredNoise(4.8, 1100, 0.045);
  }

  private filteredNoise(
    seconds: number,
    cutoff: number,
    volume: number
  ) {
    if (!this.enabled || !this.context || !this.master) return;

    const ctx = this.context;
    const source = this.noise(seconds);

    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    filter.type = "lowpass";
    filter.frequency.value = cutoff;

    gain.gain.setValueAtTime(volume, ctx.currentTime);

    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      ctx.currentTime + seconds
    );

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);

    source.start();
    source.stop(ctx.currentTime + seconds);
  }

  explosion() {
    this.stopRocket();

    this.filteredNoise(1.7, 850, 0.8);
    this.tone(48, 1.1, 0.4, "triangle");
    this.tone(92, 0.55, 0.22);
  }

  rocket(power: number) {
    if (!this.enabled || !this.context || !this.master) return;

    const ctx = this.context;

    if (!this.engine) {
      this.engine = this.noise(2);
      this.engine.loop = true;

      const filter = ctx.createBiquadFilter();

      filter.type = "lowpass";
      filter.frequency.value = 320;

      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engine.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.master);

      this.engine.start();
    }

    this.engine.playbackRate.setTargetAtTime(
      Math.min(2.5, 0.8 + power * 0.22),
      ctx.currentTime,
      0.15
    );

    this.engineGain!.gain.setTargetAtTime(
      Math.min(0.4, 0.13 + power * 0.04),
      ctx.currentTime,
      0.1
    );
  }

  stopRocket() {
    if (!this.engine || !this.context) return;

    const ctx = this.context;

    this.engineGain?.gain.setTargetAtTime(
      0,
      ctx.currentTime,
      0.03
    );

    this.engine.stop(ctx.currentTime + 0.15);

    this.engine = null;
    this.engineGain = null;
  }
}

export const audio = new SoundEngine();
