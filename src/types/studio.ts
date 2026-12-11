export type StudioTab = 'video' | 'thumbnail' | 'link' | 'hooks' | 'analytics';

export interface ChannelProfile {
  name: string;
  handle: string;
  channelUrl: string;
  tagline: string;
  subscriberCount: number;
  subscriberGoal: number;
  accentColor: string;
  avatarUrl: string;
  niche: ChannelNiche;
}

export type ChannelNiche =
  | 'tech'
  | 'gaming'
  | 'education'
  | 'vlog'
  | 'fitness'
  | 'finance'
  | 'cooking';

export type AnimationTemplateId =
  | 'classic-bell'
  | 'shorts-spotlight'
  | 'milestone-counter'
  | 'end-screen'
  | 'lower-third';

export type VideoAspectRatio = '16:9' | '9:16';

export type VideoResolution = '720p' | '1080p' | '4k';

export type VideoFormat = 'mp4' | 'webm';

export type BackdropMode =
  | 'chroma-green'
  | 'chroma-blue'
  | 'studio-dark'
  | 'clean-light'
  | 'footage-preview';

export type OverlayPosition = 'bottom-center' | 'bottom-left' | 'center';

export interface SubscribeVideoConfig {
  template: AnimationTemplateId;
  aspectRatio: VideoAspectRatio;
  resolution: VideoResolution;
  format: VideoFormat;
  backdrop: BackdropMode;
  position: OverlayPosition;
  durationSec: number;
  ctaLabel: string;
  subscribedLabel: string;
  showBell: boolean;
  enableSound: boolean;
  cardTheme: 'light' | 'dark';
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  thumbnailLink?: string;
}

export type ThumbnailLayoutId =
  | 'editorial-left'
  | 'bold-center'
  | 'split-reveal'
  | 'minimal-top';

export interface ThumbnailConfig {
  backgroundUrl: string;
  headlineTop: string;
  headlineBottom: string;
  highlightWord: string;
  badgeText: string;
  layout: ThumbnailLayoutId;
  accentColor: string;
  textColor: string;
  showArrow: boolean;
  showChannelMark: boolean;
  vignette: number;
  contrast: number;
  saturation: number;
  brightness: number;
  videoTitle: string;
  videoDuration: string;
}

export interface SubscribeLinkConfig {
  channelInput: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  qrForeground: string;
  qrBackground: string;
  cardHeadline: string;
  cardSubline: string;
}

export interface HookScriptItem {
  id: string;
  category: 'opening-hook' | 'midroll-cta' | 'pinned-comment' | 'end-screen';
  title: string;
  timing: string;
  whyItWorks: string;
  script: string;
}

export interface UploadChecklistItem {
  id: string;
  label: string;
  detail: string;
  checked: boolean;
}
