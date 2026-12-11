import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CloudUpload,
  Download,
  ExternalLink,
  Pause,
  Play,
  RotateCcw,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ACCENT_SWATCHES,
  ANIMATION_TEMPLATES,
  STUDIO_ASSETS,
  VIDEO_RESOLUTION_SPECS,
} from '../data/presets';
import {
  BackdropMode,
  ChannelProfile,
  DriveFileItem,
  OverlayPosition,
  SubscribeVideoConfig,
  VideoAspectRatio,
  VideoFormat,
  VideoResolution,
} from '../types/studio';
import { studioSfx } from '../utils/audioSfx';
import { renderSubscribeFrame } from '../utils/subscribeCanvasRenderer';
import { exportSubscribeVideo } from '../utils/videoExporter';

interface SubscribeVideoStudioProps {
  profile: ChannelProfile;
  onUpdateProfile: (patch: Partial<ChannelProfile>) => void;
  onResetProfile: () => void;
  config: SubscribeVideoConfig;
  onUpdateConfig: (patch: Partial<SubscribeVideoConfig>) => void;
  onRegisterPrimaryAction: (fn: (() => void) | null) => void;
  onSaveToDrive: (blob: Blob, filename: string, mimeType: string) => Promise<DriveFileItem | null>;
  onOpenDrivePicker: () => void;
}

const BACKDROP_OPTIONS: { id: BackdropMode; label: string; swatch: string }[] = [
  { id: 'footage-preview', label: 'Video Preview', swatch: '#2B303A' },
  { id: 'chroma-green', label: 'Green Screen', swatch: '#00B140' },
  { id: 'chroma-blue', label: 'Blue Screen', swatch: '#0047BB' },
  { id: 'studio-dark', label: 'Studio Dark', swatch: '#0F1115' },
  { id: 'clean-light', label: 'Clean Light', swatch: '#E5E8EE' },
];

