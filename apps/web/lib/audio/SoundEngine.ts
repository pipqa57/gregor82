type Waveform = OscillatorType;

class SoundEngine {
  private context: AudioContext | null = null;

  private master: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;

  private enabled = true;
  private volume = 0.35;

  private lastImpactAt = 0;
  private lastPinAt = 0;
  private lastRatchetAt = 0;

  private engine: {
    noise: AudioBufferSourceNode;
    tone: OscillatorNode;
    filter: BiquadFilterNode;
    gain: GainNode;
    toneGain: GainNode;
  } | null = null;

  public async unlock(): Promise<void> {
    if (
      typeof window === "undefined" ||
      !this.enabled
    ) {
      return;
    }

    if (!this.context) {
      const WebAudio =
        window.AudioContext ??
        (
          window as typeof window & {
            webkitAudioContext?: typeof AudioContext;
          }
        ).webkitAudioContext;

      if (!WebAudio) {
        return;
      }

      const context = new WebAudio({
        latencyHint: "interactive",
      });

      this.context = context;

      this.master = context.createGain();

      this.compressor =
        context.createDynamicsCompressor();

      this.compressor.threshold.value = -16;
      this.compressor.knee.value = 12;
      this.compressor.ratio.value = 5;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.18;

      this.master.gain.value = this.volume;

      this.master.connect(this.compressor);
      this.compressor.connect(context.destination);

      const buffer = context.createBuffer(
        1,
        context.sampleRate * 2,
        context.sampleRate,
      );

      const channel = buffer.getChannelData(0);

      for (let i = 0; i < channel.length; i++) {
        channel[i] = Math.random() * 2 - 1;
      }

      this.noiseBuffer = buffer;
    }

    if (this.context.state === "suspended") {
      await this.context.resume();
    }
  }

  public configure(
    enabled: boolean,
    volume: number,
  ): void {
    this.enabled = enabled;

    this.volume = Math.min(
      1,
      Math.max(0, volume),
    );

    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(
        enabled ? this.volume : 0,
        this.context.currentTime,
        0.025,
      );
    }

