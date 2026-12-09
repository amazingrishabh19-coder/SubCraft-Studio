import { ChannelProfile, ThumbnailConfig } from '../types/studio';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number
) {
  if (!img.complete || img.naturalWidth === 0) return;
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = w / h;
  let drawW = w;
  let drawH = h;
  if (imgRatio > boxRatio) {
    drawH = h;
    drawW = drawH * imgRatio;
  } else {
    drawW = w;
    drawH = drawW / imgRatio;
  }
  ctx.drawImage(img, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
}

function drawHeadlineWithHighlight(
  ctx: CanvasRenderingContext2D,
  line: string,
  highlightWord: string,
  x: number,
  y: number,
  align: 'left' | 'center',
  fontSize: number,
  textColor: string,
  accentColor: string
) {
  const trimmed = line.trim();
  if (!trimmed) return;

  ctx.font = `800 ${fontSize}px "Bricolage Grotesque", sans-serif`;
  ctx.textBaseline = 'middle';

  const words = trimmed.split(/\s+/);
  const target = highlightWord.trim().toLowerCase();
  const spaceW = ctx.measureText(' ').width;
  const wordWidths = words.map((w) => ctx.measureText(w).width);
  const totalW = wordWidths.reduce((sum, w) => sum + w, 0) + spaceW * Math.max(0, words.length - 1);

  let cursorX = align === 'center' ? x - totalW / 2 : x;

  words.forEach((word, idx) => {
    const ww = wordWidths[idx];
    const cleanWord = word.replace(/[^a-z0-9]/gi, '').toLowerCase();
    const isHighlight = Boolean(target) && cleanWord === target;

    if (isHighlight) {
      ctx.save();
      drawRoundedRect(ctx, cursorX - 14, y - fontSize * 0.56, ww + 28, fontSize * 1.12, 14);
      ctx.fillStyle = accentColor;
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.textAlign = 'left';
    if (!isHighlight) {
      ctx.shadowColor = 'rgba(0,0,0,0.68)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 6;
      ctx.lineWidth = Math.max(6, fontSize * 0.085);
      ctx.strokeStyle = 'rgba(10,12,16,0.85)';
      ctx.lineJoin = 'round';
      ctx.strokeText(word, cursorX, y);
    }
    ctx.fillStyle = isHighlight ? '#FFFFFF' : textColor;
    ctx.fillText(word, cursorX, y);
    ctx.restore();

    cursorX += ww + spaceW;
  });
}

export function renderThumbnailCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  config: ThumbnailConfig,
  profile: ChannelProfile,
  bgImg: HTMLImageElement | null,
  avatarImg: HTMLImageElement | null
) {
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // 1. Background image with photographic filters
  ctx.fillStyle = '#111318';
  ctx.fillRect(0, 0, width, height);

  if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
    ctx.save();
    ctx.filter = `contrast(${config.contrast}%) saturate(${config.saturation}%) brightness(${config.brightness}%)`;
    drawCoverImage(ctx, bgImg, width, height);
    ctx.restore();
  }

  // 2. Layout-specific scrim & composition
  const vigAlpha = (config.vignette / 100) * 0.86;
  if (config.layout === 'editorial-left') {
    const grad = ctx.createLinearGradient(0, 0, width * 0.8, 0);
    grad.addColorStop(0, `rgba(9, 11, 16, ${Math.min(0.92, vigAlpha + 0.25)})`);
    grad.addColorStop(0.58, `rgba(9, 11, 16, ${vigAlpha * 0.55})`);
    grad.addColorStop(1, 'rgba(9, 11, 16, 0.08)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (config.layout === 'split-reveal') {
    ctx.save();
    ctx.fillStyle = `rgba(11, 13, 18, ${Math.min(0.96, vigAlpha + 0.3)})`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(width * 0.56, 0);
    ctx.lineTo(width * 0.46, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = config.accentColor;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(width * 0.56, 0);
    ctx.lineTo(width * 0.46, height);
    ctx.stroke();
    ctx.restore();
  } else if (config.layout === 'minimal-top') {
    const grad = ctx.createLinearGradient(0, 0, 0, height * 0.72);
    grad.addColorStop(0, `rgba(9, 11, 16, ${Math.min(0.9, vigAlpha + 0.22)})`);
    grad.addColorStop(1, 'rgba(9, 11, 16, 0.05)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else {
    // bold-center radial vignette
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      width * 0.14,
      width * 0.5,
      height * 0.5,
      width * 0.72
    );
    grad.addColorStop(0, `rgba(9, 11, 16, ${vigAlpha * 0.4})`);
    grad.addColorStop(1, `rgba(9, 11, 16, ${Math.min(0.92, vigAlpha + 0.25)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  // 3. Optional corner tag badge
  if (config.badgeText.trim()) {
    ctx.save();
    ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
    const tag = config.badgeText.trim().toUpperCase();
    const tw = ctx.measureText(tag).width;
    const bx = config.layout === 'bold-center' ? (width - (tw + 48)) / 2 : 70;
    const by = config.layout === 'minimal-top' ? 54 : 64;
    drawRoundedRect(ctx, bx, by, tw + 48, 56, 12);
    ctx.fillStyle = config.accentColor;
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, bx + (tw + 48) / 2, by + 29);
    ctx.restore();
  }

  // 4. Primary 2-line impact typography
  const isCentered = config.layout === 'bold-center';
  const textX = isCentered ? width / 2 : 70;
  const topY =
    config.layout === 'minimal-top'
      ? 185
      : config.layout === 'bold-center'
      ? height * 0.45
      : height * 0.44;
  const lineGap = 114;
  const fontSize = config.layout === 'split-reveal' ? 90 : 100;

  drawHeadlineWithHighlight(
    ctx,
    config.headlineTop,
    config.highlightWord,
    textX,
    topY,
    isCentered ? 'center' : 'left',
    fontSize,
    config.textColor,
    config.accentColor
  );

  drawHeadlineWithHighlight(
    ctx,
    config.headlineBottom,
    config.highlightWord,
    textX,
    topY + lineGap,
    isCentered ? 'center' : 'left',
    fontSize,
    config.textColor,
    config.accentColor
  );

  // 5. Optional focal directional arrow pointing toward subject on right
  if (config.showArrow) {
    ctx.save();
    ctx.strokeStyle = config.accentColor;
    ctx.fillStyle = config.accentColor;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 14;

    const ax = width * 0.56;
    const ay = height * 0.72;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(ax + 85, ay + 25, ax + 150, ay - 46);
    ctx.stroke();

    // Arrowhead
    ctx.beginPath();
    ctx.moveTo(ax + 150, ay - 46);
    ctx.lineTo(ax + 114, ay - 40);
    ctx.lineTo(ax + 142, ay - 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 6. Optional subtle channel brand mark (bottom-left, safe from YouTube bottom-right duration pill)
  if (config.showChannelMark) {
    const mx = 70;
    const my = height - 84;
    ctx.save();
    const r = 24;
    ctx.beginPath();
    ctx.arc(mx + r, my, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    if (avatarImg && avatarImg.complete && avatarImg.naturalWidth > 0) {
      ctx.drawImage(avatarImg, mx, my - r, r * 2, r * 2);
    } else {
      ctx.fillStyle = config.accentColor;
      ctx.fillRect(mx, my - r, r * 2, r * 2);
    }
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(mx + r, my, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 10;
    ctx.fillText(profile.handle || profile.name, mx + r * 2 + 16, my + 1);
    ctx.restore();
  }

  ctx.restore();
}
