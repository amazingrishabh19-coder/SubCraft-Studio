import { ChannelProfile, SubscribeVideoConfig } from '../types/studio';

// Smooth easing curves for broadcast-grade motion graphics
function clamp(v: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t: number): number {
  const x = clamp(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInCubic(t: number): number {
  const x = clamp(t);
  return x * x * x;
}

function easeOutBack(t: number): number {
  const x = clamp(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function easeInOutQuart(t: number): number {
  const x = clamp(t);
  return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
}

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
  x: number,
  y: number,
  w: number,
  h: number,
  zoom = 1
) {
  if (!img.complete || img.naturalWidth === 0) return;
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = w / h;
  let drawW = w * zoom;
  let drawH = h * zoom;
  if (imgRatio > boxRatio) {
    drawH = h * zoom;
    drawW = drawH * imgRatio;
  } else {
    drawW = w * zoom;
    drawH = drawW / imgRatio;
  }
  const dx = x + (w - drawW) / 2;
  const dy = y + (h - drawH) / 2;
  ctx.drawImage(img, dx, dy, drawW, drawH);
}

function drawCircularAvatar(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  cx: number,
  cy: number,
  radius: number,
  fallbackInitials: string,
  accentColor: string,
  ringColor?: string
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (img && img.complete && img.naturalWidth > 0) {
    drawCoverImage(ctx, img, cx - radius, cy - radius, radius * 2, radius * 2);
  } else {
    ctx.fillStyle = accentColor;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.round(radius * 0.85)}px "Bricolage Grotesque", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(fallbackInitials, cx, cy + 2);
  }
  ctx.restore();

  if (ringColor) {
    ctx.save();
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawBellIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string,
  filled: boolean,
  ringPhase: number // 0 to 1 during bell ring
) {
  ctx.save();
  ctx.translate(cx, cy);
  const swing =
    ringPhase > 0 && ringPhase < 1
      ? Math.sin(ringPhase * Math.PI * 6) * (1 - ringPhase) * 0.42
      : 0;
  ctx.rotate(swing);

  const s = size / 24;
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Bell body
  ctx.beginPath();
  ctx.moveTo(-6, -2);
  ctx.bezierCurveTo(-6, -7, -3.5, -9, 0, -9);
  ctx.bezierCurveTo(3.5, -9, 6, -7, 6, -2);
  ctx.lineTo(7.5, 4);
  ctx.lineTo(9.5, 6);
  ctx.lineTo(-9.5, 6);
  ctx.lineTo(-7.5, 4);
  ctx.closePath();

  if (filled) {
    ctx.fill();
  } else {
    ctx.stroke();
  }

  // Clapper
  ctx.beginPath();
  ctx.arc(0, 8.5, 2.1, 0, Math.PI, false);
  ctx.stroke();

  // Top pin
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(0, -9);
  ctx.stroke();

  // Ringing arcs when active
  if (ringPhase > 0.02 && ringPhase < 0.95) {
    const arcAlpha = Math.sin(ringPhase * Math.PI);
    ctx.globalAlpha = arcAlpha;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -2, 13, -0.65, 0.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -2, 13, Math.PI - 0.35, Math.PI + 0.65);
    ctx.stroke();
  }

  ctx.restore();
}

function drawCursor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  clickDepth = 0
) {
  ctx.save();
  ctx.translate(x, y);
  const s = scale * (1 - clickDepth * 0.14);
  ctx.scale(s, s);

  ctx.shadowColor = 'rgba(0,0,0,0.32)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;

  // Clean vector pointer arrow
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 30);
  ctx.lineTo(7.5, 23);
  ctx.lineTo(13, 34);
  ctx.lineTo(18, 31.5);
  ctx.lineTo(12.5, 20.5);
  ctx.lineTo(22.5, 20.5);
  ctx.closePath();

  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#111318';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawClickBurst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  progress: number,
  color: string
) {
  if (progress <= 0 || progress >= 1) return;
  const rays = 10;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = 3.5 * (1 - progress);
  ctx.globalAlpha = 1 - progress;

  for (let i = 0; i < rays; i++) {
    const angle = (i / rays) * Math.PI * 2 + 0.15;
    const inner = 16 + progress * 34;
    const outer = 28 + progress * 54;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
    ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
    ctx.stroke();
  }
  ctx.restore();
}

function formatSubscriberCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (n >= 10_000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return Math.round(n).toLocaleString('en-US');
}

export interface RenderSubscribeFrameOptions {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  progress: number; // 0 to 1 across full duration
  profile: ChannelProfile;
  config: SubscribeVideoConfig;
  avatarImg: HTMLImageElement | null;
  footageImg: HTMLImageElement | null;
  altThumbImg: HTMLImageElement | null;
}

export function renderSubscribeFrame({
  ctx,
  width: physicalW,
  height: physicalH,
  progress,
  profile,
  config,
  avatarImg,
  footageImg,
  altThumbImg,
}: RenderSubscribeFrameOptions) {
  ctx.save();
  ctx.clearRect(0, 0, physicalW, physicalH);

  // Use crisp logical canvas coordinates (1280x720 or 720x1280) scaled natively to 720p, 1080p, or 4K
  const isVerticalCanvas = physicalH > physicalW;
  const width = isVerticalCanvas ? 720 : 1280;
  const height = isVerticalCanvas ? 1280 : 720;
  ctx.scale(physicalW / width, physicalH / height);

  // 1. Draw backdrop
  if (config.backdrop === 'chroma-green') {
    ctx.fillStyle = '#00B140';
    ctx.fillRect(0, 0, width, height);
  } else if (config.backdrop === 'chroma-blue') {
    ctx.fillStyle = '#0047BB';
    ctx.fillRect(0, 0, width, height);
  } else if (config.backdrop === 'clean-light') {
    ctx.fillStyle = '#F2F4F7';
    ctx.fillRect(0, 0, width, height);
  } else if (config.backdrop === 'studio-dark') {
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      width * 0.08,
      width * 0.5,
      height * 0.5,
      width * 0.78
    );
    grad.addColorStop(0, '#1B1F27');
    grad.addColorStop(1, '#0C0E13');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else {
    // Footage preview with slow subtle Ken Burns motion
    ctx.fillStyle = '#111318';
    ctx.fillRect(0, 0, width, height);
    if (footageImg && footageImg.complete && footageImg.naturalWidth > 0) {
      drawCoverImage(ctx, footageImg, 0, 0, width, height, 1 + progress * 0.045);
    }
    const scrim = ctx.createLinearGradient(0, 0, 0, height);
    scrim.addColorStop(0, 'rgba(10, 12, 16, 0.25)');
    scrim.addColorStop(0.55, 'rgba(10, 12, 16, 0.18)');
    scrim.addColorStop(1, 'rgba(10, 12, 16, 0.62)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);
  }

  const initials = (profile.name || 'YT')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? '')
    .join('');

  const isVertical = height > width;
  const isDarkCard = config.cardTheme === 'dark';

  // Common enter / exit envelope
  const enterT = easeOutBack(clamp(progress / 0.16));
  const exitT = progress > 0.86 ? easeInCubic(clamp((progress - 0.86) / 0.14)) : 0;
  const visibility = clamp(1 - exitT);

  // Dispatch template renderer
  if (config.template === 'classic-bell') {
    renderClassicBellTemplate({
      ctx,
      width,
      height,
      progress,
      enterT,
      exitT,
      visibility,
      isVertical,
      isDarkCard,
      profile,
      config,
      avatarImg,
      initials,
    });
  } else if (config.template === 'shorts-spotlight') {
    renderShortsSpotlightTemplate({
      ctx,
      width,
      height,
      progress,
      enterT,
      exitT,
      visibility,
      isVertical,
      isDarkCard,
      profile,
      config,
      avatarImg,
      initials,
    });
  } else if (config.template === 'milestone-counter') {
    renderMilestoneCounterTemplate({
      ctx,
      width,
      height,
      progress,
      enterT,
      exitT,
      visibility,
      isVertical,
      isDarkCard,
      profile,
      config,
      avatarImg,
      initials,
    });
  } else if (config.template === 'end-screen') {
    renderEndScreenTemplate({
      ctx,
      width,
      height,
      progress,
      enterT,
      exitT,
      visibility,
      isVertical,
      profile,
      config,
      avatarImg,
      footageImg,
      altThumbImg,
      initials,
    });
  } else {
    renderLowerThirdTemplate({
      ctx,
      width,
      height,
      progress,
      enterT,
      exitT,
      visibility,
      isVertical,
      isDarkCard,
      profile,
      config,
      avatarImg,
      initials,
    });
  }

  ctx.restore();
}

