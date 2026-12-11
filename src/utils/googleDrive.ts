import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { DriveFileItem } from '../types/studio';

export const SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.activity',
  'https://www.googleapis.com/auth/drive.activity.readonly',
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/drive.apps.readonly',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.install',
  'https://www.googleapis.com/auth/drive.meet.readonly',
  'https://www.googleapis.com/auth/drive.metadata',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/drive.photos.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.scripts',
] as const;

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));

// In-memory access token cache ONLY (never persisted in localStorage or sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;
let cachedFolderId: string | null = null;

export const initDriveAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        cachedFolderId = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      cachedFolderId = null;
      onAuthFailure?.();
    }
  });
};

export const signInWithGoogleDrive = async (): Promise<{
  user: User;
  accessToken: string;
} | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain a Google Drive access token. Please try signing in again.');
    }
    cachedAccessToken = credential.accessToken;
    cachedFolderId = null;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getDriveAccessToken = (): string | null => cachedAccessToken;

export const signOutGoogleDrive = async (): Promise<void> => {
  await auth.signOut();
  cachedAccessToken = null;
  cachedFolderId = null;
};

async function driveFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const token = getDriveAccessToken();
  if (!token) {
    throw new Error('Please sign in with Google to access Google Drive.');
  }
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    cachedAccessToken = null;
    cachedFolderId = null;
    throw new Error('Your Google Drive session expired. Please sign in again.');
  }
  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`Google Drive request failed (${res.status}): ${errBody || res.statusText}`);
  }
  return res;
}

/**
 * Finds or creates a dedicated "SubCraft Studio" folder in Google Drive.
 */
export async function ensureSubCraftFolder(): Promise<string> {
  if (cachedFolderId) return cachedFolderId;

  const q = encodeURIComponent(
    "name = 'SubCraft Studio' and mimeType = 'application/vnd.google-apps.folder' and trashed = false"
  );
  const searchRes = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=1`
  );
  const searchData = (await searchRes.json()) as { files?: { id: string; name: string }[] };
  if (searchData.files && searchData.files.length > 0) {
    cachedFolderId = searchData.files[0].id;
    return cachedFolderId;
  }

  const createRes = await driveFetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'SubCraft Studio',
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  const created = (await createRes.json()) as { id: string };
  cachedFolderId = created.id;
  return created.id;
}

/**
 * Uploads any studio export Blob (MP4, WebM, PNG, CSV) into the user's SubCraft Studio Drive folder.
 */
export async function uploadBlobToDrive(
  blob: Blob,
  filename: string,
  mimeType: string
): Promise<DriveFileItem> {
  const folderId = await ensureSubCraftFolder();

  const metadata = {
    name: filename,
    mimeType,
    parents: [folderId],
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', blob, filename);

  const res = await driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,thumbnailLink',
    {
      method: 'POST',
      body: form,
    }
  );
  return (await res.json()) as DriveFileItem;
}

/**
 * Lists files from either the SubCraft Studio folder or all images/videos in the user's Drive.
 */
export async function listDriveFiles(options: {
  scope: 'studio' | 'all-media';
  searchQuery?: string;
}): Promise<DriveFileItem[]> {
  const clauses: string[] = ['trashed = false'];

  if (options.scope === 'studio') {
    const folderId = await ensureSubCraftFolder();
    clauses.push(`'${folderId}' in parents`);
  } else {
    clauses.push("(mimeType contains 'image/' or mimeType contains 'video/')");
  }

  if (options.searchQuery?.trim()) {
    const safe = options.searchQuery.trim().replace(/'/g, "\\'");
    clauses.push(`name contains '${safe}'`);
  }

  const q = encodeURIComponent(clauses.join(' and '));
  const fields = encodeURIComponent(
    'files(id,name,mimeType,size,modifiedTime,webViewLink,thumbnailLink)'
  );

  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}&orderBy=modifiedTime desc&pageSize=30`
  );
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return data.files ?? [];
}

/**
 * Downloads an image file from Google Drive and returns a local Data URL
 * so it can be painted cleanly onto the avatar or 1280x720 thumbnail canvas.
 */
export async function fetchDriveImageAsDataUrl(fileId: string): Promise<string> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`
  );
  const blob = await res.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not decode Google Drive image.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read Google Drive image data.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Permanently deletes a file from Google Drive.
 * Call ONLY after presenting an explicit user confirmation dialog.
 */
export async function deleteDriveFile(fileId: string): Promise<void> {
  await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    { method: 'DELETE' }
  );
}
