import avatarAsset from '../assets/images/channel_avatar_creator_1796827731494.jpg';
import studioBgAsset from '../assets/images/thumb_bg_studio_1796827733033.jpg';
import techBgAsset from '../assets/images/thumb_bg_tech_1796827732638.jpg';
import travelBgAsset from '../assets/images/thumb_bg_travel_1796827733673.jpg';
import {
  AnimationTemplateId,
  ChannelNiche,
  ChannelProfile,
  HookScriptItem,
  SubscribeVideoConfig,
  ThumbnailConfig,
  ThumbnailLayoutId,
  UploadChecklistItem,
} from '../types/studio';

export const STUDIO_ASSETS = {
  avatar: avatarAsset,
  studioBg: studioBgAsset,
  techBg: techBgAsset,
  travelBg: travelBgAsset,
} as const;

export const DEFAULT_CHANNEL_URL =
  'https://www.youtube.com/@yourchannel';

export const DEFAULT_CHANNEL_PROFILE: ChannelProfile = {
  name: 'Your Channel',
  handle: '@yourchannel',
  channelUrl: DEFAULT_CHANNEL_URL,
  tagline: 'New videos every week — subscribe & turn on notifications',
  subscriberCount: 1250,
  subscriberGoal: 5000,
  accentColor: '#E11D2E',
  avatarUrl: STUDIO_ASSETS.avatar,
  niche: 'tech',
};

export const VIDEO_RESOLUTION_SPECS = {
  '720p': {
    label: '720p HD',
    shortLabel: '720p',
    landscape: { width: 1280, height: 720 },
    portrait: { width: 720, height: 1280 },
    fps: 60,
    bitrate: 7_000_000,
  },
  '1080p': {
    label: '1080p Full HD',
    shortLabel: '1080p',
    landscape: { width: 1920, height: 1080 },
    portrait: { width: 1080, height: 1920 },
    fps: 60,
    bitrate: 14_000_000,
  },
  '4k': {
    label: '4K UHD',
    shortLabel: '4K',
    landscape: { width: 3840, height: 2160 },
    portrait: { width: 2160, height: 3840 },
    fps: 30,
    bitrate: 28_000_000,
  },
} as const;

export const DEFAULT_VIDEO_CONFIG: SubscribeVideoConfig = {
  template: 'classic-bell',
  aspectRatio: '16:9',
  resolution: '1080p',
  format: 'mp4',
  backdrop: 'footage-preview',
  position: 'bottom-center',
  durationSec: 6,
  ctaLabel: 'Subscribe',
  subscribedLabel: 'Subscribed',
  showBell: true,
  enableSound: true,
  cardTheme: 'light',
};

export const DEFAULT_THUMBNAIL_CONFIG: ThumbnailConfig = {
  backgroundUrl: STUDIO_ASSETS.studioBg,
  headlineTop: 'STOP DOING',
  headlineBottom: 'THIS ON YOUTUBE',
  highlightWord: 'STOP',
  badgeText: '2026 GUIDE',
  layout: 'editorial-left',
  accentColor: '#E11D2E',
  textColor: '#FFFFFF',
  showArrow: true,
  showChannelMark: true,
  vignette: 62,
  contrast: 108,
  saturation: 106,
  brightness: 98,
  videoTitle: '7 Framing & Audio Fixes That Doubled My Subscriber Conversion',
  videoDuration: '12:48',
};

export const ACCENT_SWATCHES = [
  { label: 'YouTube Crimson', hex: '#E11D2E' },
  { label: 'Electric Cobalt', hex: '#2563EB' },
  { label: 'Signal Amber', hex: '#D97706' },
  { label: 'Emerald Studio', hex: '#059669' },
  { label: 'Obsidian Ink', hex: '#111318' },
];

export const ANIMATION_TEMPLATES: {
  id: AnimationTemplateId;
  name: string;
  summary: string;
  bestFor: string;
}[] = [
  {
    id: 'classic-bell',
    name: 'Subscribe + Bell Click',
    summary: 'Cursor glides in, clicks Subscribe, and rings the notification bell.',
    bestFor: 'Mid-roll reminders in 16:9 videos',
  },
  {
    id: 'shorts-spotlight',
    name: 'Shorts Spotlight Card',
    summary: 'Compact vertical CTA bar with live progress line and pop-in button.',
    bestFor: 'YouTube Shorts & Reels overlays',
  },
  {
    id: 'milestone-counter',
    name: 'Subscriber Goal Counter',
    summary: 'Live odometer ticks up toward your next milestone with CTA prompt.',
    bestFor: 'Community pushes & milestone specials',
  },
  {
    id: 'end-screen',
    name: 'End-Screen Dual Layout',
    summary: 'Two watch-next video frames paired with a pulsing channel subscribe ring.',
    bestFor: 'Final 20 seconds of long-form videos',
  },
  {
    id: 'lower-third',
    name: 'Editorial Lower Third',
    summary: 'Crisp documentary bar sweeping from left with handle and CTA.',
    bestFor: 'Interviews, tutorials & talking-head videos',
  },
];