export const SubscribeVideoStudio: React.FC<SubscribeVideoStudioProps> = ({
  profile,
  onUpdateProfile,
  onResetProfile,
  config,
  onUpdateConfig,
  onRegisterPrimaryAction,
  onSaveToDrive,
  onOpenDrivePicker,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const avatarImgRef = useRef<HTMLImageElement | null>(null);
  const footageImgRef = useRef<HTMLImageElement | null>(null);
  const altThumbImgRef = useRef<HTMLImageElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [isUploadingDrive, setIsUploadingDrive] = useState(false);
  const [recordProgress, setRecordProgress] = useState(0);
  const [exportNotice, setExportNotice] = useState<{
    text: string;
    isError?: boolean;
    driveLink?: string;
  } | null>(null);

  // Track which sound cues have already fired in the current loop
  const firedCuesRef = useRef<{ whoosh: boolean; click: boolean; bell: boolean }>({
    whoosh: false,
    click: false,
    bell: false,
  });
  const progressRef = useRef(0);
  const isPlayingRef = useRef(true);
  const isRecordingRef = useRef(false);

  // Live preview stays fast at 720p logical resolution; exports render natively at 720p, 1080p, or 4K
  const width = config.aspectRatio === '16:9' ? 1280 : 720;
  const height = config.aspectRatio === '16:9' ? 720 : 1280;
  const resSpec = VIDEO_RESOLUTION_SPECS[config.resolution ?? '1080p'];
  const exportDims =
    config.aspectRatio === '16:9' ? resSpec.landscape : resSpec.portrait;

  // Load images cleanly (attach onload before src to avoid cached-image race on localhost)
  useEffect(() => {
    const loadImg = (src: string, fallback: string, onReady: (img: HTMLImageElement) => void) => {
      const img = new Image();
      if (/^https?:\/\//i.test(src)) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => onReady(img);
      img.onerror = () => {
        if (src !== fallback) {
          const fb = new Image();
          fb.onload = () => onReady(fb);
          fb.src = fallback;
        }
      };
      img.src = src;
      if (img.complete && img.naturalWidth > 0) {
        onReady(img);
      }
    };

    loadImg(profile.avatarUrl || STUDIO_ASSETS.avatar, STUDIO_ASSETS.avatar, (img) => {
      avatarImgRef.current = img;
    });
  }, [profile.avatarUrl]);

  useEffect(() => {
    const loadStatic = (src: string, onReady: (img: HTMLImageElement) => void) => {
      const img = new Image();
      img.onload = () => onReady(img);
      img.src = src;
      if (img.complete && img.naturalWidth > 0) {
        onReady(img);
      }
    };

    loadStatic(STUDIO_ASSETS.studioBg, (img) => {
      footageImgRef.current = img;
    });
    loadStatic(STUDIO_ASSETS.techBg, (img) => {
      altThumbImgRef.current = img;
    });
  }, []);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  const triggerCuesForProgress = useCallback(
    (p: number, toSpeakers: boolean, toRecorder: boolean) => {
      if (!config.enableSound) return;
      if (p >= 0.02 && !firedCuesRef.current.whoosh) {
        firedCuesRef.current.whoosh = true;
        studioSfx.playWhoosh(toSpeakers, toRecorder);
      }
      const clickPoint =
        config.template === 'classic-bell'
          ? 0.38
          : config.template === 'milestone-counter'
          ? 0.62
          : 0.44;
      if (p >= clickPoint && !firedCuesRef.current.click) {
        firedCuesRef.current.click = true;
        studioSfx.playClick(toSpeakers, toRecorder);
        studioSfx.playSubscribeConfirm(toSpeakers, toRecorder);
      }
      if (
        config.template === 'classic-bell' &&
        config.showBell &&
        p >= 0.62 &&
        !firedCuesRef.current.bell
      ) {
        firedCuesRef.current.bell = true;
        studioSfx.playBellChime(toSpeakers, toRecorder);
      }
    },
    [config.enableSound, config.showBell, config.template]
  );

  // Main 60fps animation loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      if (isPlayingRef.current && !isRecordingRef.current) {
        let next = progressRef.current + dt / Math.max(2, config.durationSec);
        if (next >= 1) {
          next = 0;
          firedCuesRef.current = { whoosh: false, click: false, bell: false };
        }
        progressRef.current = next;
        setProgress(next);
        triggerCuesForProgress(next, true, false);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderSubscribeFrame({
            ctx,
            width,
            height,
            progress: progressRef.current,
            profile,
            config,
            avatarImg: avatarImgRef.current,
            footageImg: footageImgRef.current,
            altThumbImg: altThumbImgRef.current,
          });
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [width, height, profile, config, triggerCuesForProgress]);

  const handleReplay = () => {
    progressRef.current = 0;
    setProgress(0);
    firedCuesRef.current = { whoosh: false, click: false, bell: false };
    setIsPlaying(true);
  };

  const handleScrub = (val: number) => {
    progressRef.current = val;
    setProgress(val);
    firedCuesRef.current = {
      whoosh: val > 0.05,
      click: val > 0.42,
      bell: val > 0.65,
    };
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateProfile({ avatarUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadSnapshot = () => {
    const outCanvas = document.createElement('canvas');
    outCanvas.width = exportDims.width;
    outCanvas.height = exportDims.height;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return;

    renderSubscribeFrame({
      ctx: outCtx,
      width: exportDims.width,
      height: exportDims.height,
      progress: progressRef.current,
      profile,
      config,
      avatarImg: avatarImgRef.current,
      footageImg: footageImgRef.current,
      altThumbImg: altThumbImgRef.current,
    });

    const url = outCanvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(profile.handle || 'channel').replace(/^@/, '')}-subscribe-overlay-${config.resolution}.png`;
    a.click();
    setExportNotice({
      text: `Downloaded ${resSpec.label} PNG frame (${exportDims.width} × ${exportDims.height}).`,
    });
    window.setTimeout(() => setExportNotice(null), 4000);
  };

  const runVideoExport = useCallback(
    async (destination: 'download' | 'drive') => {
      const previewCanvas = canvasRef.current;
      if (!previewCanvas || isRecordingRef.current) return;

      isRecordingRef.current = true;
      setIsRecording(true);
      setRecordProgress(0);
      setExportNotice(null);
      progressRef.current = 0;
      firedCuesRef.current = { whoosh: false, click: false, bell: false };

      try {
        const result = await exportSubscribeVideo({
          profile,
          config,
          avatarImg: avatarImgRef.current,
          footageImg: footageImgRef.current,
          altThumbImg: altThumbImgRef.current,
          previewCanvas,
          previewWidth: width,
          previewHeight: height,
          onProgress: (p) => {
            progressRef.current = p;
            setProgress(p);
            setRecordProgress(p);
          },
          onTriggerLiveCues: (p) => {
            triggerCuesForProgress(p, true, true);
          },
        });

        if (destination === 'download') {
          const blobUrl = URL.createObjectURL(result.blob);
          const link = document.createElement('a');
          link.href = blobUrl;
          link.download = result.filename;
          link.click();
          window.setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);

          setExportNotice({
            text: `Exported ${resSpec.label} ${result.formatLabel} (${result.width} × ${result.height} · ${result.fps} fps)${
              config.backdrop === 'chroma-green'
                ? ' with Green Screen ready for Chroma Key.'
                : '.'
            }`,
          });
          window.setTimeout(() => setExportNotice(null), 6000);
        } else {
          setIsUploadingDrive(true);
          const uploaded = await onSaveToDrive(result.blob, result.filename, result.mimeType);
          if (uploaded) {
            setExportNotice({
              text: `Saved "${uploaded.name}" (${resSpec.label} ${result.formatLabel}) to your Google Drive SubCraft Studio folder.`,
              driveLink: uploaded.webViewLink,
            });
          }
        }
      } catch (err) {
        setExportNotice({
          text:
            err instanceof Error
              ? err.message
              : 'Video export failed. Try switching between MP4 and WebM.',
          isError: true,
        });
      } finally {
        isRecordingRef.current = false;
        setIsRecording(false);
        setIsUploadingDrive(false);
        setRecordProgress(0);
      }
    },
    [config, height, onSaveToDrive, profile, resSpec.label, triggerCuesForProgress, width]
  );

  useEffect(() => {
    onRegisterPrimaryAction(() => {
      void runVideoExport('download');
    });
    return () => onRegisterPrimaryAction(null);
  }, [runVideoExport, onRegisterPrimaryAction]);

  const currentSec = (progress * config.durationSec).toFixed(1);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left 8 Columns: Broadcast Canvas Stage + Transport */}
      <div className="lg:col-span-8 space-y-5">
        <div className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
          {/* Stage Top Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#E4E7EC]">
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#525866]">
              <span className="font-semibold text-[#111318]">
                {ANIMATION_TEMPLATES.find((t) => t.id === config.template)?.name}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#111318]">
                {exportDims.width} × {exportDims.height} · {resSpec.fps} fps
              </span>
              <span aria-hidden="true">·</span>
              <span>{BACKDROP_OPTIONS.find((b) => b.id === config.backdrop)?.label}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Output format segmented switch (MP4 / WebM) */}
              <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-lg">
                {(['mp4', 'webm'] as VideoFormat[]).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    disabled={isRecording}
                    onClick={() => onUpdateConfig({ format: fmt })}
                    className={`px-2.5 py-1 text-xs font-mono font-semibold uppercase rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                      config.format === fmt
                        ? 'bg-white text-[#111318] shadow-xs'
                        : 'text-[#525866] hover:text-[#111318]'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>

              {/* Resolution segmented switch */}
              <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-lg">
                {(['720p', '1080p', '4k'] as VideoResolution[]).map((res) => (
                  <button
                    key={res}
                    type="button"
                    disabled={isRecording}
                    onClick={() => onUpdateConfig({ resolution: res })}
                    className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                      config.resolution === res
                        ? 'bg-white text-[#111318] shadow-xs'
                        : 'text-[#525866] hover:text-[#111318]'
                    }`}
                  >
                    {VIDEO_RESOLUTION_SPECS[res].shortLabel}
                  </button>
                ))}
              </div>

              {/* Aspect ratio segmented switch */}
              <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-lg">
                {(['16:9', '9:16'] as VideoAspectRatio[]).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    disabled={isRecording}
                    onClick={() => onUpdateConfig({ aspectRatio: ratio })}
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                      config.aspectRatio === ratio
                        ? 'bg-white text-[#111318] shadow-xs'
                        : 'text-[#525866] hover:text-[#111318]'
                    }`}
                  >
                    {ratio === '16:9' ? '16:9 Video' : '9:16 Shorts'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Canvas Viewport */}
          <div className="bg-[#111318] p-5 sm:p-7 flex items-center justify-center min-h-[420px]">
            <div
              className={`relative rounded-xl overflow-hidden shadow-2xl ring-1 ring-white/10 ${
                config.aspectRatio === '16:9'
                  ? 'w-full max-w-[820px] aspect-video'
                  : 'h-[520px] aspect-[9/16]'
              }`}
            >
              <canvas
                ref={canvasRef}
                width={width}
                height={height}
                className="w-full h-full block"
              />

              {isRecording && (
                <div className="absolute inset-x-0 bottom-0 bg-[#111318]/90 px-4 py-2.5 flex items-center justify-between gap-4 text-white text-xs">
                  <span className="font-medium">
                    {isUploadingDrive
                      ? 'Uploading video to Google Drive...'
                      : `Encoding ${resSpec.label} ${config.format.toUpperCase()} (${exportDims.width} × ${exportDims.height})...`}
                  </span>
                  <div className="flex items-center gap-3">
                    <div className="w-32 h-1.5 bg-white/20 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#E11D2E] transition-all duration-75"
                        style={{ width: `${Math.round(recordProgress * 100)}%` }}
                      />
                    </div>
                    <span className="font-mono tabular-nums">
                      {Math.round(recordProgress * 100)}%
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Playback & Export Transport Bar */}
          <div className="px-5 py-4 border-t border-[#E4E7EC] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                disabled={isRecording}
                aria-label={isPlaying ? 'Pause preview' : 'Play preview'}
                className="w-10 h-10 rounded-lg border border-[#D8DCE3] bg-white hover:bg-[#F6F7F9] text-[#111318] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={handleReplay}
                disabled={isRecording}
                aria-label="Replay animation"
                className="w-10 h-10 rounded-lg border border-[#D8DCE3] bg-white hover:bg-[#F6F7F9] text-[#111318] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onUpdateConfig({ enableSound: !config.enableSound })}
                aria-label={config.enableSound ? 'Mute sound effects' : 'Enable sound effects'}
                className={`w-10 h-10 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                  config.enableSound
                    ? 'border-[#111318] bg-[#111318] text-white'
                    : 'border-[#D8DCE3] bg-white text-[#525866] hover:text-[#111318]'
                }`}
              >
                {config.enableSound ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* Timeline Scrubber */}
            <div className="flex-1 min-w-[180px] flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={1}
                step={0.005}
                value={progress}
                disabled={isRecording}
                onChange={(e) => handleScrub(parseFloat(e.target.value))}
                aria-label="Timeline position"
                className="studio-slider flex-1"
              />
              <span className="text-xs font-mono tabular-nums text-[#525866] whitespace-nowrap shrink-0">
                {currentSec}s / {config.durationSec}.0s
              </span>
            </div>

            {/* Export actions */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDownloadSnapshot}
                disabled={isRecording}
                className="px-3 py-2 text-xs font-semibold text-[#111318] bg-white border border-[#D8DCE3] rounded-lg hover:bg-[#F6F7F9] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Camera className="w-3.5 h-3.5" />
                PNG
              </button>
              <button
                type="button"
                onClick={() => void runVideoExport('drive')}
                disabled={isRecording}
                className="px-3.5 py-2 text-xs font-semibold text-[#111318] bg-white border border-[#D8DCE3] rounded-lg hover:bg-[#F6F7F9] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                Save to Drive
              </button>
              <button
                type="button"
                onClick={() => void runVideoExport('download')}
                disabled={isRecording}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#E11D2E] hover:bg-[#C81828] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5" />
                {isRecording
                  ? isUploadingDrive
                    ? 'Uploading...'
                    : 'Encoding...'
                  : `Export ${resSpec.shortLabel} (.${config.format})`}
              </button>
            </div>
          </div>

          {exportNotice && (
            <div
              className={`px-5 py-2.5 border-t text-xs font-medium flex flex-wrap items-center justify-between gap-2 ${
                exportNotice.isError
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                  : 'bg-[#ECFDF3] border-[#ABEFC6] text-[#067647]'
              }`}
            >
              <span>{exportNotice.text}</span>
              {exportNotice.driveLink && (
                <a
                  href={exportNotice.driveLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold underline whitespace-nowrap"
                >
                  Open in Drive
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}
        </div>

        {/* Animation Template Picker Row */}
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-5">
          <div className="flex items-baseline justify-between gap-4 mb-4">
            <h2 className="text-base font-bold text-[#111318]">Animation Templates</h2>
            <span className="text-xs text-[#525866]">
              Switch Green Screen backdrop for instant Chroma Key in CapCut, Premiere, or OBS
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {ANIMATION_TEMPLATES.map((tpl) => {
              const active = config.template === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    onUpdateConfig({
                      template: tpl.id,
                      ...(tpl.id === 'shorts-spotlight' ? { aspectRatio: '9:16' } : {}),
                      ...(tpl.id === 'end-screen' ? { aspectRatio: '16:9' } : {}),
                    });
                    handleReplay();
                  }}
                  className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'border-[#111318] bg-[#F8F9FB]'
                      : 'border-[#E4E7EC] bg-white hover:border-[#C5CBD5]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-sm font-semibold text-[#111318]">{tpl.name}</span>
                    {active && (
                      <span className="text-xs font-semibold text-[#E11D2E]">Active</span>
                    )}
                  </div>
                  <p className="text-xs text-[#525866] leading-relaxed">{tpl.summary}</p>
                  <p className="text-xs text-[#7B8291] mt-2">{tpl.bestFor}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right 4 Columns: Inspector Sidebar */}
      <aside className="lg:col-span-4 bg-white border border-[#E4E7EC] rounded-2xl divide-y divide-[#ECEEF2]">
        {/* Section 1: Channel Identity */}
        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#111318]">Channel Identity</h2>
            <button
              type="button"
              onClick={onResetProfile}
              className="text-xs font-medium text-[#667085] hover:text-[#111318] transition-colors cursor-pointer"
            >
              Reset
            </button>
          </div>

          <div className="flex items-center gap-3.5">
            <img
              src={profile.avatarUrl}
              alt={profile.name}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-cover border border-[#E4E7EC] shrink-0"
            />
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#111318] bg-[#F2F4F7] hover:bg-[#E7EAF0] rounded-lg cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  Upload
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={onOpenDrivePicker}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#344054] bg-white border border-[#D8DCE3] hover:bg-[#F6F7F9] rounded-lg cursor-pointer transition-colors"
                >
                  From Drive
                </button>
              </div>
              <p className="text-xs text-[#6B7280] mt-1">Synced across all studio tools</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#475467] mb-1">
                Channel Name
              </label>
              <input
                type="text"
                value={profile.name}
                onChange={(e) => onUpdateProfile({ name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475467] mb-1">
                Handle
              </label>
              <input
                type="text"
                value={profile.handle}
                onChange={(e) => onUpdateProfile({ handle: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#475467] mb-1">
              YouTube Channel URL
            </label>
            <input
              type="url"
              value={profile.channelUrl}
              onChange={(e) => onUpdateProfile({ channelUrl: e.target.value })}
              placeholder="https://www.youtube.com/channel/..."
              className="w-full px-3 py-2 text-xs font-mono border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#475467] mb-1">
              Channel Tagline
            </label>
            <input
              type="text"
              value={profile.tagline}
              onChange={(e) => onUpdateProfile({ tagline: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#475467] mb-1">
                Subscribers
              </label>
              <input
                type="number"
                min={0}
                value={profile.subscriberCount}
                onChange={(e) =>
                  onUpdateProfile({ subscriberCount: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475467] mb-1">
                Next Milestone
              </label>
              <input
                type="number"
                min={1}
                value={profile.subscriberGoal}
                onChange={(e) =>
                  onUpdateProfile({ subscriberGoal: Math.max(1, Number(e.target.value) || 100) })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Backdrop & Keying */}
        <div className="p-5 space-y-3.5">
          <h2 className="text-sm font-bold text-[#111318]">Backdrop & Chroma Key</h2>
          <div className="grid grid-cols-2 gap-2">
            {BACKDROP_OPTIONS.map((opt) => {
              const active = config.backdrop === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateConfig({ backdrop: opt.id })}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'border-[#111318] bg-[#F6F7F9] text-[#111318]'
                      : 'border-[#E4E7EC] text-[#525866] hover:text-[#111318]'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-sm border border-black/15 shrink-0"
                    style={{ backgroundColor: opt.swatch }}
                  />
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 3: Motion & Styling */}
        <div className="p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#111318]">Overlay Styling & Timing</h2>

          {/* Accent color */}
          <div>
            <label className="block text-xs font-medium text-[#475467] mb-2">
              Button Accent Color
            </label>
            <div className="flex items-center gap-2">
              {ACCENT_SWATCHES.map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  title={sw.label}
                  onClick={() => onUpdateProfile({ accentColor: sw.hex })}
                  className={`w-7 h-7 rounded-full cursor-pointer transition-transform ${
                    profile.accentColor.toLowerCase() === sw.hex.toLowerCase()
                      ? 'ring-2 ring-offset-2 ring-[#111318] scale-105'
                      : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
              <input
                type="color"
                aria-label="Custom accent color"
                value={profile.accentColor}
                onChange={(e) => onUpdateProfile({ accentColor: e.target.value })}
                className="w-7 h-7 rounded cursor-pointer border border-[#D8DCE3] p-0.5 bg-white"
              />
            </div>
          </div>

          {/* Card Surface & Position */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#475467] mb-1.5">
                Card Surface
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2F4F7] rounded-lg">
                {(['light', 'dark'] as const).map((theme) => (
                  <button
                    key={theme}
                    type="button"
                    onClick={() => onUpdateConfig({ cardTheme: theme })}
                    className={`py-1.5 text-xs font-semibold rounded-md capitalize transition-colors cursor-pointer ${
                      config.cardTheme === theme
                        ? 'bg-white text-[#111318] shadow-xs'
                        : 'text-[#525866]'
                    }`}
                  >
                    {theme}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#475467] mb-1.5">
                Duration
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#F2F4F7] rounded-lg">
                {[4, 6, 8].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => onUpdateConfig({ durationSec: sec })}
                    className={`py-1.5 text-xs font-mono font-semibold rounded-md transition-colors cursor-pointer ${
                      config.durationSec === sec
                        ? 'bg-white text-[#111318] shadow-xs'
                        : 'text-[#525866]'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Position */}
          {config.template !== 'end-screen' && (
            <div>
              <label className="block text-xs font-medium text-[#475467] mb-1.5">
                Screen Placement
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#F2F4F7] rounded-lg">
                {(
                  [
                    { id: 'bottom-center', label: 'Bottom' },
                    { id: 'bottom-left', label: 'Left' },
                    { id: 'center', label: 'Center' },
                  ] as { id: OverlayPosition; label: string }[]
                ).map((pos) => (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() => onUpdateConfig({ position: pos.id })}
                    className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      config.position === pos.id
                        ? 'bg-white text-[#111318] shadow-xs'
                        : 'text-[#525866]'
                    }`}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* CTA Labels */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#475467] mb-1">
                CTA Label
              </label>
              <input
                type="text"
                value={config.ctaLabel}
                onChange={(e) => onUpdateConfig({ ctaLabel: e.target.value })}
                className="w-full px-3 py-1.5 text-sm border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475467] mb-1">
                Clicked State
              </label>
              <input
                type="text"
                value={config.subscribedLabel}
                onChange={(e) => onUpdateConfig({ subscribedLabel: e.target.value })}
                className="w-full px-3 py-1.5 text-sm border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
              />
            </div>
          </div>

          {config.template === 'classic-bell' && (
            <label className="flex items-center justify-between pt-1 cursor-pointer">
              <span className="text-xs font-medium text-[#344054]">
                Include Notification Bell Ring
              </span>
              <input
                type="checkbox"
                checked={config.showBell}
                onChange={(e) => onUpdateConfig({ showBell: e.target.checked })}
                className="w-4 h-4 accent-[#E11D2E] cursor-pointer"
              />
            </label>
          )}
        </div>
      </aside>
    </div>
  );
};
