import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithPopup,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export class DriveAuthExpiredError extends Error {
  constructor(message = 'Google Drive session expired. Please sign in with Google again.') {
    super(message);
    this.name = 'DriveAuthExpiredError';
  }
}

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
const STRATA_FOLDER_NAME = 'STRATA Expedition Saves';

// Strictly in-memory OAuth access token cache (NEVER persisted to localStorage/sessionStorage)
let cachedAccessToken: string | null = null;
let isSigningIn = false;
const tokenListeners = new Set<(token: string | null) => void>();

function notifyTokenListeners(): void {
  for (const listener of tokenListeners) {
    try {
      listener(cachedAccessToken);
    } catch {
      // Ignore listener errors
    }
  }
}

// Clear in-memory token automatically whenever Firebase Auth signs out
onAuthStateChanged(auth, (user: User | null) => {
  if (!user && !isSigningIn) {
    if (cachedAccessToken !== null) {
      cachedAccessToken = null;
      notifyTokenListeners();
    }
  }
});

export function setCachedDriveAccessToken(token: string | null): void {
  cachedAccessToken = token;
  notifyTokenListeners();
}

export function clearCachedDriveAccessToken(): void {
  cachedAccessToken = null;
  notifyTokenListeners();
}

export function getCachedDriveAccessToken(): string | null {
  return cachedAccessToken;
}

export function subscribeDriveAccessToken(listener: (token: string | null) => void): () => void {
  tokenListeners.add(listener);
  listener(cachedAccessToken);
  return () => {
    tokenListeners.delete(listener);
  };
}

export async function signInForGoogleDrive(): Promise<{ user: User; accessToken: string }> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain a Google Drive access token from sign-in.');
    }
    cachedAccessToken = credential.accessToken;
    notifyTokenListeners();
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

async function driveFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const token = cachedAccessToken;
  if (!token) {
    throw new DriveAuthExpiredError('Sign in with Google to access Google Drive.');
  }
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(url, { ...init, headers });
  if (response.status === 401) {
    clearCachedDriveAccessToken();
    throw new DriveAuthExpiredError();
  }
  if (!response.ok) {
    let detail = `Google Drive API error (${response.status})`;
    try {
      const errJson = (await response.json()) as { error?: { message?: string } };
      if (errJson?.error?.message) {
        detail = errJson.error.message;
      }
    } catch {
      // ignore non-json error body
    }
    throw new Error(detail);
  }
  return response;
}

function escapeDriveQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export async function listDriveFiles(options: {
  searchQuery?: string;
  strataOnly?: boolean;
  pageSize?: number;
} = {}): Promise<DriveFileItem[]> {
  const clauses: string[] = ['trashed = false'];
  if (options.strataOnly) {
    clauses.push("(name contains 'strata_' or name contains 'STRATA')");
    clauses.push("mimeType != 'application/vnd.google-apps.folder'");
  }
  const trimmedSearch = options.searchQuery?.trim();
  if (trimmedSearch) {
    clauses.push(`name contains '${escapeDriveQueryValue(trimmedSearch)}'`);
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink)',
    orderBy: 'modifiedTime desc',
    pageSize: String(options.pageSize ?? 25),
  });

  const res = await driveFetch(`${DRIVE_API_BASE}/files?${params.toString()}`);
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return Array.isArray(data.files) ? data.files : [];
}

export async function findDriveFileByExactName(name: string): Promise<DriveFileItem | null> {
  const params = new URLSearchParams({
    q: `trashed = false and name = '${escapeDriveQueryValue(name)}' and mimeType != 'application/vnd.google-apps.folder'`,
    fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink)',
    orderBy: 'modifiedTime desc',
    pageSize: '1',
  });
  const res = await driveFetch(`${DRIVE_API_BASE}/files?${params.toString()}`);
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return data.files && data.files.length > 0 ? data.files[0] : null;
}

async function ensureStrataFolderId(): Promise<string> {
  const params = new URLSearchParams({
    q: `trashed = false and mimeType = 'application/vnd.google-apps.folder' and name = '${escapeDriveQueryValue(STRATA_FOLDER_NAME)}'`,
    fields: 'files(id,name)',
    pageSize: '1',
  });
  const listRes = await driveFetch(`${DRIVE_API_BASE}/files?${params.toString()}`);
  const listData = (await listRes.json()) as { files?: Array<{ id: string }> };
  if (listData.files && listData.files.length > 0) {
    return listData.files[0].id;
  }

  const createRes = await driveFetch(`${DRIVE_API_BASE}/files?fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: STRATA_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

export async function uploadJsonToDrive(options: {
  fileName: string;
  jsonContent: string;
  existingFileId?: string;
}): Promise<DriveFileItem> {
  const boundary = `strata_drive_boundary_${Date.now()}`;
  const metadata: Record<string, unknown> = {
    name: options.fileName,
    mimeType: 'application/json',
  };

  if (!options.existingFileId) {
    const folderId = await ensureStrataFolderId();
    metadata.parents = [folderId];
  }

  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${options.jsonContent}\r\n` +
    `--${boundary}--`;

  const url = options.existingFileId
    ? `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(options.existingFileId)}?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink`
    : `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink`;

  const res = await driveFetch(url, {
    method: options.existingFileId ? 'PATCH' : 'POST',
    headers: {
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  return (await res.json()) as DriveFileItem;
}

export async function downloadDriveFileText(fileId: string): Promise<string> {
  const res = await driveFetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`
  );
  return res.text();
}

export async function deleteDriveFile(fileId: string): Promise<void> {
  await driveFetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
  });
}
