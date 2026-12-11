import { useCallback, useEffect, useRef, useState } from 'react';
import { FolderOpen } from 'lucide-react';
import type { User } from 'firebase/auth';
import { AnalyticsProjectionStudio } from './components/AnalyticsProjectionStudio';
import { GoogleDriveDrawer } from './components/GoogleDriveDrawer';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { GrowthHooksStudio } from './components/GrowthHooksStudio';
import { SubscribeLinkKit } from './components/SubscribeLinkKit';
import { SubscribeVideoStudio } from './components/SubscribeVideoStudio';
import { ThumbnailLab } from './components/ThumbnailLab';
import {
  DEFAULT_CHANNEL_PROFILE,
  DEFAULT_THUMBNAIL_CONFIG,
  DEFAULT_VIDEO_CONFIG,
} from './data/presets';
import {
  ChannelProfile,
  DriveFileItem,
  StudioTab,
  SubscribeVideoConfig,
  ThumbnailConfig,
} from './types/studio';
import {
  getDriveAccessToken,
  initDriveAuth,
  signInWithGoogleDrive,
  signOutGoogleDrive,
  uploadBlobToDrive,
} from './utils/googleDrive';

const PROFILE_STORAGE_KEY = 'subcraft_channel_profile_v4';

const NAV_TABS: { id: StudioTab; label: string; ctaLabel: string }[] = [
  { id: 'video', label: 'Subscribe Video', ctaLabel: 'Export Video' },
  { id: 'thumbnail', label: 'Thumbnail Lab', ctaLabel: 'Download PNG' },
  { id: 'link', label: 'Subscribe Link', ctaLabel: 'Download QR Card' },
  { id: 'hooks', label: 'Growth Hooks', ctaLabel: 'Copy Script Pack' },
  { id: 'analytics', label: 'Analytics', ctaLabel: 'Export CSV' },
];

const TAB_INTRO: Record<StudioTab, { heading: string; description: string }> = {
  video: {
    heading: 'Animated Subscribe Video Overlays',
    description:
      'Customize your channel card, preview at 60 fps with sound effects, and export 720p, 1080p, or 4K MP4 and WebM videos directly or straight to Google Drive.',
  },
  thumbnail: {
    heading: 'High-Contrast Thumbnail & Feed Lab',
    description:
      'Design 1280 × 720 thumbnails, import backgrounds from Google Drive, and test how your title stands out against competing videos.',
  },
  link: {
    heading: 'One-Click Subscribe Link & QR Kit',
    description:
      'Turn every bio link, email footer, and livestream screen into a direct YouTube subscription confirmation prompt.',
  },
  hooks: {
    heading: 'Retention Hooks & Subscribe CTAs',
    description:
      'Build natural opening hooks, value-timed mid-roll subscribe prompts, and pinned comments that turn casual viewers into subscribers.',
  },
  analytics: {
    heading: 'YouTube Studio Subscriber Projection',
    description:
      'Model estimated subscriber acceleration and milestone timelines when pairing SubCraft overlays, thumbnails, end screens, and smart subscribe links.',
  },
};

