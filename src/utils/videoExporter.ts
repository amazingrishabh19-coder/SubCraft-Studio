import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { VIDEO_RESOLUTION_SPECS } from '../data/presets';
import { ChannelProfile, SubscribeVideoConfig } from '../types/studio';
import { renderOfflineSfxTrack, studioSfx } from './audioSfx';
import { renderSubscribeFrame } from './subscribeCanvasRenderer';

export interface ExportVideoParams {
  profile: ChannelProfile;
  config: SubscribeVideoConfig;
  avatarImg: HTMLImageElement | null;
  footageImg: HTMLImageElement | null;
  altThumbImg: HTMLImageElement | null;
  previewCanvas: HTMLCanvasElement | null;
  previewWidth: number;
  previewHeight: number;
  onProgress: (progress: number) => void;
  onTriggerLiveCues?: (progress: number) => void;
}

export interface ExportVideoResult {
  blob: Blob;
  filename: string;
  mimeType: string;
  width: number;
  height: number;
  fps: number;
  formatLabel: string;
  hasAudio: boolean;
}

/**
 * Picks a supported H.264 AVC codec string for the given output dimensions.
 */
async function pickSupportedAvcCodec(
  width: number,
  height: number,
  fps: number,
  bitrate: number
): Promise<string | null> {
  if (typeof VideoEncoder === 'undefined') return null;
  // Ordered from high profile (4K/1080p) down to baseline
  const candidates =
    width >= 3000 || height >= 3000
      ? ['avc1.640033', 'avc1.640032', 'avc1.4d0033', 'avc1.420033']
      : ['avc1.640028', 'avc1.4d002a', 'avc1.420028', 'avc1.42001f'];

  for (const codec of candidates) {
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        framerate: fps,
        bitrate,
      });
      if (support.supported) return codec;
    } catch {
      // Try next profile
    }
  }
  return null;
}

async function isAacAudioSupported(sampleRate: number, numberOfChannels: number): Promise<boolean> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') return false;
  try {
    const res = await AudioEncoder.isConfigSupported({
      codec: 'mp4a.40.2',
      sampleRate,
      numberOfChannels,
      bitrate: 128_000,
    });
    return Boolean(res.supported);
  } catch {
    return false;
  }
}

/**
 * Deterministic frame-by-frame WebCodecs + mp4-muxer MP4 export.
 * Guarantees crisp 720p, 1080p, or 4K H.264 MP4 files with optional AAC audio.
 */
