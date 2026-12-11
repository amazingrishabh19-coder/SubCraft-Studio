import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Check, CloudUpload, Copy, Download, ExternalLink } from 'lucide-react';
import { ChannelProfile, DriveFileItem, SubscribeLinkConfig } from '../types/studio';
import { copyToClipboard } from '../utils/clipboard';

interface SubscribeLinkKitProps {
  profile: ChannelProfile;
  onUpdateProfile: (patch: Partial<ChannelProfile>) => void;
  onRegisterPrimaryAction: (fn: (() => void) | null) => void;
  onSaveToDrive: (blob: Blob, filename: string, mimeType: string) => Promise<DriveFileItem | null>;
}

function buildSmartSubscribeUrl(cfg: SubscribeLinkConfig, fallbackHandle: string): string {
  const raw = (cfg.channelInput || fallbackHandle || '@yourchannel').trim();
  let base = '';

  if (/^https?:\/\//i.test(raw)) {
    try {
      const parsed = new URL(raw);
      parsed.searchParams.set('sub_confirmation', '1');
      if (cfg.utmSource.trim()) parsed.searchParams.set('utm_source', cfg.utmSource.trim());
      if (cfg.utmMedium.trim()) parsed.searchParams.set('utm_medium', cfg.utmMedium.trim());
      if (cfg.utmCampaign.trim()) parsed.searchParams.set('utm_campaign', cfg.utmCampaign.trim());
      return parsed.toString();
    } catch {
      base = `https://www.youtube.com/${raw.replace(/^\/+/, '')}`;
    }
  } else if (/^UC[\w-]{16,}$/.test(raw)) {
    base = `https://www.youtube.com/channel/${raw}`;
  } else {
    const cleanHandle = raw.startsWith('@') ? raw : `@${raw.replace(/\s+/g, '')}`;
    base = `https://www.youtube.com/${cleanHandle}`;
  }

  const url = new URL(base);
  url.searchParams.set('sub_confirmation', '1');
  if (cfg.utmSource.trim()) url.searchParams.set('utm_source', cfg.utmSource.trim());
  if (cfg.utmMedium.trim()) url.searchParams.set('utm_medium', cfg.utmMedium.trim());
  if (cfg.utmCampaign.trim()) url.searchParams.set('utm_campaign', cfg.utmCampaign.trim());
  return url.toString();
}