interface TemplateArgs {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  progress: number;
  enterT: number;
  exitT: number;
  visibility: number;
  isVertical: boolean;
  isDarkCard: boolean;
  profile: ChannelProfile;
  config: SubscribeVideoConfig;
  avatarImg: HTMLImageElement | null;
  initials: string;
}

function getAnchorY(height: number, cardH: number, position: SubscribeVideoConfig['position'], isVertical: boolean) {
  if (position === 'center') return (height - cardH) / 2;
  const margin = isVertical ? 140 : 68;
  return height - cardH - margin;
}

function getAnchorX(width: number, cardW: number, position: SubscribeVideoConfig['position']) {
  if (position === 'bottom-left') return Math.max(44, width * 0.055);
  return (width - cardW) / 2;
}

function renderClassicBellTemplate(a: TemplateArgs) {
  const { ctx, width, height, progress, enterT, exitT, visibility, isVertical, isDarkCard, profile, config, avatarImg, initials } = a;

  const cardW = isVertical ? Math.min(width - 64, 620) : 760;
  const cardH = isVertical ? 136 : 124;
  const baseX = getAnchorX(width, cardW, config.position);
  const baseY = getAnchorY(height, cardH, config.position, isVertical);

  const offsetY = (1 - enterT) * 90 + exitT * 90;
  const x = baseX;
  const y = baseY + offsetY;

  // Timeline keyframes
  const isSubscribed = progress >= 0.38;
  const subClickBurst = clamp((progress - 0.38) / 0.16);
  const bellClicked = config.showBell && progress >= 0.62;
  const bellRingPhase = bellClicked ? clamp((progress - 0.62) / 0.2) : 0;

  // Button press dip
  const subPress =
    progress >= 0.35 && progress <= 0.42
      ? Math.sin(((progress - 0.35) / 0.07) * Math.PI)
      : 0;
  const bellPress =
    config.showBell && progress >= 0.59 && progress <= 0.66
      ? Math.sin(((progress - 0.59) / 0.07) * Math.PI)
      : 0;

  ctx.save();
  ctx.globalAlpha = clamp(progress / 0.08) * visibility;

  // Card body
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.24)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 14;
  drawRoundedRect(ctx, x, y, cardW, cardH, 24);
  ctx.fillStyle = isDarkCard ? '#14171F' : '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // Crisp hairline border
  drawRoundedRect(ctx, x, y, cardW, cardH, 24);
  ctx.strokeStyle = isDarkCard ? 'rgba(255,255,255,0.12)' : 'rgba(17,19,24,0.08)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Avatar
  const avatarR = isVertical ? 36 : 38;
  const avatarCx = x + 28 + avatarR;
  const avatarCy = y + cardH / 2;
  drawCircularAvatar(
    ctx,
    avatarImg,
    avatarCx,
    avatarCy,
    avatarR,
    initials,
    profile.accentColor,
    isSubscribed ? profile.accentColor : undefined
  );

  // Channel text
  const textX = avatarCx + avatarR + 20;
  const subBtnW = isVertical ? 168 : 186;
  const bellW = config.showBell ? 54 : 0;
  const rightAreaW = subBtnW + bellW + (config.showBell ? 14 : 0) + 28;
  const maxTextW = Math.max(120, cardW - (textX - x) - rightAreaW - 14);

  ctx.save();
  ctx.beginPath();
  ctx.rect(textX, y, maxTextW, cardH);
  ctx.clip();

  ctx.fillStyle = isDarkCard ? '#FFFFFF' : '#111318';
  ctx.font = `700 ${isVertical ? 25 : 27}px "Bricolage Grotesque", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(profile.name || 'Your Channel', textX, y + cardH * 0.39);

  ctx.fillStyle = isDarkCard ? '#9CA3AF' : '#525866';
  ctx.font = `500 ${isVertical ? 17 : 18}px "Plus Jakarta Sans", sans-serif`;
  const subText = `${profile.handle || '@channel'}  ·  ${formatSubscriberCount(
    profile.subscriberCount + (isSubscribed ? 1 : 0)
  )} subscribers`;
  ctx.fillText(subText, textX, y + cardH * 0.67);
  ctx.restore();

  // Subscribe button
  const btnH = 54;
  const btnY = y + (cardH - btnH) / 2;
  const bellX = x + cardW - 26 - bellW;
  const btnX = config.showBell ? bellX - 14 - subBtnW : x + cardW - 26 - subBtnW;

  ctx.save();
  const btnCx = btnX + subBtnW / 2;
  const btnCy = btnY + btnH / 2;
  ctx.translate(btnCx, btnCy);
  const btnScale = 1 - subPress * 0.08;
  ctx.scale(btnScale, btnScale);
  drawRoundedRect(ctx, -subBtnW / 2, -btnH / 2, subBtnW, btnH, 999);

  if (isSubscribed) {
    ctx.fillStyle = isDarkCard ? '#262B36' : '#ECEEF2';
  } else {
    ctx.fillStyle = profile.accentColor || '#E11D2E';
  }
  ctx.fill();

  ctx.fillStyle = isSubscribed ? (isDarkCard ? '#F3F4F6' : '#111318') : '#FFFFFF';
  ctx.font = '700 19px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = isSubscribed
    ? `✓  ${config.subscribedLabel || 'Subscribed'}`
    : config.ctaLabel || 'Subscribe';
  ctx.fillText(label, 0, 1);
  ctx.restore();

  // Click burst around subscribe button
  drawClickBurst(ctx, btnCx, btnCy, subClickBurst, profile.accentColor || '#E11D2E');

  // Bell button
  if (config.showBell) {
    const bellCx = bellX + bellW / 2;
    const bellCy = btnY + btnH / 2;
    ctx.save();
    ctx.translate(bellCx, bellCy);
    const bScale = 1 - bellPress * 0.1;
    ctx.scale(bScale, bScale);
    ctx.beginPath();
    ctx.arc(0, 0, 27, 0, Math.PI * 2);
    ctx.fillStyle = bellClicked
      ? isDarkCard
        ? '#2F3644'
        : '#111318'
      : isDarkCard
      ? '#232833'
      : '#F1F3F6';
    ctx.fill();
    ctx.restore();

    drawBellIcon(
      ctx,
      bellCx,
      bellCy,
      24,
      bellClicked ? '#FBBF24' : isDarkCard ? '#D1D5DB' : '#374151',
      bellClicked,
      bellRingPhase
    );
  }

  // Animated cursor glides in -> Subscribe -> Bell -> exits
  if (progress > 0.14 && progress < 0.85) {
    let cursorX = btnCx + 150;
    let cursorY = btnCy + 110;
    let cursorAlpha = 1;
    let clickD = 0;

    if (progress < 0.34) {
      const t = easeInOutQuart((progress - 0.14) / 0.2);
      cursorX = btnCx + 140 * (1 - t);
      cursorY = btnCy + 115 * (1 - t);
      cursorAlpha = clamp((progress - 0.14) / 0.06);
    } else if (progress < 0.46) {
      cursorX = btnCx + 8;
      cursorY = btnCy + 6;
      clickD = subPress;
    } else if (config.showBell && progress < 0.6) {
      const bellCx = bellX + bellW / 2;
      const t = easeInOutQuart((progress - 0.46) / 0.14);
      cursorX = btnCx + 8 + (bellCx - btnCx - 4) * t;
      cursorY = btnCy + 6;
    } else if (config.showBell && progress < 0.72) {
      cursorX = bellX + bellW / 2 + 4;
      cursorY = btnCy + 6;
      clickD = bellPress;
    } else {
      const startX = config.showBell ? bellX + bellW / 2 + 4 : btnCx + 8;
      const t = easeInCubic((progress - 0.72) / 0.13);
      cursorX = startX + t * 90;
      cursorY = btnCy + 6 + t * 110;
      cursorAlpha = 1 - t;
    }

    ctx.save();
    ctx.globalAlpha *= cursorAlpha;
    drawCursor(ctx, cursorX, cursorY, 1.05, clickD);
    ctx.restore();
  }

  ctx.restore();
}

function renderShortsSpotlightTemplate(a: TemplateArgs) {
  const { ctx, width, height, progress, enterT, exitT, visibility, isVertical, isDarkCard, profile, config, avatarImg, initials } = a;

  const cardW = isVertical ? Math.min(width - 64, 580) : 560;
  const cardH = 224;
  const x = getAnchorX(width, cardW, config.position);
  const baseY = getAnchorY(height, cardH, config.position, isVertical);
  const y = baseY + (1 - enterT) * 110 + exitT * 110;

  const isSubscribed = progress >= 0.44;
  const burstT = clamp((progress - 0.44) / 0.18);
  const pulse = !isSubscribed ? 1 + Math.sin(progress * Math.PI * 10) * 0.025 : 1;

  ctx.save();
  ctx.globalAlpha = clamp(progress / 0.08) * visibility;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 16;
  drawRoundedRect(ctx, x, y, cardW, cardH, 28);
  ctx.fillStyle = isDarkCard ? '#12151C' : '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // Top accent progress ribbon
  ctx.save();
  drawRoundedRect(ctx, x, y, cardW, cardH, 28);
  ctx.clip();
  ctx.fillStyle = profile.accentColor || '#E11D2E';
  ctx.fillRect(x, y, cardW * clamp(progress / 0.85), 6);
  ctx.restore();

  // Avatar & identity row
  const avatarR = 36;
  const avatarCx = x + 32 + avatarR;
  const avatarCy = y + 66;
  drawCircularAvatar(ctx, avatarImg, avatarCx, avatarCy, avatarR, initials, profile.accentColor, profile.accentColor);

  const infoX = avatarCx + avatarR + 18;
  ctx.fillStyle = isDarkCard ? '#FFFFFF' : '#111318';
  ctx.font = '700 28px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(profile.name || 'Your Channel', infoX, y + 52);

  ctx.fillStyle = isDarkCard ? '#9CA3AF' : '#525866';
  ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(profile.tagline || profile.handle, infoX, y + 84);

  // Full-width interactive subscribe bar
  const btnX = x + 28;
  const btnY = y + 132;
  const btnW = cardW - 56;
  const btnH = 62;
  const btnCx = btnX + btnW / 2;
  const btnCy = btnY + btnH / 2;

  ctx.save();
  ctx.translate(btnCx, btnCy);
  ctx.scale(pulse, pulse);
  drawRoundedRect(ctx, -btnW / 2, -btnH / 2, btnW, btnH, 16);
  ctx.fillStyle = isSubscribed
    ? isDarkCard
      ? '#252B36'
      : '#ECEEF2'
    : profile.accentColor || '#E11D2E';
  ctx.fill();

  ctx.fillStyle = isSubscribed ? (isDarkCard ? '#F9FAFB' : '#111318') : '#FFFFFF';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    isSubscribed
      ? `✓  ${config.subscribedLabel || 'Subscribed'}  ·  Notifications On`
      : `${config.ctaLabel || 'Subscribe'}  ·  Join ${formatSubscriberCount(profile.subscriberCount)}`,
    0,
    1
  );
  ctx.restore();

  drawClickBurst(ctx, btnCx, btnCy, burstT, profile.accentColor || '#E11D2E');
  ctx.restore();
}

function renderMilestoneCounterTemplate(a: TemplateArgs) {
  const { ctx, width, height, progress, enterT, exitT, visibility, isVertical, isDarkCard, profile, config, avatarImg, initials } = a;

  const cardW = isVertical ? Math.min(width - 56, 620) : 740;
  const cardH = isVertical ? 238 : 190;
  const x = getAnchorX(width, cardW, config.position);
  const baseY = getAnchorY(height, cardH, config.position, isVertical);
  const y = baseY + (1 - enterT) * 90 + exitT * 90;

  const startCount = Math.max(0, profile.subscriberCount - 12);
  const targetCount = Math.max(profile.subscriberCount, profile.subscriberGoal);
  const tickProgress = easeOutCubic(clamp((progress - 0.18) / 0.48));
  const displayCount = Math.round(startCount + (profile.subscriberCount - startCount + 1) * tickProgress);
  const ratio = clamp(displayCount / Math.max(1, targetCount));

  ctx.save();
  ctx.globalAlpha = clamp(progress / 0.08) * visibility;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.26)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 14;
  drawRoundedRect(ctx, x, y, cardW, cardH, 24);
  ctx.fillStyle = isDarkCard ? '#13161E' : '#FFFFFF';
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, x, y, cardW, cardH, 24);
  ctx.strokeStyle = isDarkCard ? 'rgba(255,255,255,0.12)' : 'rgba(17,19,24,0.08)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const avatarR = 34;
  const avatarCx = x + 32 + avatarR;
  const avatarCy = y + 58;
  drawCircularAvatar(ctx, avatarImg, avatarCx, avatarCy, avatarR, initials, profile.accentColor, profile.accentColor);

  // Header line
  ctx.fillStyle = isDarkCard ? '#9CA3AF' : '#525866';
  ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`ROAD TO ${targetCount.toLocaleString('en-US')} SUBSCRIBERS`, avatarCx + avatarR + 18, y + 42);

  // Live numeric counter in tabular monospace
  ctx.fillStyle = isDarkCard ? '#FFFFFF' : '#111318';
  ctx.font = '700 40px "JetBrains Mono", monospace';
  ctx.fillText(displayCount.toLocaleString('en-US'), avatarCx + avatarR + 18, y + 80);

  // Right subscribe button
  const btnW = 172;
  const btnH = 50;
  const btnX = x + cardW - 28 - btnW;
  const btnY = y + 34;
  const hitGoal = progress >= 0.62;

  drawRoundedRect(ctx, btnX, btnY, btnW, btnH, 999);
  ctx.fillStyle = hitGoal ? (isDarkCard ? '#262C38' : '#ECEEF2') : profile.accentColor || '#E11D2E';
  ctx.fill();

  ctx.fillStyle = hitGoal ? (isDarkCard ? '#FFFFFF' : '#111318') : '#FFFFFF';
  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(hitGoal ? `✓ ${config.subscribedLabel}` : config.ctaLabel, btnX + btnW / 2, btnY + btnH / 2 + 1);

  if (hitGoal) {
    drawClickBurst(ctx, btnX + btnW / 2, btnY + btnH / 2, clamp((progress - 0.62) / 0.18), profile.accentColor);
  }

  // Progress bar
  const barX = x + 32;
  const barY = y + cardH - 54;
  const barW = cardW - 64;
  const barH = 14;

  drawRoundedRect(ctx, barX, barY, barW, barH, 999);
  ctx.fillStyle = isDarkCard ? '#252B36' : '#E5E8EE';
  ctx.fill();

  drawRoundedRect(ctx, barX, barY, Math.max(barH, barW * ratio), barH, 999);
  ctx.fillStyle = profile.accentColor || '#E11D2E';
  ctx.fill();

  // Footer caption
  ctx.fillStyle = isDarkCard ? '#9CA3AF' : '#525866';
  ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${profile.name}  ·  ${profile.handle}`, barX, barY + 30);

  ctx.textAlign = 'right';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText(`${Math.round(ratio * 100)}% of goal`, barX + barW, barY + 30);

  ctx.restore();
}