async function exportMp4ViaWebCodecs(
  params: ExportVideoParams,
  width: number,
  height: number,
  fps: number,
  bitrate: number,
  filename: string
): Promise<ExportVideoResult | null> {
  const codec = await pickSupportedAvcCodec(width, height, fps, bitrate);
  if (!codec || typeof VideoFrame === 'undefined') return null;

  const sampleRate = 48000;
  const channels = 2;
  const includeAudio =
    params.config.enableSound && (await isAacAudioSupported(sampleRate, channels));

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width,
      height,
    },
    ...(includeAudio
      ? {
          audio: {
            codec: 'aac',
            numberOfChannels: channels,
            sampleRate,
          },
        }
      : {}),
    fastStart: 'in-memory',
  });

  let encodeError: Error | null = null;
  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encodeError = err instanceof Error ? err : new Error(String(err));
    },
  });

  videoEncoder.configure({
    codec,
    width,
    height,
    bitrate,
    framerate: fps,
    avc: { format: 'avc' },
  });

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = width;
  exportCanvas.height = height;
  const exportCtx = exportCanvas.getContext('2d');
  if (!exportCtx) {
    videoEncoder.close();
    return null;
  }

  const durationSec = Math.max(2, params.config.durationSec);
  const totalFrames = Math.round(durationSec * fps);
  const frameDurationUs = Math.round(1_000_000 / fps);

  for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
    if (encodeError) throw encodeError;
    const p = frameIdx / Math.max(1, totalFrames - 1);

    renderSubscribeFrame({
      ctx: exportCtx,
      width,
      height,
      progress: p,
      profile: params.profile,
      config: params.config,
      avatarImg: params.avatarImg,
      footageImg: params.footageImg,
      altThumbImg: params.altThumbImg,
    });

    // Update visible stage every few frames to keep UI smooth & responsive
    if (params.previewCanvas && frameIdx % 2 === 0) {
      const pCtx = params.previewCanvas.getContext('2d');
      if (pCtx) {
        renderSubscribeFrame({
          ctx: pCtx,
          width: params.previewWidth,
          height: params.previewHeight,
          progress: p,
          profile: params.profile,
          config: params.config,
          avatarImg: params.avatarImg,
          footageImg: params.footageImg,
          altThumbImg: params.altThumbImg,
        });
      }
    }

    const videoFrame = new VideoFrame(exportCanvas, {
      timestamp: frameIdx * frameDurationUs,
      duration: frameDurationUs,
    });

    const isKeyFrame = frameIdx % fps === 0;
    videoEncoder.encode(videoFrame, { keyFrame: isKeyFrame });
    videoFrame.close();

    // Prevent encoder queue from growing unbounded at 4K
    if (videoEncoder.encodeQueueSize > 8) {
      await videoEncoder.flush();
    }

    params.onProgress(p * (includeAudio ? 0.9 : 0.98));

    // Yield briefly to keep browser UI painting smoothly
    if (frameIdx % 4 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  await videoEncoder.flush();
  videoEncoder.close();
  if (encodeError) throw encodeError;

  // Encode synchronized AAC audio track if enabled and supported
  if (includeAudio) {
    const audioBuffer = await renderOfflineSfxTrack(
      durationSec,
      params.config.template,
      params.config.showBell,
      sampleRate
    );

    const audioEncoder = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: (err) => {
        encodeError = err instanceof Error ? err : new Error(String(err));
      },
    });

    audioEncoder.configure({
      codec: 'mp4a.40.2',
      sampleRate,
      numberOfChannels: channels,
      bitrate: 128_000,
    });

    const chunkFrames = 1024;
    const ch0 = audioBuffer.getChannelData(0);
    const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : ch0;

    for (let offset = 0; offset < audioBuffer.length; offset += chunkFrames) {
      const count = Math.min(chunkFrames, audioBuffer.length - offset);
      const planar = new Float32Array(count * channels);
      planar.set(ch0.subarray(offset, offset + count), 0);
      planar.set(ch1.subarray(offset, offset + count), count);

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate,
        numberOfFrames: count,
        numberOfChannels: channels,
        timestamp: Math.round((offset / sampleRate) * 1_000_000),
        data: planar,
      });

      audioEncoder.encode(audioData);
      audioData.close();
    }

    await audioEncoder.flush();
    audioEncoder.close();
    if (encodeError) throw encodeError;
  }

  muxer.finalize();
  params.onProgress(1);

  const blob = new Blob([target.buffer], { type: 'video/mp4' });
  return {
    blob,
    filename,
    mimeType: 'video/mp4',
    width,
    height,
    fps,
    formatLabel: 'MP4 (H.264)',
    hasAudio: includeAudio,
  };
}

/**
 * Real-time MediaRecorder export supporting both WebM and native browser MP4 fallback.
 */