export const SubscribeLinkKit: React.FC<SubscribeLinkKitProps> = ({
  profile,
  onUpdateProfile,
  onRegisterPrimaryAction,
  onSaveToDrive,
}) => {
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [config, setConfig] = useState<SubscribeLinkConfig>({
    channelInput: profile.channelUrl || profile.handle,
    utmSource: 'instagram',
    utmMedium: 'bio',
    utmCampaign: 'subscribe_push',
    qrForeground: '#111318',
    qrBackground: '#FFFFFF',
    cardHeadline: `Subscribe to ${profile.name}`,
    cardSubline: 'Scan to open the 1-tap YouTube confirmation prompt',
  });

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isSavingDrive, setIsSavingDrive] = useState(false);
  const [downloadMsg, setDownloadMsg] = useState<{
    text: string;
    isError?: boolean;
    driveLink?: string;
  } | null>(null);

  // Sync channelUrl and channel name when updated from other studio tabs
  useEffect(() => {
    setConfig((prev) => ({
      ...prev,
      channelInput: profile.channelUrl || profile.handle,
      cardHeadline: `Subscribe to ${profile.name}`,
    }));
  }, [profile.channelUrl, profile.handle, profile.name]);

  const smartUrl = useMemo(
    () => buildSmartSubscribeUrl(config, profile.handle),
    [config, profile.handle]
  );

  // Render crisp QR code onto canvas
  useEffect(() => {
    const canvas = qrCanvasRef.current;
    if (!canvas) return;
    void QRCode.toCanvas(canvas, smartUrl, {
      width: 240,
      margin: 2,
      color: {
        dark: config.qrForeground,
        light: config.qrBackground,
      },
      errorCorrectionLevel: 'M',
    });
  }, [smartUrl, config.qrForeground, config.qrBackground]);

  const copyText = async (text: string, id: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 2000);
    }
  };

  const renderQrCardCanvas = useCallback((): HTMLCanvasElement | null => {
    const qrCanvas = qrCanvasRef.current;
    if (!qrCanvas) return null;

    const out = document.createElement('canvas');
    out.width = 900;
    out.height = 1120;
    const ctx = out.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, out.width, out.height);

    ctx.fillStyle = profile.accentColor || '#E11D2E';
    ctx.fillRect(0, 0, out.width, 20);

    ctx.fillStyle = '#111318';
    ctx.font = '800 46px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(config.cardHeadline || profile.name, out.width / 2, 130);

    ctx.fillStyle = '#525866';
    ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(config.cardSubline, out.width / 2, 180);

    const qrSize = 540;
    const qrX = (out.width - qrSize) / 2;
    const qrY = 250;

    ctx.strokeStyle = '#E4E7EC';
    ctx.lineWidth = 4;
    ctx.strokeRect(qrX - 24, qrY - 24, qrSize + 48, qrSize + 48);
    ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

    ctx.fillStyle = profile.accentColor || '#E11D2E';
    ctx.font = '700 30px "JetBrains Mono", monospace';
    ctx.fillText(profile.handle || '@channel', out.width / 2, 910);

    ctx.fillStyle = '#525866';
    ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(profile.tagline || 'New videos every week on YouTube', out.width / 2, 965);

    ctx.fillStyle = '#98A2B3';
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillText('youtube.com · Direct Subscribe Prompt', out.width / 2, 1045);

    return out;
  }, [config.cardHeadline, config.cardSubline, profile]);

  const handleDownloadQrCard = useCallback(() => {
    const out = renderQrCardCanvas();
    if (!out) return;
    const link = document.createElement('a');
    link.href = out.toDataURL('image/png');
    link.download = `${(profile.handle || 'channel').replace(/^@/, '')}-subscribe-qr-card.png`;
    link.click();

    setDownloadMsg({ text: 'High-resolution QR Subscribe Card (PNG) downloaded.' });
    window.setTimeout(() => setDownloadMsg(null), 3500);
  }, [profile.handle, renderQrCardCanvas]);

  const handleSaveQrToDrive = useCallback(async () => {
    const out = renderQrCardCanvas();
    if (!out || isSavingDrive) return;
    setIsSavingDrive(true);
    setDownloadMsg(null);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        out.toBlob((b) => resolve(b), 'image/png')
      );
      if (!blob) throw new Error('Could not encode QR card PNG.');
      const filename = `${(profile.handle || 'channel').replace(/^@/, '')}-subscribe-qr-card.png`;
      const uploaded = await onSaveToDrive(blob, filename, 'image/png');
      if (uploaded) {
        setDownloadMsg({
          text: `Saved "${uploaded.name}" to your Google Drive SubCraft Studio folder.`,
          driveLink: uploaded.webViewLink,
        });
      }
    } catch (err) {
      setDownloadMsg({
        text: err instanceof Error ? err.message : 'Failed to save QR card to Google Drive.',
        isError: true,
      });
    } finally {
      setIsSavingDrive(false);
    }
  }, [isSavingDrive, onSaveToDrive, profile.handle, renderQrCardCanvas]);

  useEffect(() => {
    onRegisterPrimaryAction(() => handleDownloadQrCard());
    return () => onRegisterPrimaryAction(null);
  }, [handleDownloadQrCard, onRegisterPrimaryAction]);

  const snippets = useMemo(
    () => [
      {
        id: 'desc-top',
        title: 'Video Description Top Fold',
        note: 'Paste in the first two lines so mobile viewers see it before tapping "more".',
        text: `Subscribe for weekly episodes from ${profile.name}:\n${smartUrl}`,
      },
      {
        id: 'pinned-cta',
        title: 'Pinned Comment Subscribe Prompt',
        note: 'Combines an easy question with a one-click subscribe popup.',
        text: `Which tip are you trying first? Drop it below — and if you're new here, join ${profile.name} with one click: ${smartUrl}`,
      },
      {
        id: 'cross-promo',
        title: 'Instagram / X / Newsletter Bio Line',
        note: 'Tracks external subscriber clicks cleanly via your UTM tags.',
        text: `Watch the full breakdown + subscribe on YouTube → ${smartUrl}`,
      },
    ],
    [profile.name, smartUrl]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left 7 Columns: Smart Link Output + Simulated Popup + Copy Snippets */}
      <div className="lg:col-span-7 space-y-6">
        {/* Generated One-Click Subscribe URL */}
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-[#111318]">One-Click Subscribe Confirmation Link</h2>
            <p className="text-sm text-[#525866] mt-1">
              Appending <code className="font-mono text-xs text-[#111318]">?sub_confirmation=1</code> opens YouTube&apos;s official subscribe dialog immediately when visitors arrive from bio links, emails, or QR codes.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="flex-1 bg-[#F6F7F9] border border-[#E4E7EC] rounded-xl px-4 py-3 font-mono text-xs text-[#111318] break-all select-all">
              {smartUrl}
            </div>
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void copyText(smartUrl, 'main-url')}
                className="px-4 py-2.5 text-xs font-semibold text-white bg-[#111318] hover:bg-[#232732] rounded-xl transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {copiedId === 'main-url' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedId === 'main-url' ? 'Copied' : 'Copy Link'}
              </button>
              <a
                href={smartUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2.5 text-xs font-semibold text-[#111318] bg-white border border-[#D8DCE3] hover:bg-[#F6F7F9] rounded-xl transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Test
              </a>
            </div>
          </div>

          {/* Inputs for channel + UTM */}
          <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#475467] mb-1">
                YouTube Channel URL, @handle, or Channel ID
              </label>
              <input
                type="text"
                value={config.channelInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setConfig((c) => ({ ...c, channelInput: val }));
                  onUpdateProfile({ channelUrl: val });
                }}
                placeholder="@yourchannel or https://youtube.com/channel/..."
                className="w-full px-3.5 py-2 text-sm font-mono border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#475467] mb-1">
                Campaign Source (utm_source)
              </label>
              <input
                type="text"
                value={config.utmSource}
                onChange={(e) => setConfig((c) => ({ ...c, utmSource: e.target.value }))}
                placeholder="instagram, newsletter, qr"
                className="w-full px-3 py-2 text-sm border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#475467] mb-1">
                Campaign Name (utm_campaign)
              </label>
              <input
                type="text"
                value={config.utmCampaign}
                onChange={(e) => setConfig((c) => ({ ...c, utmCampaign: e.target.value }))}
                placeholder="launch_week"
                className="w-full px-3 py-2 text-sm border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
              />
            </div>
          </div>
        </div>

        {/* Ready-to-Paste Placement Snippets */}
        <div className="bg-white border border-[#E4E7EC] rounded-2xl divide-y divide-[#ECEEF2]">
          <div className="px-6 py-4">
            <h2 className="text-base font-bold text-[#111318]">Ready-to-Paste Placements</h2>
            <p className="text-xs text-[#525866] mt-0.5">
              Drop these into descriptions, pinned comments, and social bios to convert outside traffic.
            </p>
          </div>
          {snippets.map((item) => (
            <div key={item.id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-[#111318]">{item.title}</span>
                  <span aria-hidden="true" className="text-[#98A2B3]">·</span>
                  <span className="text-[#667085]">{item.note}</span>
                </div>
                <p className="text-sm text-[#344054] whitespace-pre-line font-normal leading-relaxed">
                  {item.text}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void copyText(item.text, item.id)}
                className="px-3 py-1.5 text-xs font-semibold text-[#111318] bg-[#F2F4F7] hover:bg-[#E7EAF0] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start cursor-pointer"
              >
                {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-[#067647]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedId === item.id ? 'Copied' : 'Copy'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Right 5 Columns: Scannable QR Card + Visitor Confirmation Preview */}
      <div className="lg:col-span-5 space-y-6">
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#111318]">Scannable Subscribe QR Card</h2>
              <p className="text-xs text-[#525866] mt-0.5">
                Use on livestreams, Instagram Stories, event slides, or printed flyers
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isSavingDrive}
                onClick={() => void handleSaveQrToDrive()}
                className="px-3 py-2 text-xs font-semibold text-[#111318] bg-white border border-[#D8DCE3] hover:bg-[#F6F7F9] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                {isSavingDrive ? 'Saving...' : 'Drive'}
              </button>
              <button
                type="button"
                onClick={handleDownloadQrCard}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-[#E11D2E] hover:bg-[#C81828] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Save PNG
              </button>
            </div>
          </div>

          <div className="bg-[#F6F7F9] border border-[#E4E7EC] rounded-xl p-6 flex flex-col items-center text-center">
            <p className="font-display text-lg font-bold text-[#111318]">{config.cardHeadline}</p>
            <p className="text-xs text-[#525866] mt-1 mb-4">{config.cardSubline}</p>
            <div className="bg-white p-3 rounded-xl border border-[#E4E7EC]">
              <canvas ref={qrCanvasRef} className="block w-[200px] h-[200px]" />
            </div>
            <p className="font-mono text-xs font-semibold text-[#E11D2E] mt-4">
              {profile.handle}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#475467] mb-1">
                Card Headline
              </label>
              <input
                type="text"
                value={config.cardHeadline}
                onChange={(e) => setConfig((c) => ({ ...c, cardHeadline: e.target.value }))}
                className="w-full px-3 py-1.5 text-sm border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475467] mb-1">
                Card Subline
              </label>
              <input
                type="text"
                value={config.cardSubline}
                onChange={(e) => setConfig((c) => ({ ...c, cardSubline: e.target.value }))}
                className="w-full px-3 py-1.5 text-sm border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
              />
            </div>
          </div>

          {downloadMsg && (
            <div
              className={`px-4 py-2.5 border rounded-lg text-xs font-medium flex flex-wrap items-center justify-between gap-2 ${
                downloadMsg.isError
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                  : 'bg-[#ECFDF3] border-[#ABEFC6] text-[#067647]'
              }`}
            >
              <span>{downloadMsg.text}</span>
              {downloadMsg.driveLink && (
                <a
                  href={downloadMsg.driveLink}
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

        {/* Visitor Confirmation Dialog Preview */}
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-6 space-y-3">
          <p className="text-xs font-semibold text-[#525866]">
            What visitors see when clicking your link
          </p>
          <div className="border border-[#D8DCE3] rounded-xl p-5 bg-[#FAFAFB] space-y-3">
            <div className="flex items-center gap-3">
              <img
                src={profile.avatarUrl}
                alt={profile.name}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover"
              />
              <div>
                <p className="text-sm font-bold text-[#111318]">
                  Confirm channel subscription
                </p>
                <p className="text-xs text-[#525866]">
                  Are you sure you want to subscribe to {profile.name}?
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <span className="px-3 py-1.5 text-xs font-semibold text-[#525866]">Cancel</span>
              <span
                className="px-4 py-1.5 text-xs font-semibold text-white rounded-full"
                style={{ backgroundColor: profile.accentColor || '#E11D2E' }}
              >
                Subscribe
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
