/**
 * Pure Web Audio API sound effects synthesizer for Subscribe button clicks,
 * notification bell chimes, and milestone confirmations.
 * Supports both live speaker monitoring and MediaStreamDestination routing
 * so recorded .webm videos include crisp, synchronized audio.
 */

export class StudioSfxEngine {
  private ctx: AudioContext | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getRecordingStream(): MediaStream | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    if (!this.mediaDest) {
      this.mediaDest = ctx.createMediaStreamDestination();
    }
    return this.mediaDest.stream;
  }

  private connectOutput(node: AudioNode, toSpeakers: boolean, toRecorder: boolean) {
    const ctx = this.ctx;
    if (!ctx) return;
    if (toSpeakers) {
      node.connect(ctx.destination);
    }
    if (toRecorder && this.mediaDest) {
      node.connect(this.mediaDest);
    }
  }

  /** Crisp mechanical mouse click + soft pop */
  public playClick(toSpeakers = true, toRecorder = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.055);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(gain);
    this.connectOutput(gain, toSpeakers, toRecorder);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  /** Satisfying upward confirm chime for Subscribe action */
  public playSubscribeConfirm(toSpeakers = true, toRecorder = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [523.25, 659.25]; // C5 -> E5
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.2, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);

      osc.connect(gain);
      this.connectOutput(gain, toSpeakers, toRecorder);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  /** Bright metallic notification bell chime */
  public playBellChime(toSpeakers = true, toRecorder = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const partials = [
      { freq: 1174.66, amp: 0.18, decay: 0.45 }, // D6
      { freq: 2349.32, amp: 0.09, decay: 0.32 }, // D7 harmonic
      { freq: 3520.0, amp: 0.04, decay: 0.2 },   // shimmer
    ];

    partials.forEach((p) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(p.amp, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + p.decay);

      osc.connect(gain);
      this.connectOutput(gain, toSpeakers, toRecorder);
      osc.start(now);
      osc.stop(now + p.decay + 0.04);
    });
  }

  /** Subtle whoosh on entrance */
  public playWhoosh(toSpeakers = true, toRecorder = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = 0.22;

    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + duration);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.07);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    this.connectOutput(gain, toSpeakers, toRecorder);

    noise.start(now);
    noise.stop(now + duration + 0.02);
  }
}

export const studioSfx = new StudioSfxEngine();