function renderEndScreenTemplate(
  a: Omit<TemplateArgs, 'isDarkCard'> & {
    footageImg: HTMLImageElement | null;
    altThumbImg: HTMLImageElement | null;
  }
) {
  const { ctx, width, height, progress, enterT, visibility, isVertical, profile, config, avatarImg, footageImg, altThumbImg, initials } = a;

  ctx.save();
  ctx.globalAlpha = clamp(progress / 0.1) * visibility;

  // Subtle top title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${isVertical ? 34 : 38}px "Bricolage Grotesque", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Keep Watching', width / 2, isVertical ? 140 : 108);

  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Subscribe to ${profile.name} so you never miss the next episode`, width / 2, isVertical ? 186 : 150);

  // Pulsing subscribe avatar ring
  const avatarR = isVertical ? 76 : 74;
  const centerCx = width / 2;
  const centerCy = isVertical ? 360 : height * 0.54;

  const pulsePhase = (progress * 3) % 1;
  ctx.save();
  ctx.strokeStyle = profile.accentColor || '#E11D2E';
  ctx.lineWidth = 4;
  ctx.globalAlpha *= 1 - pulsePhase;
  ctx.beginPath();
  ctx.arc(centerCx, centerCy, avatarR + 10 + pulsePhase * 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  drawCircularAvatar(ctx, avatarImg, centerCx, centerCy, avatarR * enterT, initials, profile.accentColor, '#FFFFFF');

  // CTA Pill under avatar
  const pillW = 190;
  const pillH = 44;
  drawRoundedRect(ctx, centerCx - pillW / 2, centerCy + avatarR + 18, pillW, pillH, 999);
  ctx.fillStyle = profile.accentColor || '#E11D2E';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(config.ctaLabel || 'Subscribe', centerCx, centerCy + avatarR + 41);

  // Two video placeholder frames (standard YouTube end screen slots)
  const frameW = isVertical ? width - 120 : 380;
  const frameH = Math.round((frameW * 9) / 16);

  const slots = isVertical
    ? [
        { x: (width - frameW) / 2, y: 540, label: 'WATCH NEXT', img: altThumbImg },
        { x: (width - frameW) / 2, y: 540 + frameH + 40, label: 'POPULAR UPLOAD', img: footageImg },
      ]
    : [
        { x: 74, y: centerCy - frameH / 2, label: 'WATCH NEXT', img: altThumbImg },
        { x: width - 74 - frameW, y: centerCy - frameH / 2, label: 'FEATURED PLAYLIST', img: footageImg },
      ];

  slots.forEach((slot, i) => {
    const slide = (1 - easeOutCubic(clamp((progress - i * 0.08) / 0.22))) * 45;
    const sx = slot.x;
    const sy = slot.y + slide;

    ctx.save();
    drawRoundedRect(ctx, sx, sy, frameW, frameH, 18);
    ctx.clip();
    ctx.fillStyle = 'rgba(20, 23, 30, 0.72)';
    ctx.fillRect(sx, sy, frameW, frameH);
    if (slot.img && slot.img.complete && slot.img.naturalWidth > 0) {
      ctx.globalAlpha *= 0.45;
      drawCoverImage(ctx, slot.img, sx, sy, frameW, frameH);
      ctx.globalAlpha = clamp(progress / 0.1) * visibility;
    }
    ctx.restore();

    drawRoundedRect(ctx, sx, sy, frameW, frameH, 18);
    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(slot.label, sx + frameW / 2, sy + frameH / 2);
  });

  ctx.restore();
}

function renderLowerThirdTemplate(a: TemplateArgs) {
  const { ctx, width, height, progress, exitT, visibility, isVertical, isDarkCard, profile, config, avatarImg, initials } = a;

  const sweep = easeOutCubic(clamp(progress / 0.18));
  const barW = isVertical ? width - 72 : 640;
  const barH = 104;
  const x = isVertical ? 36 : 64;
  const y = getAnchorY(height, barH, config.position, isVertical);

  const isSubscribed = progress >= 0.46;

  ctx.save();
  ctx.globalAlpha = visibility;

  // Clip sweep mask from left
  ctx.beginPath();
  ctx.rect(x - 10, y - 20, (barW + 20) * sweep * (1 - exitT), barH + 40);
  ctx.clip();

  // Accent lead block
  drawRoundedRect(ctx, x, y, 10, barH, 5);
  ctx.fillStyle = profile.accentColor || '#E11D2E';
  ctx.fill();

  // Main sleek strip
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.22)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  drawRoundedRect(ctx, x + 18, y, barW - 18, barH, 14);
  ctx.fillStyle = isDarkCard ? 'rgba(17, 19, 24, 0.94)' : 'rgba(255, 255, 255, 0.96)';
  ctx.fill();
  ctx.restore();

  // Avatar
  const avatarR = 30;
  const avatarCx = x + 44 + avatarR;
  const avatarCy = y + barH / 2;
  drawCircularAvatar(ctx, avatarImg, avatarCx, avatarCy, avatarR, initials, profile.accentColor);

  // Text
  const textX = avatarCx + avatarR + 18;
  ctx.fillStyle = isDarkCard ? '#FFFFFF' : '#111318';
  ctx.font = '700 24px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(profile.name || 'Your Channel', textX, y + 38);

  ctx.fillStyle = isDarkCard ? '#A1A8B3' : '#525866';
  ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${profile.handle}  ·  ${profile.tagline}`, textX, y + 68);

  // Compact CTA tag on right
  const btnW = 148;
  const btnH = 44;
  const btnX = x + barW - 22 - btnW;
  const btnY = y + (barH - btnH) / 2;
  drawRoundedRect(ctx, btnX, btnY, btnW, btnH, 10);
  ctx.fillStyle = isSubscribed
    ? isDarkCard
      ? '#262C38'
      : '#ECEEF2'
    : profile.accentColor || '#E11D2E';
  ctx.fill();

  ctx.fillStyle = isSubscribed ? (isDarkCard ? '#FFFFFF' : '#111318') : '#FFFFFF';
  ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(isSubscribed ? `✓ ${config.subscribedLabel}` : config.ctaLabel, btnX + btnW / 2, btnY + btnH / 2 + 1);

  ctx.restore();
}
