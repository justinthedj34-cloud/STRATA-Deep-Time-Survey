import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CloudUpload,
  Download,
  FileJson,
  FileText,
  Folder,
  HardDrive,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  DriveAuthExpiredError,
  DriveFileItem,
  deleteDriveFile,
  downloadDriveFileText,
  findDriveFileByExactName,
  getCachedDriveAccessToken,
  listDriveFiles,
  signInForGoogleDrive,
  subscribeDriveAccessToken,
  uploadJsonToDrive,
} from '../engine/GoogleDriveService';
import { getActiveRegion } from '../engine/PermianCutlerBiome';

interface GoogleDrivePanelProps {
  cloudUserEmail?: string | null;
  cloudUserName?: string | null;
  onBuildBackupJson?: () => { fileName: string; json: string } | null;
  onImportSaveJson: (rawJson: string) => { ok: boolean; message: string };
  onSignedInUser?: () => void;
}

type PendingDriveConfirmation =
  | {
      kind: 'overwrite';
      fileId: string;
      fileName: string;
      jsonContent: string;
    }
  | {
      kind: 'delete';
      file: DriveFileItem;
    }
  | {
      kind: 'restore';
      file: DriveFileItem;
    };

function formatBytes(sizeStr?: string): string {
  const bytes = Number(sizeStr);
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatModified(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const OfficialGoogleSignInButton: React.FC<{
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}> = ({ onClick, disabled = false, label = 'Sign in with Google' }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="inline-flex items-center justify-center gap-3 px-4 py-2.5 rounded-lg bg-[#ffffff] hover:bg-[#f8f9fa] active:bg-[#eef1f5] border border-[#dadce0] text-[#1f1f1f] text-sm font-medium shadow-sm transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
  >
    <svg
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      className="w-4 h-4 shrink-0 block"
      aria-hidden="true"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
      <path fill="none" d="M0 0h48v48H0z" />
    </svg>
    <span>{label}</span>
  </button>
);

export const GoogleDrivePanel: React.FC<GoogleDrivePanelProps> = ({
  cloudUserEmail,
  cloudUserName,
  onBuildBackupJson,
  onImportSaveJson,
  onSignedInUser,
}) => {
  const [accessToken, setAccessToken] = useState<string | null>(() => getCachedDriveAccessToken());
  const [isConnecting, setIsConnecting] = useState(false);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [filterMode, setFilterMode] = useState<'strata' | 'all'>('strata');
  const [searchQuery, setSearchQuery] = useState('');
  const [backupFileName, setBackupFileName] = useState(
    () => `strata_save_${getActiveRegion()}.json`
  );
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingDriveConfirmation | null>(null);

  useEffect(() => {
    const unsub = subscribeDriveAccessToken((token) => {
      setAccessToken(token);
      if (!token) {
        setFiles([]);
      }
    });
    return unsub;
  }, []);

  const showToast = (ok: boolean, text: string) => {
    setStatusMessage({ ok, text });
  };

  const fetchFiles = useCallback(
    async (overrideMode?: 'strata' | 'all', overrideQuery?: string) => {
      if (!getCachedDriveAccessToken()) return;
      setIsLoadingFiles(true);
      setAuthNotice(null);
      try {
        const list = await listDriveFiles({
          strataOnly: (overrideMode ?? filterMode) === 'strata',
          searchQuery: overrideQuery ?? '',
          pageSize: 30,
        });
        setFiles(list);
      } catch (err) {
        if (err instanceof DriveAuthExpiredError) {
          setAuthNotice(err.message);
          setFiles([]);
        } else {
          showToast(false, err instanceof Error ? err.message : 'Failed to load Google Drive files.');
        }
      } finally {
        setIsLoadingFiles(false);
      }
    },
    [filterMode]
  );

  useEffect(() => {
    if (accessToken) {
      void fetchFiles(filterMode, searchQuery);
    }
    // Intentionally omit searchQuery so typing in the search input does not fire Drive API calls per keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, filterMode, fetchFiles]);

  const handleConnectGoogleDrive = async () => {
    setIsConnecting(true);
    setAuthNotice(null);
    setStatusMessage(null);
    try {
      await signInForGoogleDrive();
      onSignedInUser?.();
      await fetchFiles();
      showToast(true, 'Connected to Google Drive.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in could not complete.';
      if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
        setAuthNotice('Sign-in was cancelled before completing. Please allow pop-ups and try again.');
      } else {
        setAuthNotice(msg);
      }
    } finally {
      setIsConnecting(false);
    }
  };

  const handleStartBackupUpload = async () => {
    if (!onBuildBackupJson) return;
    const built = onBuildBackupJson();
    if (!built) {
      showToast(false, 'No expedition state available to back up yet.');
      return;
    }

    const cleanName = backupFileName.trim().endsWith('.json')
      ? backupFileName.trim()
      : `${backupFileName.trim() || 'strata_expedition_backup'}.json`;

    setIsMutating(true);
    setStatusMessage(null);
    try {
      const existing = await findDriveFileByExactName(cleanName);
      if (existing) {
        setPendingConfirm({
          kind: 'overwrite',
          fileId: existing.id,
          fileName: existing.name,
          jsonContent: built.json,
        });
        return;
      }

      const uploaded = await uploadJsonToDrive({
        fileName: cleanName,
        jsonContent: built.json,
      });
      showToast(true, `Saved "${uploaded.name}" to Google Drive (STRATA Expedition Saves).`);
      await fetchFiles();
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        setAuthNotice(err.message);
      } else {
        showToast(false, err instanceof Error ? err.message : 'Google Drive backup failed.');
      }
    } finally {
      setIsMutating(false);
    }
  };

  const handleConfirmPendingAction = async () => {
    if (!pendingConfirm) return;
    const action = pendingConfirm;
    setPendingConfirm(null);
    setIsMutating(true);
    setStatusMessage(null);

    try {
      if (action.kind === 'overwrite') {
        const updated = await uploadJsonToDrive({
          fileName: action.fileName,
          jsonContent: action.jsonContent,
          existingFileId: action.fileId,
        });
        showToast(true, `Updated "${updated.name}" in Google Drive.`);
        await fetchFiles();
      } else if (action.kind === 'delete') {
        await deleteDriveFile(action.file.id);
        setFiles((prev) => prev.filter((f) => f.id !== action.file.id));
        showToast(true, `Deleted "${action.file.name}" from Google Drive.`);
      } else if (action.kind === 'restore') {
        const text = await downloadDriveFileText(action.file.id);
        const res = onImportSaveJson(text);
        showToast(res.ok, res.message);
      }
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        setAuthNotice(err.message);
      } else {
        showToast(false, err instanceof Error ? err.message : 'Google Drive action failed.');
      }
    } finally {
      setIsMutating(false);
    }
  };

  const needsAuth = !accessToken;

  if (needsAuth) {
    return (
      <div className="bg-[#16191d] border border-sky-500/35 rounded-xl p-6 flex flex-col items-center text-center gap-4">
        <div className="p-3.5 rounded-2xl bg-sky-500/15 border border-sky-400/40 text-sky-300">
          <HardDrive className="w-7 h-7" />
        </div>
        <div className="max-w-md flex flex-col gap-1.5">
          <h3 className="text-base font-bold font-['Chakra_Petch'] text-white uppercase tracking-wide">
            Connect Google Drive
          </h3>
          <p className="text-xs text-stone-300 leading-relaxed">
            Sign in with Google to back up your STRATA expedition saves directly to your Google Drive,
            restore saved expeditions on any device, and browse or manage your Drive files.
          </p>
        </div>

        {authNotice && (
          <div className="w-full max-w-md px-3.5 py-2.5 rounded-lg bg-amber-950/60 border border-amber-400/45 text-amber-200 text-xs flex items-center gap-2 text-left">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-300" />
            <span>{authNotice}</span>
          </div>
        )}

        <OfficialGoogleSignInButton
          onClick={handleConnectGoogleDrive}
          disabled={isConnecting}
          label={isConnecting ? 'Connecting to Google Drive...' : 'Sign in with Google'}
        />

        <p className="text-[11px] text-stone-400 max-w-md">
          Your Drive access token is held only in memory for this session and is cleared automatically
          when you sign out.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Connected Header & Backup Controls */}
      <div className="bg-[#131a20] border border-sky-500/35 rounded-xl p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-lg bg-sky-500/15 border border-sky-400/40 text-sky-300 shrink-0">
              <HardDrive className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold uppercase tracking-wider text-sky-300 font-['Chakra_Petch'] flex items-center gap-2">
                <span>Google Drive Connected</span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[9px] font-mono text-emerald-200">
                  LIVE
                </span>
              </div>
              <div className="text-[11px] text-stone-300 truncate">
                {cloudUserName || cloudUserEmail
                  ? `${cloudUserName ?? 'Explorer'}${cloudUserEmail ? ` (${cloudUserEmail})` : ''}`
                  : 'Authenticated with Google Drive'}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={isLoadingFiles || isMutating}
            onClick={() => void fetchFiles(filterMode, searchQuery)}
            className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-mono flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingFiles ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Save Backup Upload Row */}
        {onBuildBackupJson && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-white/10">
            <input
              type="text"
              value={backupFileName}
              onChange={(e) => setBackupFileName(e.target.value)}
              placeholder="strata_expedition_backup.json"
              aria-label="Google Drive backup file name"
              className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#0d1116] border border-white/15 text-xs font-mono text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-sky-400"
            />
            <button
              type="button"
              disabled={isMutating}
              onClick={() => void handleStartBackupUpload()}
              className="px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-black text-xs font-bold font-['Chakra_Petch'] uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>{isMutating ? 'Working...' : 'Back Up Save to Drive'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Inline Status / Feedback */}
      {statusMessage && (
        <div
          className={`px-3.5 py-2 rounded-lg border text-xs font-mono flex items-center gap-2 ${
            statusMessage.ok
              ? 'bg-emerald-950/60 border-emerald-500/45 text-emerald-200'
              : 'bg-rose-950/60 border-rose-500/45 text-rose-200'
          }`}
        >
          {statusMessage.ok ? (
            <Check className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Explicit Confirmation Dialog for Mutating / Destructive Drive Actions */}
      {pendingConfirm && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="p-4 rounded-xl bg-[#221614] border-2 border-amber-400/75 shadow-xl flex flex-col gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold uppercase tracking-wider font-['Chakra_Petch'] text-amber-200">
                {pendingConfirm.kind === 'delete'
                  ? 'Confirm Permanent Google Drive Deletion'
                  : pendingConfirm.kind === 'overwrite'
                    ? 'Confirm Overwrite Existing Drive File'
                    : 'Confirm Restore Expedition Save'}
              </div>
              <p className="text-xs text-stone-200 mt-1 leading-relaxed">
                {pendingConfirm.kind === 'delete'
                  ? `Are you sure you want to permanently delete "${pendingConfirm.file.name}" from your Google Drive? This action cannot be undone.`
                  : pendingConfirm.kind === 'overwrite'
                    ? `A file named "${pendingConfirm.fileName}" already exists in Google Drive. Do you want to overwrite its contents with your current expedition save?`
                    : `Load "${pendingConfirm.file.name}" from Google Drive and replace your current active session?`}
              </p>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setPendingConfirm(null)}
              className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isMutating}
              onClick={() => void handleConfirmPendingAction()}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold font-['Chakra_Petch'] uppercase tracking-wider cursor-pointer disabled:opacity-50 ${
                pendingConfirm.kind === 'delete'
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-amber-400 hover:bg-amber-300 text-black'
              }`}
            >
              {pendingConfirm.kind === 'delete'
                ? 'Delete File'
                : pendingConfirm.kind === 'overwrite'
                  ? 'Overwrite File'
                  : 'Restore Save'}
            </button>
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 bg-[#191612] border border-white/10 rounded-lg p-1 text-xs font-mono">
          <button
            type="button"
            onClick={() => setFilterMode('strata')}
            className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${
              filterMode === 'strata'
                ? 'bg-sky-500 text-black font-bold'
                : 'text-stone-300 hover:bg-white/10'
            }`}
          >
            STRATA Saves
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${
              filterMode === 'all'
                ? 'bg-sky-500 text-black font-bold'
                : 'text-stone-300 hover:bg-white/10'
            }`}
          >
            All Drive Files
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void fetchFiles(filterMode, searchQuery);
          }}
          className="flex items-center gap-1.5 flex-1 min-w-[200px] max-w-sm"
        >
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Google Drive files..."
              className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#191612] border border-white/15 text-xs text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-sky-400"
            />
          </div>
          <button
            type="submit"
            disabled={isLoadingFiles}
            className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-mono cursor-pointer disabled:opacity-50"
          >
            Find
          </button>
        </form>
      </div>

      {/* Live File List (Loading Skeletons / Real Empty State / Live Items) */}
      <div className="flex flex-col gap-2">
        {isLoadingFiles ? (
          [0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl bg-[#181614] border border-white/8 animate-pulse flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-stone-800 shrink-0" />
                <div className="flex flex-col gap-1.5 flex-1">
                  <div className="h-3.5 w-48 bg-stone-800 rounded" />
                  <div className="h-2.5 w-32 bg-stone-800/70 rounded" />
                </div>
              </div>
              <div className="h-7 w-20 bg-stone-800 rounded-lg" />
            </div>
          ))
        ) : files.length === 0 ? (
          <div className="p-6 rounded-xl bg-[#171512] border border-white/10 text-center flex flex-col items-center gap-2">
            <HardDrive className="w-6 h-6 text-stone-500" />
            <div className="text-xs font-semibold text-stone-300">
              {filterMode === 'strata'
                ? 'No STRATA save backups found in your Google Drive yet.'
                : 'No matching files found in your Google Drive.'}
            </div>
            <p className="text-[11px] text-stone-400 max-w-sm">
              {filterMode === 'strata'
                ? 'Click "Back Up Save to Drive" above to save your current expedition to Google Drive.'
                : 'Try adjusting your search query or switching filters.'}
            </p>
          </div>
        ) : (
          files.map((file) => {
            const isFolder = file.mimeType === 'application/vnd.google-apps.folder';
            const isJson =
              file.mimeType === 'application/json' || file.name.toLowerCase().endsWith('.json');

            return (
              <div
                key={file.id}
                className="p-3 rounded-xl bg-[#181512] border border-white/10 hover:border-sky-400/35 transition-colors flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="p-2 rounded-lg bg-black/40 border border-white/10 text-sky-300 shrink-0">
                    {isFolder ? (
                      <Folder className="w-4 h-4 text-amber-300" />
                    ) : isJson ? (
                      <FileJson className="w-4 h-4 text-emerald-300" />
                    ) : (
                      <FileText className="w-4 h-4 text-sky-300" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-stone-100 truncate">{file.name}</div>
                    <div className="text-[10.5px] font-mono text-stone-400 flex flex-wrap items-center gap-x-2">
                      <span>{formatModified(file.modifiedTime)}</span>
                      <span>·</span>
                      <span>{isFolder ? 'Folder' : formatBytes(file.size)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isJson && (
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => setPendingConfirm({ kind: 'restore', file })}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-400/45 text-emerald-200 text-[11px] font-bold font-['Chakra_Petch'] flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Restore</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => setPendingConfirm({ kind: 'delete', file })}
                    title={`Delete ${file.name} from Google Drive`}
                    className="px-2 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/40 text-rose-200 text-[11px] flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