export const THUMBNAIL_BACKDROPS = [
  { id: 'studio', label: 'Creator Desk', url: STUDIO_ASSETS.studioBg },
  { id: 'tech', label: 'Camera & Audio', url: STUDIO_ASSETS.techBg },
  { id: 'travel', label: 'Alpine Horizon', url: STUDIO_ASSETS.travelBg },
];

export const THUMBNAIL_LAYOUTS: {
  id: ThumbnailLayoutId;
  label: string;
}[] = [
  { id: 'editorial-left', label: 'Left Anchor' },
  { id: 'bold-center', label: 'Center Impact' },
  { id: 'split-reveal', label: 'Split Contrast' },
  { id: 'minimal-top', label: 'Top Editorial' },
];

export const FEED_COMPETITORS = [
  {
    id: 'comp-1',
    title: 'I Tested 5 Budget Studio Microphones Under $100 (Blind Audio Test)',
    channel: 'Signal Foundry',
    views: '184K views',
    age: '3 days ago',
    duration: '14:22',
    image: STUDIO_ASSETS.techBg,
    initials: 'SF',
    avatarBg: '#1E293B',
  },
  {
    id: 'comp-2',
    title: '48 Hours Solo Filming Through the Swiss Passes — Zero Crew',
    channel: 'Northbound Film',
    views: '92K views',
    age: '6 days ago',
    duration: '18:05',
    image: STUDIO_ASSETS.travelBg,
    initials: 'NF',
    avatarBg: '#334155',
  },
  {
    id: 'comp-3',
    title: 'Why Small Channels Grow Faster With One Clear Video Series',
    channel: 'Creator Craft',
    views: '241K views',
    age: '1 week ago',
    duration: '10:34',
    image: STUDIO_ASSETS.studioBg,
    initials: 'CC',
    avatarBg: '#0F172A',
  },
];

export const NICHE_OPTIONS: { id: ChannelNiche; label: string }[] = [
  { id: 'tech', label: 'Tech & Gear' },
  { id: 'gaming', label: 'Gaming' },
  { id: 'education', label: 'Tutorials & Education' },
  { id: 'vlog', label: 'Vlog & Documentary' },
  { id: 'fitness', label: 'Fitness & Health' },
  { id: 'finance', label: 'Business & Finance' },
  { id: 'cooking', label: 'Food & Cooking' },
];

