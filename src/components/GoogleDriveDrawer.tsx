import React, { useCallback, useEffect, useState } from 'react';
import {
  ExternalLink,
  Film,
  Image as ImageIcon,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { DriveFileItem } from '../types/studio';
import {
  deleteDriveFile,
  fetchDriveImageAsDataUrl,
  listDriveFiles,
} from '../utils/googleDrive';
import { GoogleSignInButton } from './GoogleSignInButton';

interface GoogleDriveDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  isAuthenticated: boolean;
  userEmail: string | null;
  onSignIn: () => Promise<boolean>;
  onSignOut: () => Promise<void>;
  onUseAsThumbnail: (dataUrl: string, fileName: string) => void;
  onUseAsAvatar: (dataUrl: string, fileName: string) => void;
  initialScope?: 'studio' | 'all-media';
}

function formatFileSize(bytesStr?: string): string {
  if (!bytesStr) return '';
  const n = Number(bytesStr);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  if (n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${n} B`;
}

function formatDate(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export const GoogleDriveDrawer: React.FC<GoogleDriveDrawerProps> = ({
  isOpen,
  onClose,
  isAuthenticated,
  userEmail,
  onSignIn,
  onSignOut,
  onUseAsThumbnail,
  onUseAsAvatar,
  initialScope = 'studio',
}) => {
  const [scope, setScope] = useState<'studio' | 'all-media'>(initialScope);
  const [searchQuery, setSearchQuery] = useState('');
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyFileId, setBusyFileId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Explicit confirmation dialog state for destructive Delete operation
  const [pendingDelete, setPendingDelete] = useState<DriveFileItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setScope(initialScope);
    }
  }, [initialScope, isOpen]);

  const loadFiles = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const result = await listDriveFiles({ scope, searchQuery });
      setFiles(result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load Google Drive files.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, scope, searchQuery]);

  useEffect(() => {
    if (isOpen && isAuthenticated) {
      void loadFiles();
    }
  }, [isOpen, isAuthenticated, loadFiles]);

  if (!isOpen) return null;

  const handleImportImage = async (file: DriveFileItem, target: 'thumbnail' | 'avatar') => {
    setBusyFileId(file.id);
    setErrorMsg(null);
    try {
      const dataUrl = await fetchDriveImageAsDataUrl(file.id);
      if (target === 'thumbnail') {
        onUseAsThumbnail(dataUrl, file.name);
        setStatusMsg(`Loaded "${file.name}" into Thumbnail Lab.`);
      } else {
        onUseAsAvatar(dataUrl, file.name);
        setStatusMsg(`Updated channel avatar from "${file.name}".`);
      }
      window.setTimeout(() => setStatusMsg(null), 3500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not import image from Drive.');
    } finally {
      setBusyFileId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    setErrorMsg(null);
    try {
      await deleteDriveFile(pendingDelete.id);
      setFiles((prev) => prev.filter((f) => f.id !== pendingDelete.id));
      setStatusMsg(`Deleted "${pendingDelete.name}" from Google Drive.`);
      setPendingDelete(null);
      window.setTimeout(() => setStatusMsg(null), 3500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete file from Drive.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
      <div
        className="w-full max-w-xl bg-white h-full border-l border-[#E4E7EC] flex flex-col shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Google Drive Library"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E4E7EC] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-[#111318]">
              Google Drive Library
            </h2>
            <p className="text-xs text-[#525866] truncate">
              {isAuthenticated
                ? `Connected as ${userEmail || 'Google account'}`
                : 'Sign in to save exports and import media from Google Drive'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Google Drive drawer"
            className="w-9 h-9 rounded-lg border border-[#E4E7EC] hover:bg-[#F6F7F9] flex items-center justify-center text-[#525866] hover:text-[#111318] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isAuthenticated ? (
          <div className="flex-1 p-8 flex flex-col items-center justify-center text-center space-y-4">
            <h3 className="font-display text-lg font-bold text-[#111318]">
              Connect Google Drive
            </h3>
            <p className="text-sm text-[#525866] max-w-sm leading-relaxed">
              Save your exported MP4/WebM subscribe overlays, 1280 × 720 thumbnails, and QR cards directly into a dedicated <span className="font-semibold text-[#111318]">SubCraft Studio</span> folder, or import images from Drive.
            </p>
            <GoogleSignInButton
              onClick={() => {
                void onSignIn();
              }}
            />
          </div>
        ) : (
          <>
            {/* Scope & Search Toolbar */}
            <div className="px-6 py-4 border-b border-[#ECEEF2] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setScope('studio')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      scope === 'studio'
                        ? 'bg-white text-[#111318] shadow-xs'
                        : 'text-[#525866] hover:text-[#111318]'
                    }`}
                  >
                    SubCraft Studio Folder
                  </button>
                  <button
                    type="button"
                    onClick={() => setScope('all-media')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      scope === 'all-media'
                        ? 'bg-white text-[#111318] shadow-xs'
                        : 'text-[#525866] hover:text-[#111318]'
                    }`}
                  >
                    All Drive Images & Videos
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void loadFiles()}
                  disabled={loading}
                  aria-label="Refresh Drive files"
                  className="w-9 h-9 rounded-lg border border-[#E4E7EC] hover:bg-[#F6F7F9] flex items-center justify-center text-[#525866] hover:text-[#111318] cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[#98A2B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void loadFiles();
                  }}
                  placeholder="Search files by name..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
                />
              </div>
            </div>

            {statusMsg && (
              <div className="px-6 py-2.5 bg-[#ECFDF3] border-b border-[#ABEFC6] text-[#067647] text-xs font-medium">
                {statusMsg}
              </div>
            )}

            {errorMsg && (
              <div className="px-6 py-2.5 bg-[#FEF2F2] border-b border-[#FECACA] text-[#B91C1C] text-xs font-medium">
                {errorMsg}
              </div>
            )}

            {/* File List */}
            <div className="flex-1 overflow-y-auto divide-y divide-[#ECEEF2]">
              {loading ? (
                <div className="p-6 space-y-3">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-16 rounded-xl bg-[#F2F4F7] animate-pulse"
                    />
                  ))}
                </div>
              ) : files.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <p className="text-sm font-semibold text-[#111318]">
                    {scope === 'studio'
                      ? 'No saved exports in SubCraft Studio yet'
                      : 'No matching images or videos found'}
                  </p>
                  <p className="text-xs text-[#667085] max-w-xs mx-auto leading-relaxed">
                    {scope === 'studio'
                      ? 'Use "Save to Drive" in Subscribe Video, Thumbnail Lab, or Subscribe Link to store your files here.'
                      : 'Try clearing the search query or switch back to your SubCraft Studio folder.'}
                  </p>
                </div>
              ) : (
                files.map((file) => {
                  const isImage = file.mimeType.startsWith('image/');
                  const isVideo = file.mimeType.startsWith('video/');
                  const isBusy = busyFileId === file.id;

                  return (
                    <div
                      key={file.id}
                      className="px-6 py-4 flex items-start justify-between gap-4 hover:bg-[#FAFBFD] transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div className="w-10 h-10 rounded-lg bg-[#F2F4F7] border border-[#E4E7EC] flex items-center justify-center shrink-0 overflow-hidden text-[#525866]">
                          {file.thumbnailLink ? (
                            <img
                              src={file.thumbnailLink}
                              alt={file.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : isVideo ? (
                            <Film className="w-4 h-4" />
                          ) : (
                            <ImageIcon className="w-4 h-4" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[#111318] truncate">
                            {file.name}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#667085] mt-0.5 font-mono tabular-nums">
                            <span>{isVideo ? 'Video' : isImage ? 'Image' : 'File'}</span>
                            {formatFileSize(file.size) && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{formatFileSize(file.size)}</span>
                              </>
                            )}
                            {formatDate(file.modifiedTime) && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{formatDate(file.modifiedTime)}</span>
                              </>
                            )}
                          </div>

                          {isImage && (
                            <div className="flex flex-wrap items-center gap-2 mt-2.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleImportImage(file, 'thumbnail')}
                                className="px-2.5 py-1 text-xs font-semibold text-[#111318] bg-[#F2F4F7] hover:bg-[#E7EAF0] rounded-md transition-colors cursor-pointer disabled:opacity-50"
                              >
                                {isBusy ? 'Importing...' : 'Use as Thumbnail'}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleImportImage(file, 'avatar')}
                                className="px-2.5 py-1 text-xs font-semibold text-[#111318] bg-[#F2F4F7] hover:bg-[#E7EAF0] rounded-md transition-colors cursor-pointer disabled:opacity-50"
                              >
                                Use as Avatar
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {file.webViewLink && (
                          <a
                            href={file.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${file.name} in Google Drive`}
                            className="p-2 text-[#525866] hover:text-[#111318] rounded-lg hover:bg-[#F2F4F7] transition-colors"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setPendingDelete(file)}
                          aria-label={`Delete ${file.name} from Google Drive`}
                          className="p-2 text-[#525866] hover:text-[#DC2626] rounded-lg hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-3.5 border-t border-[#E4E7EC] flex items-center justify-between text-xs text-[#667085]">
              <span>Files are stored in your personal Google Drive.</span>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="font-semibold text-[#344054] hover:text-[#111318] cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </>
        )}
      </div>

      {/* Explicit Mandatory Confirmation Dialog before Destructive Google Drive Delete */}
      {pendingDelete && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/50 p-4">
          <div
            className="bg-white border border-[#E4E7EC] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="drive-delete-title"
          >
            <h3
              id="drive-delete-title"
              className="font-display text-base font-bold text-[#111318]"
            >
              Delete file from Google Drive?
            </h3>
            <p className="text-sm text-[#525866] leading-relaxed">
              Are you sure you want to permanently delete{' '}
              <span className="font-semibold text-[#111318] break-all">
                {pendingDelete.name}
              </span>{' '}
              from your Google Drive? This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setPendingDelete(null)}
                className="px-4 py-2 text-xs font-semibold text-[#344054] bg-white border border-[#D8DCE3] hover:bg-[#F6F7F9] rounded-lg cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-lg cursor-pointer disabled:opacity-60"
              >
                {isDeleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