async function exportViaMediaRecorder(
  params: ExportVideoParams,
  width: number,
  height: number,
  fps: number,
  bitrate: number,
  mimeCandidates: string[],
  fallbackMime: string,
  filename: string,
  formatLabel: string
): Promise<ExportVideoResult> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Video recording is not supported in this browser.');
  }

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = width;
  exportCanvas.height = height;
  const exportCtx = exportCanvas.getContext('2d');
  if (!exportCtx) {
    throw new Error('Unable to initialize export canvas.');
  }

  renderSubscribeFrame({
    ctx: exportCtx,
    width,
    height,
    progress: 0,
    profile: params.profile,
    config: params.config,
    avatarImg: params.avatarImg,
    footageImg: params.footageImg,
    altThumbImg: params.altThumbImg,
  });

  const videoStream = exportCanvas.captureStream(fps);
  const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
  let hasAudio = false;

  if (params.config.enableSound) {
    const audioStream = studioSfx.getRecordingStream();
    if (audioStream) {
      tracks.push(...audioStream.getAudioTracks());
      hasAudio = true;
    }
  }

  const combinedStream = new MediaStream(tracks);
  const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';

  if (fallbackMime === 'video/mp4' && !mimeType) {
    throw new Error(
      'MP4 encoding is not supported in this browser. Switch the format toggle to WebM or use Chrome/Edge/Safari.'
    );
  }

  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(
    combinedStream,
    mimeType ? { mimeType, videoBitsPerSecond: bitrate } : undefined
  );

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const donePromise = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });

  recorder.start();

  const durationMs = Math.max(2, params.config.durationSec) * 1000;
  const startMs = performance.now();

  await new Promise<void>((resolve) => {
    const step = (now: number) => {
      const elapsed = now - startMs;
      const p = Math.min(1, elapsed / durationMs);
      params.onProgress(p);
      params.onTriggerLiveCues?.(p);

      renderSubscribeFrame({
        ctx: exportCtx,
        width,
        height,
        progress: p,
        profile: params.profile,
        config: params.config,
        avatarImg: params.avatarImg,
        footageImg: params.footageImg,
        altThumbImg: params.altThumbImg,
      });

      if (params.previewCanvas) {
        const previewCtx = params.previewCanvas.getContext('2d');
        if (previewCtx) {
          renderSubscribeFrame({
            ctx: previewCtx,
            width: params.previewWidth,
            height: params.previewHeight,
            progress: p,
            profile: params.profile,
            config: params.config,
            avatarImg: params.avatarImg,
            footageImg: params.footageImg,
            altThumbImg: params.altThumbImg,
          });
        }
      }

      if (p < 1) {
        requestAnimationFrame(step);
      } else {
        resolve();
      }
    };
    requestAnimationFrame(step);
  });

  recorder.stop();
  await donePromise;

  const finalMime = mimeType || fallbackMime;
  const blob = new Blob(chunks, { type: finalMime });
  return {
    blob,
    filename,
    mimeType: finalMime,
    width,
    height,
    fps,
    formatLabel,
    hasAudio,
  };
}

export async function exportSubscribeVideo(
  params: ExportVideoParams
): Promise<ExportVideoResult> {
  const resSpec = VIDEO_RESOLUTION_SPECS[params.config.resolution ?? '1080p'];
  const dims =
    params.config.aspectRatio === '16:9' ? resSpec.landscape : resSpec.portrait;
  const baseName = `${(params.profile.handle || 'channel').replace(/^@/, '')}-${params.config.template}-${params.config.aspectRatio.replace(':', 'x')}-${params.config.resolution}`;

  if (params.config.format === 'mp4') {
    const filename = `${baseName}.mp4`;
    // 1. Prefer deterministic WebCodecs + mp4-muxer (highest quality, zero dropped frames even at 4K)
    try {
      const webCodecsResult = await exportMp4ViaWebCodecs(
        params,
        dims.width,
        dims.height,
        resSpec.fps,
        resSpec.bitrate,
        filename
      );
      if (webCodecsResult) return webCodecsResult;
    } catch {
      // Fall back to native browser MediaRecorder MP4 if WebCodecs fails
    }

    // 2. Native MediaRecorder MP4 fallback (Safari / Chrome 126+)
    return exportViaMediaRecorder(
      params,
      dims.width,
      dims.height,
      resSpec.fps,
      resSpec.bitrate,
      [
        'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
        'video/mp4;codecs=avc1,mp4a.40.2',
        'video/mp4;codecs=h264',
        'video/mp4',
      ],
      'video/mp4',
      filename,
      'MP4'
    );
  }

  // WebM export
  const filename = `${baseName}.webm`;
  return exportViaMediaRecorder(
    params,
    dims.width,
    dims.height,
    resSpec.fps,
    resSpec.bitrate,
    ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'],
    'video/webm',
    filename,
    'WebM'
  );
}