export function buildGrowthHooks(
  niche: ChannelNiche,
  topic: string,
  channelName: string,
  subscribeUrl?: string
): HookScriptItem[] {
  const cleanTopic = topic.trim() || 'your next big upload';
  const cleanChannel = channelName.trim() || 'this channel';
  const directSubLink =
    subscribeUrl?.trim() || `${DEFAULT_CHANNEL_URL}?sub_confirmation=1`;

  const nicheExamples: Record<ChannelNiche, { outcome: string; nextVideo: string; pain: string }> = {
    tech: {
      outcome: 'cleaner workflow and sharper quality without buying overpriced gear',
      nextVideo: 'our full budget-vs-pro breakdown',
      pain: 'wasting money on specs you never actually notice',
    },
    gaming: {
      outcome: 'consistent wins and higher-rank decision making',
      nextVideo: 'the live ranked challenge episode',
      pain: 'repeating the same early-game mistake every match',
    },
    education: {
      outcome: 'mastering the core concept in under ten minutes',
      nextVideo: 'part two with real practice problems',
      pain: 'memorizing steps without understanding why they work',
    },
    vlog: {
      outcome: 'seeing the unfiltered behind-the-scenes story unfold',
      nextVideo: 'the final chapter of this trip',
      pain: 'over-polished clips that skip what actually went wrong',
    },
    fitness: {
      outcome: 'visible progress without burning out after week two',
      nextVideo: 'the 4-week follow-along routine',
      pain: 'following routines that ignore recovery and form',
    },
    finance: {
      outcome: 'clearer numbers and repeatable weekly systems',
      nextVideo: 'the exact spreadsheet walkthrough',
      pain: 'vague advice with zero real figures attached',
    },
    cooking: {
      outcome: 'restaurant-level flavor in a single weeknight pan',
      nextVideo: 'three 15-minute variations using the same base',
      pain: 'recipes that skip the small timing detail that makes the dish work',
    },
  };

  const ctx = nicheExamples[niche];

  return [
    {
      id: 'hook-open-1',
      category: 'opening-hook',
      title: 'Instant Proof Opening',
      timing: '0:00 – 0:12',
      whyItWorks: 'Validates the thumbnail promise in the first sentence so new viewers stay past the critical 15-second drop-off.',
      script: `Most people approach ${cleanTopic} backwards—and end up ${ctx.pain}. In the next few minutes, I'm going to show you the exact shift that gives you ${ctx.outcome}, starting with the step almost everyone overlooks.`,
    },
    {
      id: 'hook-open-2',
      category: 'opening-hook',
      title: 'Before / After Contrast Hook',
      timing: '0:00 – 0:15',
      whyItWorks: 'Opens an immediate curiosity loop by showing the finished result before explaining the process.',
      script: `Take a quick look at these two results side by side. Same starting point, completely different outcome—all because of one adjustment to ${cleanTopic}. Let me break down exactly how to replicate it.`,
    },
    {
      id: 'hook-mid-1',
      category: 'midroll-cta',
      title: 'Value-First Mid-Roll Subscribe Cue',
      timing: '35% – 45% mark',
      whyItWorks: 'Asks right after delivering a genuine insight instead of begging at the start—when viewer trust peaks.',
      script: `If that breakdown just saved you time on ${cleanTopic}, hit Subscribe so ${cleanChannel} shows up when ${ctx.nextVideo} drops next week. Now let's move to the part that ties everything together.`,
    },
    {
      id: 'hook-mid-2',
      category: 'midroll-cta',
      title: 'Series Momentum Transition',
      timing: '60% mark',
      whyItWorks: 'Frames subscribing as unlocking an ongoing series rather than doing the creator a favor.',
      script: `We're testing three more angles on ${cleanTopic} over the next month. Subscribe and tap the bell if you want to compare the real numbers with us as each episode goes live.`,
    },
    {
      id: 'hook-pin-1',
      category: 'pinned-comment',
      title: 'Binary Choice Pinned Comment',
      timing: 'Post immediately on publish',
      whyItWorks: 'Short A-or-B questions are effortless to answer on mobile, lifting early comment velocity and session watch time.',
      script: `Quick vote for the next episode on ${cleanTopic}: should we cover (A) a beginner step-by-step walkthrough or (B) an advanced deep dive? Drop A or B below—and subscribe here if you're new: ${directSubLink}`,
    },
    {
      id: 'hook-end-1',
      category: 'end-screen',
      title: 'Zero-Goodbye End-Screen Bridge',
      timing: 'Final 15 seconds',
      whyItWorks: 'Avoids saying "thanks for watching" (which triggers viewers to close the tab) and directs them straight into the next video.',
      script: `Now that you've got ${cleanTopic} dialed in, the very next bottleneck you'll run into is ${ctx.nextVideo}. Click the video on screen right now and I'll walk you through it step by step.`,
    },
  ];
}

export const DEFAULT_UPLOAD_CHECKLIST: UploadChecklistItem[] = [
  {
    id: 'chk-1',
    label: 'Confirm 3-second visual hook matches thumbnail',
    detail: 'Verify the opening frame immediately fulfills your title and thumbnail promise without a long logo intro.',
    checked: false,
  },
  {
    id: 'chk-2',
    label: 'Place animated Subscribe + Bell overlay after first win',
    detail: 'Drop your exported .webm overlay around the 35–45% mark right after delivering a useful takeaway.',
    checked: false,
  },
  {
    id: 'chk-3',
    label: 'Add ?sub_confirmation=1 link to top two lines of description',
    detail: 'Place the direct subscribe confirmation link above the "Show more" fold so mobile viewers see it immediately.',
    checked: false,
  },
  {
    id: 'chk-4',
    label: 'Pin a one-tap question comment at publish time',
    detail: 'Spark replies within the first 60 minutes and include your smart subscribe link in the pinned thread.',
    checked: false,
  },
  {
    id: 'chk-5',
    label: 'Attach 20-second End Screen with Next Video + Subscribe ring',
    detail: 'Keep viewers bingeing a second video—multi-video sessions convert to subscribers at 3× higher rates.',
    checked: false,
  },
];