    if (!enabled) {
      this.stopEngine();
    }
  }

  private ready(): boolean {
    return Boolean(
      this.enabled &&
      this.volume > 0 &&
      this.context &&
      this.master &&
      this.context.state === "running",
    );
  }

  private tone(
    frequency: number,
    endFrequency: number,
    duration: number,
    gain: number,
    waveform: Waveform = "sine",
    delay = 0,
    pan = 0,
  ): void {
    if (
      !this.ready() ||
      !this.context ||
      !this.master
    ) {
      return;
    }

    const ctx = this.context;

    const when = ctx.currentTime + delay;

    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    const panner = ctx.createStereoPanner();

    oscillator.type = waveform;

    oscillator.frequency.setValueAtTime(
      Math.max(1, frequency),
      when,
    );

    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(1, endFrequency),
      when + duration,
    );

    envelope.gain.setValueAtTime(
      0.0001,
      when,
    );

    envelope.gain.exponentialRampToValueAtTime(
      Math.max(0.0001, gain),
      when + 0.004,
    );

    envelope.gain.exponentialRampToValueAtTime(
      0.0001,
      when + duration,
    );

    panner.pan.value = Math.max(
      -1,
      Math.min(1, pan),
    );

    oscillator.connect(envelope);
    envelope.connect(panner);
    panner.connect(this.master);

    oscillator.start(when);
    oscillator.stop(when + duration + 0.015);

    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
      panner.disconnect();
    };
  }

  private noise(
    duration: number,
    gain: number,
    frequency: number,
    endFrequency: number,
    type: BiquadFilterType = "lowpass",
  ): void {
    if (
      !this.ready() ||
      !this.context ||
      !this.master ||
      !this.noiseBuffer
    ) {
      return;
    }

    const ctx = this.context;
    const now = ctx.currentTime;

    const source = ctx.createBufferSource();
    const envelope = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    source.buffer = this.noiseBuffer;

    filter.type = type;

    filter.frequency.setValueAtTime(
      frequency,
      now,
    );

    filter.frequency.exponentialRampToValueAtTime(
      endFrequency,
      now + duration,
    );

    envelope.gain.setValueAtTime(gain, now);

    envelope.gain.exponentialRampToValueAtTime(
      0.0001,
      now + duration,
    );

    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(this.master);

    source.start(now);
    source.stop(now + duration + 0.02);

    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      envelope.disconnect();
    };
  }

  public click(): void {
    this.tone(
      650,
      420,
      0.055,
      0.055,
      "sine",
    );
  }

  public chip(): void {
    this.tone(
      1100,
      890,
      0.07,
      0.075,
      "triangle",
    );

    this.tone(
      1650,
      1200,
      0.055,
      0.045,
      "sine",
      0.024,
    );

    this.noise(
      0.035,
      0.055,
      5200,
      1500,
      "bandpass",
    );
  }

  public win(): void {
    const notes = [
      523.25,
      659.25,
      783.99,
      1046.5,
    ];

    notes.forEach((frequency, index) => {
      this.tone(
        frequency,
        frequency * 1.007,
        0.48 + index * 0.08,
        0.085,
        "sine",
        index * 0.075,
      );

      this.tone(
        frequency * 2,
        frequency * 2,
        0.21,
        0.018,
        "sine",
        index * 0.075,
      );
    });
  }

  public cashout(): void {
    this.tone(
      420,
      950,
      0.14,
      0.08,
      "triangle",
    );

    this.tone(
      1200,
      1500,
      0.28,
      0.06,
      "sine",
      0.1,
    );
  }

  public explosion(): void {
    this.stopEngine();

    this.tone(
      145,
      24,
      0.75,
      0.42,
      "sine",
    );

    this.tone(
      85,
      18,
      1.05,
      0.25,
      "triangle",
    );

    this.noise(
      1.35,
      0.36,
      7200,
      85,
    );

    this.noise(
      0.28,
      0.2,
      12500,
      420,
      "bandpass",
    );
  }

  public crystal(index = 0): void {
    const scale = [
      523.25,
      587.33,
      659.25,
      783.99,
      880,
      1046.5,
    ];

    const note =
      scale[Math.abs(index) % scale.length];

    this.tone(
      note,
      note * 1.012,
      0.44,
      0.095,
    );

    this.tone(
      note * 2,
      note * 2.02,
      0.27,
      0.03,
      "sine",
      0.04,
    );
  }

  public pin(
    row: number,
    pan: number,
    strength = 1,
  ): void {
    if (!this.context) {
      return;
    }

    const now = this.context.currentTime;

    if (now - this.lastPinAt < 0.014) {
      return;
    }

    this.lastPinAt = now;

    const notes = [
      659,
      740,
      830,
      988,
      1109,
      1318,
    ];

    const frequency =
      notes[row % notes.length] *
      (1 + row * 0.012);

    this.tone(
      frequency,
      frequency * 0.96,
      0.115,
      0.042 * Math.min(1, strength),
      "sine",
      0,
      pan,
    );
  }

  public ballImpact(
    strength: number,
    pan = 0,
  ): void {
    if (!this.context) {
      return;
    }

    const now = this.context.currentTime;

    if (now - this.lastImpactAt < 0.025) {
      return;
    }

    this.lastImpactAt = now;

    const intensity = Math.max(
      0.1,
      Math.min(1, strength),
    );

    this.tone(
      1100 + intensity * 800,
      680,
      0.065,
      intensity * 0.075,
      "triangle",
      0,
      pan,
    );

    this.noise(
      0.045,
      intensity * 0.04,
      6500,
      1300,
      "bandpass",
    );
  }

  public ratchet(
    strength = 1,
  ): void {
    if (!this.context) {
      return;
    }

    const now = this.context.currentTime;

    if (now - this.lastRatchetAt < 0.012) {
      return;
    }

    this.lastRatchetAt = now;

    const intensity = Math.min(
      1,
      Math.max(0.1, strength),
    );

    this.tone(
      970,
      310,
      0.032,
      0.05 * intensity,
      "triangle",
    );

    this.noise(
      0.025,
      0.035 * intensity,
      4500,
      1500,
      "bandpass",
    );
  }

  public startEngine(): void {
    if (
      !this.ready() ||
      !this.context ||
      !this.master ||
      !this.noiseBuffer ||
      this.engine
    ) {
      return;
    }

    const ctx = this.context;

    const noise = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();

    const gain = ctx.createGain();

    const tone = ctx.createOscillator();
    const toneGain = ctx.createGain();

    noise.buffer = this.noiseBuffer;
    noise.loop = true;

    filter.type = "lowpass";
    filter.frequency.value = 190;
    filter.Q.value = 0.7;

    tone.type = "triangle";
    tone.frequency.value = 46;

    toneGain.gain.value = 0.08;

    gain.gain.value = 0.0001;

    gain.gain.exponentialRampToValueAtTime(
      0.28,
      ctx.currentTime + 0.24,
    );

    noise.connect(filter);
    filter.connect(gain);

    tone.connect(toneGain);
    toneGain.connect(gain);

    gain.connect(this.master);

    noise.start();
    tone.start();

    this.engine = {
      noise,
      tone,
      gain,
      filter,
      toneGain,
    };
  }

  public updateEngine(
    multiplierX100: number,
  ): void {
    if (!this.context || !this.ready()) {
      return;
    }

    if (!this.engine) {
      this.startEngine();
    }

    if (!this.engine) {
      return;
    }

    const x = Math.max(
      1,
      multiplierX100 / 100,
    );

    const intensity = Math.min(
      1,
      Math.log(x) / Math.log(20),
    );

    const now = this.context.currentTime;

    this.engine.tone.frequency.setTargetAtTime(
      45 + intensity * 98,
      now,
      0.08,
    );

    this.engine.filter.frequency.setTargetAtTime(
      220 + intensity * 1450,
      now,
      0.11,
    );

    this.engine.gain.gain.setTargetAtTime(
      0.24 + intensity * 0.13,
      now,
      0.12,
    );
  }

  public stopEngine(): void {
    if (!this.engine || !this.context) {
      return;
    }

    const engine = this.engine;

    this.engine = null;

    const now = this.context.currentTime;

    engine.gain.gain.cancelScheduledValues(now);

    engine.gain.gain.setTargetAtTime(
      0.0001,
      now,
      0.035,
    );

    engine.noise.stop(now + 0.2);
    engine.tone.stop(now + 0.2);

    engine.noise.onended = () => {
      engine.noise.disconnect();
      engine.tone.disconnect();
      engine.toneGain.disconnect();
      engine.filter.disconnect();
      engine.gain.disconnect();
    };
  }

  public async dispose(): Promise<void> {
    this.stopEngine();

    const context = this.context;

    this.context = null;
    this.master = null;
    this.compressor = null;
    this.noiseBuffer = null;

    if (context && context.state !== "closed") {
      await context.close();
    }
  }
}

export const sound = new SoundEngine();