export default function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('video');

  const [profile, setProfile] = useState<ChannelProfile>(() => {
    try {
      const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (raw) {
        return { ...DEFAULT_CHANNEL_PROFILE, ...(JSON.parse(raw) as Partial<ChannelProfile>) };
      }
    } catch {
      // Fall back to defaults
    }
    return DEFAULT_CHANNEL_PROFILE;
  });

  const [videoConfig, setVideoConfig] = useState<SubscribeVideoConfig>(DEFAULT_VIDEO_CONFIG);
  const [thumbConfig, setThumbConfig] = useState<ThumbnailConfig>(DEFAULT_THUMBNAIL_CONFIG);

  // Google Drive Auth state (access token is kept strictly in memory inside googleDrive.ts)
  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [needsDriveAuth, setNeedsDriveAuth] = useState(true);
  const [isSigningInDrive, setIsSigningInDrive] = useState(false);
  const [driveAuthError, setDriveAuthError] = useState<string | null>(null);
  const [driveDrawerOpen, setDriveDrawerOpen] = useState(false);
  const [driveInitialScope, setDriveInitialScope] = useState<'studio' | 'all-media'>('studio');

  const primaryActionRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const unsubscribe = initDriveAuth(
      (user) => {
        setDriveUser(user);
        setNeedsDriveAuth(false);
      },
      () => {
        setDriveUser(null);
        setNeedsDriveAuth(true);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage quota errors
    }
  }, [profile]);

  const handleDriveSignIn = useCallback(async (): Promise<boolean> => {
    setIsSigningInDrive(true);
    setDriveAuthError(null);
    try {
      const result = await signInWithGoogleDrive();
      if (result) {
        setDriveUser(result.user);
        setNeedsDriveAuth(false);
        return true;
      }
      return false;
    } catch (err) {
      setDriveAuthError(
        err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.'
      );
      return false;
    } finally {
      setIsSigningInDrive(false);
    }
  }, []);

  const handleDriveSignOut = useCallback(async () => {
    await signOutGoogleDrive();
    setDriveUser(null);
    setNeedsDriveAuth(true);
  }, []);

  const handleSaveToDrive = useCallback(
    async (blob: Blob, filename: string, mimeType: string): Promise<DriveFileItem | null> => {
      if (!getDriveAccessToken()) {
        const signedIn = await handleDriveSignIn();
        if (!signedIn) return null;
      }
      try {
        return await uploadBlobToDrive(blob, filename, mimeType);
      } catch (err) {
        if (!getDriveAccessToken()) {
          setNeedsDriveAuth(true);
        }
        throw err;
      }
    },
    [handleDriveSignIn]
  );

  const openDriveDrawer = useCallback((scope: 'studio' | 'all-media') => {
    setDriveInitialScope(scope);
    setDriveDrawerOpen(true);
  }, []);

  const handleUpdateProfile = useCallback((patch: Partial<ChannelProfile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      if (
        typeof patch.handle === 'string' &&
        patch.channelUrl === undefined &&
        /^https:\/\/www\.youtube\.com\/@[\w.-]*$/i.test(prev.channelUrl.trim())
      ) {
        const cleanHandle = patch.handle.trim().replace(/^@+/, '').replace(/\s+/g, '');
        if (cleanHandle) {
          next.channelUrl = `https://www.youtube.com/@${cleanHandle}`;
        }
      }
      return next;
    });
  }, []);

  const handleResetProfile = useCallback(() => {
    setProfile(DEFAULT_CHANNEL_PROFILE);
  }, []);

  const handleUpdateVideoConfig = useCallback((patch: Partial<SubscribeVideoConfig>) => {
    setVideoConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdateThumbConfig = useCallback((patch: Partial<ThumbnailConfig>) => {
    setThumbConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const registerPrimaryAction = useCallback((fn: (() => void) | null) => {
    primaryActionRef.current = fn;
  }, []);

  const activeMeta = NAV_TABS.find((t) => t.id === activeTab) ?? NAV_TABS[0];
  const intro = TAB_INTRO[activeTab];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-[#111318]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-[#E4E7EC]">
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('video')}
            className="font-display text-lg font-extrabold tracking-tight text-[#111318] whitespace-nowrap shrink-0 cursor-pointer"
          >
            SubCraft Studio
          </button>

          {/* Zone 2: 5 clean single-line navigation links */}
          <nav
            aria-label="Studio tools"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative py-5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-[#111318] font-semibold'
                      : 'text-[#525866] hover:text-[#111318]'
                  }`}
                >
                  {tab.label}
                  {isActive && (
                    <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#E11D2E]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => primaryActionRef.current?.()}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#E11D2E] hover:bg-[#C81828] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {activeMeta.ctaLabel}
            </button>
          </div>
        </div>
      </header>

      {/* Compact mobile tool switcher */}
      <div className="md:hidden bg-white border-b border-[#E4E7EC] px-4 py-2.5 overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-max">
          {NAV_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#111318] text-white'
                  : 'text-[#525866] hover:bg-[#F2F4F7]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Studio Workspace */}
      <main className="flex-1 max-w-[1380px] w-full mx-auto px-5 sm:px-8 py-7 sm:py-9 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111318] [text-wrap:balance]">
              {intro.heading}
            </h1>
            <p className="text-sm sm:text-[15px] text-[#525866] mt-1.5 leading-relaxed">
              {intro.description}
            </p>
          </div>

          {/* Google Drive Connection & Active Channel Summary */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {needsDriveAuth ? (
              <GoogleSignInButton
                onClick={() => {
                  void handleDriveSignIn();
                }}
                disabled={isSigningInDrive}
                label={isSigningInDrive ? 'Connecting Google Drive...' : 'Sign in with Google'}
              />
            ) : (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => openDriveDrawer('studio')}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#111318] bg-white border border-[#D8DCE3] hover:bg-[#F6F7F9] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-[#4285F4]" />
                  Google Drive Library
                </button>
                <span className="text-xs text-[#667085] hidden sm:inline">
                  {driveUser?.email}
                </span>
              </div>
            )}
          </div>
        </div>

        {driveAuthError && (
          <div className="px-4 py-2.5 bg-[#FEF2F2] border border-[#FECACA] rounded-xl text-xs font-medium text-[#B91C1C]">
            {driveAuthError}
          </div>
        )}

        {activeTab === 'video' && (
          <SubscribeVideoStudio
            profile={profile}
            onUpdateProfile={handleUpdateProfile}
            onResetProfile={handleResetProfile}
            config={videoConfig}
            onUpdateConfig={handleUpdateVideoConfig}
            onRegisterPrimaryAction={registerPrimaryAction}
            onSaveToDrive={handleSaveToDrive}
            onOpenDrivePicker={() => openDriveDrawer('all-media')}
          />
        )}

        {activeTab === 'thumbnail' && (
          <ThumbnailLab
            profile={profile}
            config={thumbConfig}
            onUpdateConfig={handleUpdateThumbConfig}
            onRegisterPrimaryAction={registerPrimaryAction}
            onSaveToDrive={handleSaveToDrive}
            onOpenDrivePicker={() => openDriveDrawer('all-media')}
          />
        )}

        {activeTab === 'link' && (
          <SubscribeLinkKit
            profile={profile}
            onUpdateProfile={handleUpdateProfile}
            onRegisterPrimaryAction={registerPrimaryAction}
            onSaveToDrive={handleSaveToDrive}
          />
        )}

        {activeTab === 'hooks' && (
          <GrowthHooksStudio
            profile={profile}
            onUpdateProfile={handleUpdateProfile}
            onRegisterPrimaryAction={registerPrimaryAction}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsProjectionStudio
            profile={profile}
            onUpdateProfile={handleUpdateProfile}
            onRegisterPrimaryAction={registerPrimaryAction}
          />
        )}
      </main>

      <footer className="border-t border-[#E4E7EC] bg-white mt-10">
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#667085]">
          <span>
            SubCraft Studio · {profile.name} ({profile.handle}) ·{' '}
            <span className="font-mono tabular-nums">
              {profile.subscriberCount.toLocaleString('en-US')} subs
            </span>
          </span>
          <span>
            Export locally in MP4, WebM, PNG, or CSV — or save directly to your Google Drive.
          </span>
        </div>
      </footer>

      <GoogleDriveDrawer
        isOpen={driveDrawerOpen}
        onClose={() => setDriveDrawerOpen(false)}
        isAuthenticated={!needsDriveAuth}
        userEmail={driveUser?.email ?? null}
        onSignIn={handleDriveSignIn}
        onSignOut={handleDriveSignOut}
        initialScope={driveInitialScope}
        onUseAsThumbnail={(dataUrl) => {
          handleUpdateThumbConfig({ backgroundUrl: dataUrl });
          setActiveTab('thumbnail');
          setDriveDrawerOpen(false);
        }}
        onUseAsAvatar={(dataUrl) => {
          handleUpdateProfile({ avatarUrl: dataUrl });
          setDriveDrawerOpen(false);
        }}
      />
    </div>
  );
}
