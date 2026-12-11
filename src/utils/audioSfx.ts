import { AnimationTemplateId } from '../types/studio';

/**
 * Pure Web Audio API sound effects synthesizer for Subscribe button clicks,
 * notification bell chimes, and milestone confirmations.
 * Supports:
 *  - Live speaker monitoring
 *  - Real-time MediaStreamDestination routing (WebM / MediaRecorder)
 *  - Deterministic OfflineAudioContext rendering (WebCodecs MP4 AAC audio track)
 */

function scheduleClick(ctx: BaseAudioContext, dest: AudioNode, at: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(520, at);
  osc.frequency.exponentialRampToValueAtTime(160, at + 0.055);

  gain.gain.setValueAtTime(0.001, at);
  gain.gain.linearRampToValueAtTime(0.28, at + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.001, at + 0.07);

  osc.connect(gain);
  gain.connect(dest);
  osc.start(at);
  osc.stop(at + 0.08);
}

function scheduleSubscribeConfirm(ctx: BaseAudioContext, dest: AudioNode, at: number) {
  const notes = [523.25, 659.25]; // C5 -> E5
  notes.forEach((freq, idx) => {
    const start = at + idx * 0.055;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.2, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(start);
    osc.stop(start + 0.24);
  });
}

function scheduleBellChime(ctx: BaseAudioContext, dest: AudioNode, at: number) {
  const partials = [
    { freq: 1174.66, amp: 0.18, decay: 0.45 },
    { freq: 2349.32, amp: 0.09, decay: 0.32 },
    { freq: 3520.0, amp: 0.04, decay: 0.2 },
  ];

  partials.forEach((p) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(p.freq, at);

    gain.gain.setValueAtTime(0.001, at);
    gain.gain.linearRampToValueAtTime(p.amp, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, at + p.decay);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(at);
    osc.stop(at + p.decay + 0.04);
  });
}

function scheduleWhoosh(ctx: BaseAudioContext, dest: AudioNode, at: number) {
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
  filter.frequency.setValueAtTime(320, at);
  filter.frequency.exponentialRampToValueAtTime(1400, at + duration);
  filter.Q.value = 1.6;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, at);
  gain.gain.linearRampToValueAtTime(0.11, at + 0.07);
  gain.gain.exponentialRampToValueAtTime(0.001, at + duration);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(dest);

  noise.start(at);
  noise.stop(at + duration + 0.02);
}

/**
 * Renders the full animation audio track offline for deterministic MP4 encoding.
 */
export async function renderOfflineSfxTrack(
  durationSec: number,
  template: AnimationTemplateId,
  showBell: boolean,
  sampleRate = 48000
): Promise<AudioBuffer> {
  const length = Math.ceil(durationSec * sampleRate);
  const offline = new OfflineAudioContext(2, length, sampleRate);

  scheduleWhoosh(offline, offline.destination, durationSec * 0.02);

  const clickProgress =
    template === 'classic-bell' ? 0.38 : template === 'milestone-counter' ? 0.62 : 0.44;
  scheduleClick(offline, offline.destination, durationSec * clickProgress);
  scheduleSubscribeConfirm(offline, offline.destination, durationSec * clickProgress);

  if (template === 'classic-bell' && showBell) {
    scheduleBellChime(offline, offline.destination, durationSec * 0.62);
  }

  return offline.startRendering();
}

export class StudioSfxEngine {
  private ctx: AudioContext | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

  private getTargetBus(toSpeakers: boolean, toRecorder: boolean): GainNode | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    const bus = ctx.createGain();
    if (toSpeakers) bus.connect(ctx.destination);
    if (toRecorder && this.mediaDest) bus.connect(this.mediaDest);
    return bus;
  }

  public playClick(toSpeakers = true, toRecorder = false) {
    const ctx = this.ensureContext();
    const bus = this.getTargetBus(toSpeakers, toRecorder);
    if (!ctx || !bus) return;
    scheduleClick(ctx, bus, ctx.currentTime);
  }

  public playSubscribeConfirm(toSpeakers = true, toRecorder = false) {
    const ctx = this.ensureContext();
    const bus = this.getTargetBus(toSpeakers, toRecorder);
    if (!ctx || !bus) return;
    scheduleSubscribeConfirm(ctx, bus, ctx.currentTime);
  }

  public playBellChime(toSpeakers = true, toRecorder = false) {
    const ctx = this.ensureContext();
    const bus = this.getTargetBus(toSpeakers, toRecorder);
    if (!ctx || !bus) return;
    scheduleBellChime(ctx, bus, ctx.currentTime);
  }

  public playWhoosh(toSpeakers = true, toRecorder = false) {
    const ctx = this.ensureContext();
    const bus = this.getTargetBus(toSpeakers, toRecorder);
    if (!ctx || !bus) return;
    scheduleWhoosh(ctx, bus, ctx.currentTime);
  }
}

export const studioSfx = new StudioSfxEngine();
