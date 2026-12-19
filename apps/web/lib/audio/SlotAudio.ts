export class SlotAudio {
  private motor: OscillatorNode | null = null;

  private motorGain: GainNode | null = null;

  private suspense: OscillatorNode | null = null;

  private suspenseGain: GainNode | null = null;

  constructor(
    private readonly context: AudioContext,
    private readonly destination: AudioNode,
  ) {}

  private tone(
    frequency: number,
    endFrequency: number,
    duration: number,
    volume: number,
    type: OscillatorType = "sine",
    delay = 0,
  ): void {
    const ctx = this.context;

    if (ctx.state !== "running") {
      return;
    }

    const oscillator = ctx.createOscillator();

    const gain = ctx.createGain();

    const start = ctx.currentTime + delay;

    oscillator.type = type;

    oscillator.frequency.setValueAtTime(
      frequency,
      start,
    );

    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(12, endFrequency),
      start + duration,
    );

    gain.gain.setValueAtTime(0.0001, start);

    gain.gain.exponentialRampToValueAtTime(
      volume,
      start + 0.006,
    );

    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      start + duration,
    );

    oscillator.connect(gain);
    gain.connect(this.destination);

    oscillator.start(start);

    oscillator.stop(start + duration + 0.03);

    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
  }

  private mechanicalNoise(
    duration: number,
    volume: number,
    frequency: number,
  ): void {
    const ctx = this.context;

    if (ctx.state !== "running") {
      return;
    }

    const frames = Math.ceil(
      ctx.sampleRate * duration,
    );

    const buffer = ctx.createBuffer(
      1,
      frames,
      ctx.sampleRate,
    );

    const data = buffer.getChannelData(0);

    for (let index = 0; index < frames; index++) {
      const envelope = Math.pow(
        1 - index / frames,
        2,
      );

      // Шум используется только для синтеза звука.
      data[index] =
        (Math.random() * 2 - 1) * envelope;
    }

    const source = ctx.createBufferSource();

    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();

    filter.type = "bandpass";
    filter.frequency.value = frequency;
    filter.Q.value = 1.3;

    const gain = ctx.createGain();

    gain.gain.value = volume;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.destination);

    source.start();

    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }

  lever(): void {
    this.mechanicalNoise(0.09, 0.24, 1800);

    this.tone(
      210,
      55,
      0.15,
      0.075,
      "triangle",
    );

    this.tone(
      750,
      170,
      0.095,
      0.032,
      "triangle",
      0.055,
    );
  }

  startMotor(): void {
    this.stopMotor();

    const ctx = this.context;

    if (ctx.state !== "running") {
      return;
    }

    const motor = ctx.createOscillator();

    const gain = ctx.createGain();

    motor.type = "triangle";

    const now = ctx.currentTime;

    motor.frequency.setValueAtTime(42, now);

    motor.frequency.exponentialRampToValueAtTime(
      105,
      now + 0.42,
    );

    gain.gain.setValueAtTime(0.0001, now);

    gain.gain.exponentialRampToValueAtTime(
      0.039,
      now + 0.18,
    );

    motor.connect(gain);
    gain.connect(this.destination);

    motor.start();

    this.motor = motor;
    this.motorGain = gain;
  }

  reelStop(reel: number): void {
    this.mechanicalNoise(
      0.074,
      0.23,
      1300 + reel * 160,
    );

    this.tone(
      170 + reel * 12,
      48,
      0.105,
      0.08,
      "triangle",
    );

    this.tone(
      790 + reel * 68,
      310,
      0.076,
      0.025,
      "sine",
    );

    if (this.motor && this.motorGain) {
      const now = this.context.currentTime;

      this.motor.frequency.setTargetAtTime(
        100 - reel * 11,
        now,
        0.08,
      );

      this.motorGain.gain.setTargetAtTime(
        Math.max(0.008, 0.035 - reel * 0.006),
        now,
        0.08,
      );
    }
  }

  startSuspense(): void {
    if (this.suspense) return;

    const ctx = this.context;

    if (ctx.state !== "running") {
      return;
    }

    const oscillator = ctx.createOscillator();

    const gain = ctx.createGain();

    const now = ctx.currentTime;

    oscillator.type = "sine";

    oscillator.frequency.setValueAtTime(310, now);

    oscillator.frequency.exponentialRampToValueAtTime(
      930,
      now + 1.15,
    );

    gain.gain.setValueAtTime(0.0001, now);

    gain.gain.exponentialRampToValueAtTime(
      0.042,
      now + 0.44,
    );

    oscillator.connect(gain);
    gain.connect(this.destination);

    oscillator.start();

    this.suspense = oscillator;
    this.suspenseGain = gain;
  }

  victory(big: boolean): void {
    const notes = big
      ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
      : [523.25, 659.25, 783.99];

    notes.forEach((frequency, index) => {
      this.tone(
        frequency,
        frequency * 1.008,
        big ? 0.68 : 0.42,
        big ? 0.043 : 0.031,
        "sine",
        index * 0.085,
      );
    });
  }

  private fadeOut(
    oscillator: OscillatorNode | null,
    gain: GainNode | null,
  ): void {
    if (!oscillator || !gain) {
      return;
    }

    const now = this.context.currentTime;

    gain.gain.cancelScheduledValues(now);

    gain.gain.setTargetAtTime(
      0.0001,
      now,
      0.025,
    );

    oscillator.stop(now + 0.17);

    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
  }

  stopMotor(): void {
    this.fadeOut(this.motor, this.motorGain);

    this.motor = null;
    this.motorGain = null;
  }

  stopSuspense(): void {
    this.fadeOut(this.suspense, this.suspenseGain);

    this.suspense = null;
    this.suspenseGain = null;
  }

  stop(): void {
    this.stopMotor();
    this.stopSuspense();
  }

  dispose(): void {
    this.stop();
  }
}
