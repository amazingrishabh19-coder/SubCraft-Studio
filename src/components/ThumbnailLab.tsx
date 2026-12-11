import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CloudUpload,
  Download,
  ExternalLink,
  Monitor,
  Smartphone,
  Upload,
} from 'lucide-react';
import {
  ACCENT_SWATCHES,
  FEED_COMPETITORS,
  STUDIO_ASSETS,
  THUMBNAIL_BACKDROPS,
  THUMBNAIL_LAYOUTS,
} from '../data/presets';
import { ChannelProfile, DriveFileItem, ThumbnailConfig } from '../types/studio';
import { renderThumbnailCanvas } from '../utils/thumbnailCanvasRenderer';

interface ThumbnailLabProps {
  profile: ChannelProfile;
  config: ThumbnailConfig;
  onUpdateConfig: (patch: Partial<ThumbnailConfig>) => void;
  onRegisterPrimaryAction: (fn: (() => void) | null) => void;
  onSaveToDrive: (blob: Blob, filename: string, mimeType: string) => Promise<DriveFileItem | null>;
  onOpenDrivePicker: () => void;
}

export const ThumbnailLab: React.FC<ThumbnailLabProps> = ({
  profile,
  config,
  onUpdateConfig,
  onRegisterPrimaryAction,
  onSaveToDrive,
  onOpenDrivePicker,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const avatarImgRef = useRef<HTMLImageElement | null>(null);

  const [viewMode, setViewMode] = useState<'editor' | 'feed'>('editor');
  const [feedDevice, setFeedDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [feedTheme, setFeedTheme] = useState<'light' | 'dark'>('light');
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [isSavingDrive, setIsSavingDrive] = useState(false);
  const [exportMessage, setExportMessage] = useState<{
    text: string;
    isError?: boolean;
    driveLink?: string;
  } | null>(null);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderThumbnailCanvas(
      ctx,
      1280,
      720,
      config,
      profile,
      bgImgRef.current,
      avatarImgRef.current
    );

    try {
      setPreviewDataUrl(canvas.toDataURL('image/jpeg', 0.9));
    } catch {
      // Ignore tainted canvas if any
    }
  }, [config, profile]);

  useEffect(() => {
    const src = config.backgroundUrl || STUDIO_ASSETS.studioBg;
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      bgImgRef.current = img;
      redraw();
    };
    img.onerror = () => {
      if (src !== STUDIO_ASSETS.studioBg) {
        const fb = new Image();
        fb.onload = () => {
          bgImgRef.current = fb;
          redraw();
        };
        fb.src = STUDIO_ASSETS.studioBg;
      }
    };
    img.src = src;
    if (img.complete && img.naturalWidth > 0) {
      bgImgRef.current = img;
      redraw();
    }
  }, [config.backgroundUrl, redraw]);

  useEffect(() => {
    const src = profile.avatarUrl || STUDIO_ASSETS.avatar;
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      avatarImgRef.current = img;
      redraw();
    };
    img.onerror = () => {
      if (src !== STUDIO_ASSETS.avatar) {
        const fb = new Image();
        fb.onload = () => {
          avatarImgRef.current = fb;
          redraw();
        };
        fb.src = STUDIO_ASSETS.avatar;
      }
    };
    img.src = src;
    if (img.complete && img.naturalWidth > 0) {
      avatarImgRef.current = img;
      redraw();
    }
  }, [profile.avatarUrl, redraw]);

  useEffect(() => {
    redraw();
  }, [redraw]);

  const handleDownloadPng = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    redraw();
    const url = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(profile.handle || 'channel').replace(/^@/, '')}-thumbnail-1280x720.png`;
    link.click();
    setExportMessage({
      text: 'Downloaded 1280 × 720 PNG thumbnail ready for YouTube Studio.',
    });
    window.setTimeout(() => setExportMessage(null), 3500);
  }, [profile.handle, redraw]);

  const handleSaveThumbnailToDrive = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || isSavingDrive) return;
    redraw();
    setIsSavingDrive(true);
    setExportMessage(null);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (!blob) throw new Error('Could not encode PNG thumbnail.');
      const filename = `${(profile.handle || 'channel').replace(/^@/, '')}-thumbnail-1280x720.png`;
      const uploaded = await onSaveToDrive(blob, filename, 'image/png');
      if (uploaded) {
        setExportMessage({
          text: `Saved "${uploaded.name}" to your Google Drive SubCraft Studio folder.`,
          driveLink: uploaded.webViewLink,
        });
      }
    } catch (err) {
      setExportMessage({
        text: err instanceof Error ? err.message : 'Failed to save thumbnail to Google Drive.',
        isError: true,
      });
    } finally {
      setIsSavingDrive(false);
    }
  }, [isSavingDrive, onSaveToDrive, profile.handle, redraw]);

  useEffect(() => {
    onRegisterPrimaryAction(() => handleDownloadPng());
    return () => onRegisterPrimaryAction(null);
  }, [handleDownloadPng, onRegisterPrimaryAction]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateConfig({ backgroundUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  // Real deterministic readability diagnostics (no fake arbitrary scores)
  const diagnostics = useMemo(() => {
    const words = `${config.headlineTop} ${config.headlineBottom}`
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    const titleLen = config.videoTitle.trim().length;
    return [
      {
        label: 'Thumbnail word count',
        value: `${words.length} words`,
        status: words.length <= 5 ? 'Pass' : 'Tighten to ≤ 5 words',
        ok: words.length <= 5,
      },
      {
        label: 'Title mobile fit',
        value: `${titleLen} / 60 chars`,
        status: titleLen <= 60 ? 'No truncation' : 'Trims on mobile',
        ok: titleLen <= 60,
      },
      {
        label: 'Background scrim',
        value: `${config.vignette}%`,
        status: config.vignette >= 40 ? 'Readable contrast' : 'Raise scrim ≥ 40%',
        ok: config.vignette >= 40,
      },
    ];
  }, [config.headlineTop, config.headlineBottom, config.videoTitle, config.vignette]);

  const isDarkFeed = feedTheme === 'dark';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left 8 Columns: Canvas Editor or Live YouTube Feed Simulator */}
      <div className="lg:col-span-8 space-y-5">
        {/* Keep offscreen/live 1280x720 canvas mounted at all times for instant PNG export */}
        <div className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-[#E4E7EC]">
            <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('editor')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'editor'
                    ? 'bg-white text-[#111318] shadow-xs'
                    : 'text-[#525866] hover:text-[#111318]'
                }`}
              >
                Canvas Editor
              </button>
              <button
                type="button"
                onClick={() => setViewMode('feed')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'feed'
                    ? 'bg-white text-[#111318] shadow-xs'
                    : 'text-[#525866] hover:text-[#111318]'
                }`}
              >
                YouTube Feed Preview
              </button>
            </div>

            {viewMode === 'feed' ? (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setFeedDevice('desktop')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md flex items-center gap-1.5 cursor-pointer ${
                      feedDevice === 'desktop' ? 'bg-white text-[#111318] shadow-xs' : 'text-[#525866]'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    Desktop
                  </button>
                  <button
                    type="button"
                    onClick={() => setFeedDevice('mobile')}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md flex items-center gap-1.5 cursor-pointer ${
                      feedDevice === 'mobile' ? 'bg-white text-[#111318] shadow-xs' : 'text-[#525866]'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    Mobile
                  </button>
                </div>

                <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-lg">
                  {(['light', 'dark'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setFeedTheme(t)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                        feedTheme === t ? 'bg-white text-[#111318] shadow-xs' : 'text-[#525866]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono tabular-nums text-[#525866] mr-1">
                  1280 × 720 px
                </span>
                <button
                  type="button"
                  disabled={isSavingDrive}
                  onClick={() => void handleSaveThumbnailToDrive()}
                  className="px-3 py-1.5 text-xs font-semibold text-[#111318] bg-white border border-[#D8DCE3] hover:bg-[#F6F7F9] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  {isSavingDrive ? 'Saving...' : 'Save to Drive'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#E11D2E] hover:bg-[#C81828] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PNG
                </button>
              </div>
            )}
          </div>

          {/* Canvas Editor Viewport */}
          <div className={viewMode === 'editor' ? 'block' : 'hidden'}>
            <div className="bg-[#111318] p-5 sm:p-7 flex items-center justify-center">
              <div className="w-full max-w-[820px] aspect-video rounded-xl overflow-hidden shadow-2xl ring-1 ring-white/10">
                <canvas
                  ref={canvasRef}
                  width={1280}
                  height={720}
                  className="w-full h-full block"
                />
              </div>
            </div>
          </div>

          {/* Live YouTube Feed Preview */}
          {viewMode === 'feed' && (
            <div
              className={`p-6 transition-colors ${
                isDarkFeed ? 'bg-[#0F0F0F] text-[#F1F1F1]' : 'bg-white text-[#0F0F0F]'
              }`}
            >
              <div
                className={
                  feedDevice === 'mobile'
                    ? 'max-w-[380px] mx-auto space-y-6'
                    : 'grid grid-cols-1 sm:grid-cols-2 gap-5'
                }
              >
                {/* User's Thumbnail Card */}
                <article className="space-y-2.5">
                  <div className="relative aspect-video rounded-xl overflow-hidden bg-[#1B1E24]">
                    {previewDataUrl ? (
                      <img
                        src={previewDataUrl}
                        alt={config.videoTitle}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : null}
                    <span className="absolute bottom-2 right-2 bg-black/85 text-white text-[11px] font-mono font-semibold tabular-nums px-1.5 py-0.5 rounded">
                      {config.videoDuration || '12:48'}
                    </span>
                  </div>
                  <div className="flex gap-3">
                    <img
                      src={profile.avatarUrl}
                      alt={profile.name}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover shrink-0 mt-0.5"
                    />
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold leading-snug line-clamp-2">
                        {config.videoTitle || 'Untitled Video'}
                      </h3>
                      <p
                        className={`text-xs mt-1 ${
                          isDarkFeed ? 'text-[#AAAAAA]' : 'text-[#606060]'
                        }`}
                      >
                        {profile.name} · 1.2K views · 18 minutes ago
                      </p>
                    </div>
                  </div>
                </article>

                {/* Competing Feed Cards */}
                {FEED_COMPETITORS.slice(0, feedDevice === 'mobile' ? 2 : 3).map((vid) => (
                  <article key={vid.id} className="space-y-2.5">
                    <div className="relative aspect-video rounded-xl overflow-hidden bg-[#1B1E24]">
                      <img
                        src={vid.image}
                        alt={vid.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-2 right-2 bg-black/85 text-white text-[11px] font-mono font-semibold tabular-nums px-1.5 py-0.5 rounded">
                        {vid.duration}
                      </span>
                    </div>
                    <div className="flex gap-3">
                      <div
                        className="w-9 h-9 rounded-full shrink-0 mt-0.5 flex items-center justify-center text-white text-xs font-bold"
                        style={{ backgroundColor: vid.avatarBg }}
                      >
                        {vid.initials}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold leading-snug line-clamp-2">
                          {vid.title}
                        </h3>
                        <p
                          className={`text-xs mt-1 ${
                            isDarkFeed ? 'text-[#AAAAAA]' : 'text-[#606060]'
                          }`}
                        >
                          {vid.channel} · {vid.views} · {vid.age}
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {exportMessage && (
            <div
              className={`px-5 py-2.5 border-t text-xs font-medium flex flex-wrap items-center justify-between gap-2 ${
                exportMessage.isError
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                  : 'bg-[#ECFDF3] border-[#ABEFC6] text-[#067647]'
              }`}
            >
              <span>{exportMessage.text}</span>
              {exportMessage.driveLink && (
                <a
                  href={exportMessage.driveLink}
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

        {/* Deterministic Readability Diagnostics Strip */}
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-5">
          <div className="flex items-baseline justify-between gap-4 mb-4">
            <h2 className="text-base font-bold text-[#111318]">Pre-Publish Readability Check</h2>
            <span className="text-xs text-[#525866]">
              Instant legibility checks for desktop and mobile feeds
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#ECEEF2]">
            {diagnostics.map((item) => (
              <div key={item.label} className="py-3 sm:py-0 sm:px-5 first:pt-0 first:sm:pl-0 last:pb-0 last:sm:pr-0">
                <p className="text-xs text-[#525866]">{item.label}</p>
                <p className="text-lg font-bold font-mono tabular-nums text-[#111318] mt-1">
                  {item.value}
                </p>
                <p
                  className={`text-xs font-semibold mt-1 flex items-center gap-1 ${
                    item.ok ? 'text-[#067647]' : 'text-[#B45309]'
                  }`}
                >
                  {item.ok && <Check className="w-3.5 h-3.5" />}
                  {item.status}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right 4 Columns: Thumbnail Controls */}
      <aside className="lg:col-span-4 bg-white border border-[#E4E7EC] rounded-2xl divide-y divide-[#ECEEF2]">
        {/* Background Photo */}
        <div className="p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#111318]">Background Image</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenDrivePicker}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#344054] bg-white border border-[#D8DCE3] hover:bg-[#F6F7F9] rounded-lg cursor-pointer transition-colors"
              >
                From Drive
              </button>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#111318] bg-[#F2F4F7] hover:bg-[#E7EAF0] rounded-lg cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5" />
                Upload
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {THUMBNAIL_BACKDROPS.map((bg) => {
              const active = config.backgroundUrl === bg.url;
              return (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => onUpdateConfig({ backgroundUrl: bg.url })}
                  className={`group rounded-lg overflow-hidden border text-left transition-all cursor-pointer ${
                    active ? 'border-[#111318] ring-1 ring-[#111318]' : 'border-[#E4E7EC]'
                  }`}
                >
                  <div className="aspect-video overflow-hidden bg-[#111318]">
                    <img
                      src={bg.url}
                      alt={bg.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                  </div>
                  <div className="px-2 py-1 text-[11px] font-medium text-[#344054] truncate">
                    {bg.label}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Typography & Title */}
        <div className="p-5 space-y-3.5">
          <h2 className="text-sm font-bold text-[#111318]">Headline & Feed Title</h2>

          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#475467] mb-1">
                Line 1 (Impact Text)
              </label>
              <input
                type="text"
                value={config.headlineTop}
                onChange={(e) => onUpdateConfig({ headlineTop: e.target.value })}
                className="w-full px-3 py-2 text-sm font-semibold border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#475467] mb-1">
                Line 2
              </label>
              <input
                type="text"
                value={config.headlineBottom}
                onChange={(e) => onUpdateConfig({ headlineBottom: e.target.value })}
                className="w-full px-3 py-2 text-sm font-semibold border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#475467] mb-1">
                  Highlight Word
                </label>
                <input
                  type="text"
                  placeholder="e.g. STOP"
                  value={config.highlightWord}
                  onChange={(e) => onUpdateConfig({ highlightWord: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475467] mb-1">
                  Corner Tag
                </label>
                <input
                  type="text"
                  placeholder="Optional"
                  value={config.badgeText}
                  onChange={(e) => onUpdateConfig({ badgeText: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-[#475467]">
                  YouTube Video Title (for Feed Preview)
                </label>
                <span className="text-xs font-mono tabular-nums text-[#6B7280]">
                  {config.videoTitle.length}/60
                </span>
              </div>
              <input
                type="text"
                value={config.videoTitle}
                onChange={(e) => onUpdateConfig({ videoTitle: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
              />
            </div>
          </div>
        </div>

        {/* Layout & Grading */}
        <div className="p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#111318]">Composition & Grading</h2>

          <div className="grid grid-cols-2 gap-2">
            {THUMBNAIL_LAYOUTS.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => onUpdateConfig({ layout: l.id })}
                className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  config.layout === l.id
                    ? 'border-[#111318] bg-[#F6F7F9] text-[#111318]'
                    : 'border-[#E4E7EC] text-[#525866] hover:text-[#111318]'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {ACCENT_SWATCHES.map((sw) => (
              <button
                key={sw.hex}
                type="button"
                title={sw.label}
                onClick={() => onUpdateConfig({ accentColor: sw.hex })}
                className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                  config.accentColor.toLowerCase() === sw.hex.toLowerCase()
                    ? 'ring-2 ring-offset-2 ring-[#111318]'
                    : 'hover:scale-105'
                }`}
                style={{ backgroundColor: sw.hex }}
              />
            ))}
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#475467]">Contrast Scrim</span>
                <span className="font-mono tabular-nums text-[#111318]">{config.vignette}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={95}
                value={config.vignette}
                onChange={(e) => onUpdateConfig({ vignette: Number(e.target.value) })}
                className="studio-slider w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#475467]">Photo Contrast</span>
                <span className="font-mono tabular-nums text-[#111318]">{config.contrast}%</span>
              </div>
              <input
                type="range"
                min={80}
                max={145}
                value={config.contrast}
                onChange={(e) => onUpdateConfig({ contrast: Number(e.target.value) })}
                className="studio-slider w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#475467]">Color Saturation</span>
                <span className="font-mono tabular-nums text-[#111318]">{config.saturation}%</span>
              </div>
              <input
                type="range"
                min={60}
                max={150}
                value={config.saturation}
                onChange={(e) => onUpdateConfig({ saturation: Number(e.target.value) })}
                className="studio-slider w-full"
              />
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-xs font-medium text-[#344054]">Show Focal Pointer Arrow</span>
              <input
                type="checkbox"
                checked={config.showArrow}
                onChange={(e) => onUpdateConfig({ showArrow: e.target.checked })}
                className="w-4 h-4 accent-[#E11D2E] cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-xs font-medium text-[#344054]">Show Channel Mark</span>
              <input
                type="checkbox"
                checked={config.showChannelMark}
                onChange={(e) => onUpdateConfig({ showChannelMark: e.target.checked })}
                className="w-4 h-4 accent-[#E11D2E] cursor-pointer"
              />
            </label>
          </div>
        </div>
      </aside>
    </div>
  );
};
