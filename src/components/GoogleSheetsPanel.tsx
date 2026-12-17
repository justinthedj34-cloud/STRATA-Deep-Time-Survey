import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FilePlus2,
  FileSpreadsheet,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Table2,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  DriveAuthExpiredError,
  ExpeditionSheetExportData,
  SpreadsheetListItem,
  SpreadsheetMetadata,
  appendRowsToSheet,
  colIndexToA1,
  createExpeditionSpreadsheet,
  deleteSpreadsheet,
  getCachedDriveAccessToken,
  getSpreadsheetMetadata,
  listGoogleSpreadsheets,
  overwriteSheetValues,
  readSheetValues,
  signInForGoogleDrive,
  subscribeDriveAccessToken,
  updateSingleCell,
} from '../engine/GoogleSheetsService';
import { OfficialGoogleSignInButton } from './GoogleDrivePanel';

interface GoogleSheetsPanelProps {
  cloudUserEmail?: string | null;
  cloudUserName?: string | null;
  onBuildExpeditionSheetData?: () => ExpeditionSheetExportData | null;
  onSignedInUser?: () => void;
}

type SyncDatasetKind = 'summary' | 'species' | 'inventory';

type PendingSheetsConfirmation =
  | {
      kind: 'append_snapshot';
      spreadsheetId: string;
      spreadsheetTitle: string;
      sheetTitle: string;
      rows: string[][];
      previewSummary: string;
    }
  | {
      kind: 'overwrite_tab';
      spreadsheetId: string;
      spreadsheetTitle: string;
      sheetTitle: string;
      datasetLabel: string;
      rows: string[][];
    }
  | {
      kind: 'edit_cell';
      spreadsheetId: string;
      spreadsheetTitle: string;
      sheetTitle: string;
      rowIndex0: number;
      colIndex0: number;
      cellAddress: string;
      previousValue: string;
      nextValue: string;
    }
  | {
      kind: 'delete_spreadsheet';
      spreadsheet: SpreadsheetListItem;
    };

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

export const GoogleSheetsPanel: React.FC<GoogleSheetsPanelProps> = ({
  cloudUserEmail,
  cloudUserName,
  onBuildExpeditionSheetData,
  onSignedInUser,
}) => {
  const [accessToken, setAccessToken] = useState<string | null>(() =>
    getCachedDriveAccessToken()
  );
  const [isConnecting, setIsConnecting] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [spreadsheets, setSpreadsheets] = useState<SpreadsheetListItem[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [strataOnly, setStrataOnly] = useState(false);

  const [selectedMeta, setSelectedMeta] = useState<SpreadsheetMetadata | null>(null);
  const [selectedTabTitle, setSelectedTabTitle] = useState<string | null>(null);
  const [isLoadingMeta, setIsLoadingMeta] = useState(false);
  const [sheetRows, setSheetRows] = useState<string[][]>([]);
  const [isLoadingValues, setIsLoadingValues] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);

  const [syncDataset, setSyncDataset] = useState<SyncDatasetKind>('summary');
  const [editingCell, setEditingCell] = useState<{
    rowIndex0: number;
    colIndex0: number;
    previousValue: string;
    draftValue: string;
  } | null>(null);

  const [isCreating, setIsCreating] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingSheetsConfirmation | null>(
    null
  );

  useEffect(() => {
    return subscribeDriveAccessToken((token) => {
      setAccessToken(token);
      if (!token) {
        setSpreadsheets([]);
        setSelectedMeta(null);
        setSelectedTabTitle(null);
        setSheetRows([]);
        setEditingCell(null);
        setPendingConfirm(null);
      }
    });
  }, []);

  const showFeedback = useCallback((ok: boolean, text: string) => {
    setFeedback({ ok, text });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 5500);
  }, []);

  const handleAuthFailure = useCallback((err: unknown, fallback: string) => {
    if (err instanceof DriveAuthExpiredError) {
      setAuthNotice(err.message);
      return true;
    }
    const msg = err instanceof Error ? err.message : fallback;
    showFeedback(false, msg);
    return false;
  }, [showFeedback]);

  const fetchSpreadsheets = useCallback(
    async (opts?: { search?: string; onlyStrata?: boolean }) => {
      if (!getCachedDriveAccessToken()) return;
      setIsLoadingList(true);
      setListError(null);
      try {
        const items = await listGoogleSpreadsheets({
          searchQuery: opts?.search ?? searchQuery,
          strataOnly: opts?.onlyStrata ?? strataOnly,
          pageSize: 25,
        });
        setSpreadsheets(items);
      } catch (err) {
        if (err instanceof DriveAuthExpiredError) {
          setAuthNotice(err.message);
        } else {
          setListError(
            err instanceof Error ? err.message : 'Failed to load Google Spreadsheets.'
          );
        }
      } finally {
        setIsLoadingList(false);
      }
    },
    [searchQuery, strataOnly]
  );

  const loadTabValues = useCallback(
    async (spreadsheetId: string, tabTitle: string) => {
      setIsLoadingValues(true);
      setSheetError(null);
      setEditingCell(null);
      try {
        const values = await readSheetValues(spreadsheetId, tabTitle, 'A1:Z200');
        setSheetRows(values);
      } catch (err) {
        if (err instanceof DriveAuthExpiredError) {
          setAuthNotice(err.message);
        } else {
          setSheetError(
            err instanceof Error ? err.message : `Failed to read tab "${tabTitle}".`
          );
          setSheetRows([]);
        }
      } finally {
        setIsLoadingValues(false);
      }
    },
    []
  );

  const handleSelectSpreadsheet = useCallback(
    async (item: SpreadsheetListItem) => {
      setIsLoadingMeta(true);
      setSheetError(null);
      setEditingCell(null);
      setPendingConfirm(null);
      try {
        const meta = await getSpreadsheetMetadata(item.id);
        setSelectedMeta(meta);
        const firstTab = meta.sheets[0]?.title ?? null;
        setSelectedTabTitle(firstTab);
        if (firstTab) {
          await loadTabValues(meta.spreadsheetId, firstTab);
        } else {
          setSheetRows([]);
        }
      } catch (err) {
        if (err instanceof DriveAuthExpiredError) {
          setAuthNotice(err.message);
        } else {
          setSheetError(
            err instanceof Error ? err.message : 'Failed to load spreadsheet details.'
          );
        }
      } finally {
        setIsLoadingMeta(false);
      }
    },
    [loadTabValues]
  );

  const handleSelectTab = useCallback(
    async (tabTitle: string) => {
      if (!selectedMeta) return;
      setSelectedTabTitle(tabTitle);
      await loadTabValues(selectedMeta.spreadsheetId, tabTitle);
    },
    [loadTabValues, selectedMeta]
  );

  useEffect(() => {
    if (accessToken) {
      setAuthNotice(null);
      void fetchSpreadsheets({ search: searchQuery, onlyStrata: strataOnly });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, strataOnly]);

  const handleConnectSheets = async () => {
    setIsConnecting(true);
    setAuthNotice(null);
    setListError(null);
    try {
      await signInForGoogleDrive();
      onSignedInUser?.();
      showFeedback(true, 'Connected to Google Sheets.');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.';
      setAuthNotice(msg);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleCreateExpeditionLogbook = async () => {
    if (!onBuildExpeditionSheetData) {
      showFeedback(false, 'No active expedition data available to export.');
      return;
    }
    const payload = onBuildExpeditionSheetData();
    if (!payload) {
      showFeedback(false, 'Start or load an expedition first to create a logbook sheet.');
      return;
    }

    setIsCreating(true);
    try {
      const created = await createExpeditionSpreadsheet(payload);
      showFeedback(true, `Created "${created.title}" in Google Sheets.`);
      await fetchSpreadsheets();
      setSelectedMeta(created);
      const firstTab = created.sheets[0]?.title ?? null;
      setSelectedTabTitle(firstTab);
      if (firstTab) {
        await loadTabValues(created.spreadsheetId, firstTab);
      }
    } catch (err) {
      handleAuthFailure(err, 'Failed to create Google Spreadsheet.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleRequestAppendSnapshot = () => {
    if (!selectedMeta || !selectedTabTitle) return;
    if (!onBuildExpeditionSheetData) {
      showFeedback(false, 'No expedition data available.');
      return;
    }
    const data = onBuildExpeditionSheetData();
    if (!data) {
      showFeedback(false, 'Start or load an expedition first to log a snapshot.');
      return;
    }

    const rowsToAppend =
      sheetRows.length === 0 ? [data.snapshotHeader, data.snapshotRow] : [data.snapshotRow];
    setPendingConfirm({
      kind: 'append_snapshot',
      spreadsheetId: selectedMeta.spreadsheetId,
      spreadsheetTitle: selectedMeta.title,
      sheetTitle: selectedTabTitle,
      rows: rowsToAppend,
      previewSummary: `${data.regionLabel} · ${data.eraLabel} · ${data.expeditionDate}`,
    });
  };

  const handleRequestOverwriteTab = () => {
    if (!selectedMeta || !selectedTabTitle) return;
    if (!onBuildExpeditionSheetData) {
      showFeedback(false, 'No expedition data available.');
      return;
    }
    const data = onBuildExpeditionSheetData();
    if (!data) {
      showFeedback(false, 'Start or load an expedition first to sync a field report.');
      return;
    }

    const datasetMap: Record<SyncDatasetKind, { label: string; rows: string[][] }> = {
      summary: { label: 'Expedition Summary', rows: data.summaryRows },
      species: { label: 'Scanned Species Catalog', rows: data.speciesRows },
      inventory: { label: 'Resources & Crafted Gear', rows: data.inventoryRows },
    };
    const chosen = datasetMap[syncDataset];

    setPendingConfirm({
      kind: 'overwrite_tab',
      spreadsheetId: selectedMeta.spreadsheetId,
      spreadsheetTitle: selectedMeta.title,
      sheetTitle: selectedTabTitle,
      datasetLabel: chosen.label,
      rows: chosen.rows,
    });
  };

  const handleRequestCellUpdate = () => {
    if (!selectedMeta || !selectedTabTitle || !editingCell) return;
    const cellAddress = `${colIndexToA1(editingCell.colIndex0)}${editingCell.rowIndex0 + 1}`;
    setPendingConfirm({
      kind: 'edit_cell',
      spreadsheetId: selectedMeta.spreadsheetId,
      spreadsheetTitle: selectedMeta.title,
      sheetTitle: selectedTabTitle,
      rowIndex0: editingCell.rowIndex0,
      colIndex0: editingCell.colIndex0,
      cellAddress,
      previousValue: editingCell.previousValue,
      nextValue: editingCell.draftValue,
    });
  };

  const handleExecuteConfirmation = async () => {
    if (!pendingConfirm) return;
    setBusyAction(true);
    try {
      if (pendingConfirm.kind === 'append_snapshot') {
        const res = await appendRowsToSheet(
          pendingConfirm.spreadsheetId,
          pendingConfirm.sheetTitle,
          pendingConfirm.rows
        );
        showFeedback(
          true,
          `Appended ${res.updatedRows} row(s) to "${pendingConfirm.sheetTitle}" (${res.updatedRange}).`
        );
        setPendingConfirm(null);
        await loadTabValues(pendingConfirm.spreadsheetId, pendingConfirm.sheetTitle);
      } else if (pendingConfirm.kind === 'overwrite_tab') {
        const res = await overwriteSheetValues(
          pendingConfirm.spreadsheetId,
          pendingConfirm.sheetTitle,
          pendingConfirm.rows
        );
        showFeedback(
          true,
          `Synced ${pendingConfirm.datasetLabel} (${res.updatedRows} rows) into "${pendingConfirm.sheetTitle}".`
        );
        setPendingConfirm(null);
        await loadTabValues(pendingConfirm.spreadsheetId, pendingConfirm.sheetTitle);
      } else if (pendingConfirm.kind === 'edit_cell') {
        const addr = await updateSingleCell(
          pendingConfirm.spreadsheetId,
          pendingConfirm.sheetTitle,
          pendingConfirm.rowIndex0,
          pendingConfirm.colIndex0,
          pendingConfirm.nextValue
        );
        showFeedback(true, `Updated cell ${addr} in "${pendingConfirm.sheetTitle}".`);
        setPendingConfirm(null);
        setEditingCell(null);
        await loadTabValues(pendingConfirm.spreadsheetId, pendingConfirm.sheetTitle);
      } else if (pendingConfirm.kind === 'delete_spreadsheet') {
        const deletedId = pendingConfirm.spreadsheet.id;
        const deletedName = pendingConfirm.spreadsheet.name;
        await deleteSpreadsheet(deletedId);
        showFeedback(true, `Deleted "${deletedName}" from Google Drive.`);
        setPendingConfirm(null);
        if (selectedMeta?.spreadsheetId === deletedId) {
          setSelectedMeta(null);
          setSelectedTabTitle(null);
          setSheetRows([]);
          setEditingCell(null);
        }
        await fetchSpreadsheets();
      }
    } catch (err) {
      handleAuthFailure(err, 'Google Sheets action failed.');
      setPendingConfirm(null);
    } finally {
      setBusyAction(false);
    }
  };

  const handleCopySpreadsheetLink = async () => {
    if (!selectedMeta?.spreadsheetUrl) return;
    try {
      await navigator.clipboard.writeText(selectedMeta.spreadsheetUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      showFeedback(false, 'Could not copy link to clipboard.');
    }
  };

  const maxColumns = useMemo(() => {
    const widest = sheetRows.reduce((acc, row) => Math.max(acc, row.length), 0);
    return Math.min(Math.max(widest, 1), 16);
  }, [sheetRows]);

  const visibleRows = useMemo(() => sheetRows.slice(0, 80), [sheetRows]);

  const needsAuth = !accessToken;

  return (
    <div className="flex flex-col gap-4">
      {/* Header card */}
      <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/35 to-[#131922] border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 shrink-0">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-emerald-200 font-['Chakra_Petch'] tracking-wide">
              GOOGLE SHEETS · EXPEDITION LOGBOOK &amp; FIELD DATA
            </div>
            <div className="text-xs text-stone-400 mt-0.5">
              {needsAuth
                ? 'Connect Google Sheets to create field logbooks, browse your spreadsheets, and log live expedition telemetry.'
                : `Connected${cloudUserEmail ? ` as ${cloudUserName || cloudUserEmail}` : ''} · Live Google Sheets v4 API`}
            </div>
          </div>
        </div>

        {!needsAuth && (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleCreateExpeditionLogbook}
              disabled={isCreating || busyAction}
              className="px-3.5 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-black text-xs font-bold font-['Chakra_Petch'] flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              {isCreating ? 'Creating Sheet...' : 'New Expedition Logbook'}
            </button>
            <button
              type="button"
              onClick={() => void fetchSpreadsheets()}
              disabled={isLoadingList}
              className="px-3 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 border border-white/10 text-stone-200 text-xs font-bold font-['Chakra_Petch'] flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingList ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        )}
      </div>

      {/* Status feedback banner */}
      {feedback && (
        <div
          className={`px-3.5 py-2.5 rounded-lg border text-xs font-medium flex items-center gap-2 ${
            feedback.ok
              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
              : 'bg-red-950/50 border-red-500/40 text-red-200'
          }`}
        >
          {feedback.ok ? (
            <Check className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Signed-out gate — NEVER show fake/seeded spreadsheet data */}
      {needsAuth ? (
        <div className="p-6 rounded-xl bg-[#111720] border border-white/10 flex flex-col items-center text-center gap-4">
          <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 text-emerald-300">
            <Table2 className="w-7 h-7" />
          </div>
          <div className="max-w-md space-y-1.5">
            <h3 className="text-base font-bold text-[#fdf0d5] font-['Chakra_Petch']">
              Connect Google Sheets
            </h3>
            <p className="text-xs text-stone-400 leading-relaxed">
              Sign in with Google to browse your spreadsheets, generate a multi-tab STRATA
              Expedition Logbook (Summary, Scanned Species, and Resources &amp; Gear), append
              live snapshots, or edit sheet cells directly with confirmation.
            </p>
          </div>

          {authNotice && (
            <div className="w-full max-w-md px-3.5 py-2.5 rounded-lg bg-amber-950/40 border border-amber-500/40 text-amber-200 text-xs flex items-center gap-2 text-left">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-300" />
              <span>{authNotice}</span>
            </div>
          )}

          <OfficialGoogleSignInButton
            onClick={handleConnectSheets}
            disabled={isConnecting}
            label={isConnecting ? 'Connecting Google Sheets...' : 'Sign in with Google'}
          />

          <p className="text-[11px] text-stone-500 max-w-md">
            Your Google OAuth token is kept strictly in memory for this session and cleared
            automatically on sign-out.
          </p>
        </div>
      ) : (
        <>
          {/* Explicit Confirmation Dialog for all mutating / destructive operations */}
          {pendingConfirm && (
            <div
              role="alertdialog"
              aria-modal="true"
              className={`p-4 rounded-xl border flex flex-col gap-3 ${
                pendingConfirm.kind === 'delete_spreadsheet'
                  ? 'bg-red-950/45 border-red-500/50'
                  : 'bg-amber-950/40 border-amber-500/50'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    pendingConfirm.kind === 'delete_spreadsheet'
                      ? 'text-red-400'
                      : 'text-amber-300'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold uppercase tracking-wider font-['Chakra_Petch'] text-white">
                    {pendingConfirm.kind === 'append_snapshot' &&
                      'Confirm Append Expedition Snapshot'}
                    {pendingConfirm.kind === 'overwrite_tab' &&
                      'Confirm Overwrite Sheet Tab'}
                    {pendingConfirm.kind === 'edit_cell' && 'Confirm Cell Update'}
                    {pendingConfirm.kind === 'delete_spreadsheet' &&
                      'Confirm Permanent Spreadsheet Deletion'}
                  </div>
                  <p className="text-xs text-stone-300 mt-1 leading-relaxed">
                    {pendingConfirm.kind === 'append_snapshot' && (
                      <>
                        Append {pendingConfirm.rows.length} row(s) (
                        <span className="font-mono text-emerald-200">
                          {pendingConfirm.previewSummary}
                        </span>
                        ) to tab{' '}
                        <span className="font-mono text-white">
                          {pendingConfirm.sheetTitle}
                        </span>{' '}
                        in{' '}
                        <span className="font-semibold text-white">
                          {pendingConfirm.spreadsheetTitle}
                        </span>
                        ?
                      </>
                    )}
                    {pendingConfirm.kind === 'overwrite_tab' && (
                      <>
                        This will clear existing cells in tab{' '}
                        <span className="font-mono text-amber-200">
                          {pendingConfirm.sheetTitle}
                        </span>{' '}
                        of{' '}
                        <span className="font-semibold text-white">
                          {pendingConfirm.spreadsheetTitle}
                        </span>{' '}
                        and replace them with{' '}
                        <span className="text-white font-semibold">
                          {pendingConfirm.datasetLabel}
                        </span>{' '}
                        ({pendingConfirm.rows.length} rows).
                      </>
                    )}
                    {pendingConfirm.kind === 'edit_cell' && (
                      <>
                        Update cell{' '}
                        <span className="font-mono text-amber-200">
                          {pendingConfirm.sheetTitle}!{pendingConfirm.cellAddress}
                        </span>{' '}
                        in{' '}
                        <span className="font-semibold text-white">
                          {pendingConfirm.spreadsheetTitle}
                        </span>{' '}
                        from{' '}
                        <span className="font-mono text-stone-400">
                          &quot;{pendingConfirm.previousValue || '(empty)'}&quot;
                        </span>{' '}
                        to{' '}
                        <span className="font-mono text-emerald-200">
                          &quot;{pendingConfirm.nextValue}&quot;
                        </span>
                        ?
                      </>
                    )}
                    {pendingConfirm.kind === 'delete_spreadsheet' && (
                      <>
                        Permanently delete{' '}
                        <span className="font-mono text-red-200">
                          {pendingConfirm.spreadsheet.name}
                        </span>{' '}
                        from your Google Drive? This action cannot be undone.
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingConfirm(null)}
                  disabled={busyAction}
                  className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold font-['Chakra_Petch'] cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleExecuteConfirmation}
                  disabled={busyAction}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold font-['Chakra_Petch'] cursor-pointer disabled:opacity-50 ${
                    pendingConfirm.kind === 'delete_spreadsheet'
                      ? 'bg-red-500 hover:bg-red-400 text-white'
                      : 'bg-emerald-400 hover:bg-emerald-300 text-black'
                  }`}
                >
                  {busyAction
                    ? 'Applying...'
                    : pendingConfirm.kind === 'delete_spreadsheet'
                      ? 'Delete Permanently'
                      : 'Confirm & Write to Sheet'}
                </button>
              </div>
            </div>
          )}

          {/* Search & Filter Row */}
          <div className="flex flex-wrap items-center gap-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void fetchSpreadsheets({ search: searchQuery, onlyStrata: strataOnly });
              }}
              className="flex-1 min-w-[200px] flex items-center gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search your Google Spreadsheets..."
                  className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#111720] border border-white/10 focus:border-emerald-400/60 focus:outline-none text-xs text-stone-100 placeholder:text-stone-500"
                />
              </div>
              <button
                type="submit"
                disabled={isLoadingList}
                className="px-3 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 border border-white/10 text-stone-200 text-xs font-bold font-['Chakra_Petch'] cursor-pointer disabled:opacity-50"
              >
                Search
              </button>
            </form>

            <div className="flex items-center rounded-lg bg-[#111720] border border-white/10 p-0.5 text-[11px] font-['Chakra_Petch']">
              <button
                type="button"
                onClick={() => setStrataOnly(false)}
                className={`px-2.5 py-1.5 rounded-md font-bold transition-colors cursor-pointer ${
                  !strataOnly
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                All Spreadsheets
              </button>
              <button
                type="button"
                onClick={() => setStrataOnly(true)}
                className={`px-2.5 py-1.5 rounded-md font-bold transition-colors cursor-pointer ${
                  strataOnly
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                STRATA Logbooks
              </button>
            </div>
          </div>

          {/* List Error */}
          {listError && (
            <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-500/40 text-red-200 text-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{listError}</span>
              </div>
              <button
                type="button"
                onClick={() => void fetchSpreadsheets()}
                className="px-2.5 py-1 rounded bg-red-500/25 hover:bg-red-500/40 text-red-100 font-bold text-[11px] cursor-pointer shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {/* Spreadsheets List */}
          <div className="rounded-xl bg-[#111720] border border-white/10 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/10 bg-[#151c26] flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-stone-400 font-['Chakra_Petch']">
              <span>
                {strataOnly ? 'STRATA Spreadsheets' : 'Your Google Spreadsheets'} (
                {spreadsheets.length})
              </span>
              <span className="text-stone-500">Select a spreadsheet to inspect tabs</span>
            </div>

            {isLoadingList ? (
              <div className="p-4 flex flex-col gap-2.5">
                {[0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    className="h-11 rounded-lg bg-white/5 animate-pulse border border-white/5"
                  />
                ))}
              </div>
            ) : spreadsheets.length === 0 ? (
              <div className="p-7 text-center flex flex-col items-center gap-2">
                <FileSpreadsheet className="w-7 h-7 text-stone-600" />
                <div className="text-xs font-bold text-stone-300 font-['Chakra_Petch']">
                  {searchQuery.trim()
                    ? 'No matching spreadsheets found'
                    : strataOnly
                      ? 'No STRATA Expedition Logbooks yet'
                      : 'No Google Spreadsheets found in your Drive'}
                </div>
                <p className="text-[11px] text-stone-500 max-w-sm">
                  Click &quot;New Expedition Logbook&quot; above to generate a live 3-tab
                  Google Sheet with your current expedition summary, scanned species, and
                  inventory.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/5 max-h-[210px] overflow-y-auto">
                {spreadsheets.map((sheet) => {
                  const isSelected = selectedMeta?.spreadsheetId === sheet.id;
                  return (
                    <div
                      key={sheet.id}
                      className={`px-4 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                        isSelected
                          ? 'bg-emerald-500/10 border-l-2 border-l-emerald-400'
                          : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void handleSelectSpreadsheet(sheet)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <FileSpreadsheet
                          className={`w-4 h-4 shrink-0 ${
                            isSelected ? 'text-emerald-300' : 'text-emerald-400/75'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-stone-100 truncate">
                            {sheet.name}
                          </div>
                          <div className="text-[10px] text-stone-400 mt-0.5">
                            Updated {formatModified(sheet.modifiedTime)}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleSelectSpreadsheet(sheet)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold font-['Chakra_Petch'] cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-emerald-400 text-black'
                              : 'bg-stone-800 hover:bg-stone-700 text-stone-200 border border-white/10'
                          }`}
                        >
                          {isSelected ? 'Opened' : 'Open'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingConfirm({
                              kind: 'delete_spreadsheet',
                              spreadsheet: sheet,
                            })
                          }
                          disabled={busyAction}
                          aria-label={`Delete ${sheet.name}`}
                          className="p-1.5 rounded-md bg-red-500/10 hover:bg-red-500/25 border border-red-400/30 text-red-300 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Live Spreadsheet Inspector (Dynamic Tabs + Values Table + Confirmed Writes) */}
          {isLoadingMeta ? (
            <div className="p-5 rounded-xl bg-[#111720] border border-white/10 space-y-3">
              <div className="h-5 w-48 rounded bg-white/10 animate-pulse" />
              <div className="h-28 rounded bg-white/5 animate-pulse" />
            </div>
          ) : selectedMeta ? (
            <div className="rounded-xl bg-[#111720] border border-emerald-500/30 overflow-hidden flex flex-col">
              {/* Spreadsheet Toolbar */}
              <div className="px-4 py-3 bg-[#151c26] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-[#fdf0d5] font-['Chakra_Petch'] truncate">
                    {selectedMeta.title}
                  </div>
                  <div className="text-[10px] text-stone-400 mt-0.5">
                    {selectedMeta.sheets.length} sheet tab
                    {selectedMeta.sheets.length === 1 ? '' : 's'} · Click any cell below to
                    propose an edit
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {selectedMeta.spreadsheetUrl && (
                    <button
                      type="button"
                      onClick={handleCopySpreadsheetLink}
                      className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 border border-white/10 text-stone-200 text-[11px] font-bold font-['Chakra_Petch'] flex items-center gap-1 cursor-pointer"
                    >
                      {copiedLink ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-300" />
                          Copied URL
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Copy Link
                        </>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedTabTitle) {
                        void loadTabValues(selectedMeta.spreadsheetId, selectedTabTitle);
                      }
                    }}
                    disabled={isLoadingValues || !selectedTabTitle}
                    className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 border border-white/10 text-stone-200 text-[11px] font-bold font-['Chakra_Petch'] flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${isLoadingValues ? 'animate-spin' : ''}`}
                    />
                    Reload Tab
                  </button>
                </div>
              </div>

              {/* Dynamic Sheet Tab Selector (Never hardcoded "Sheet1") */}
              <div className="px-3 pt-2.5 bg-[#0e131b] border-b border-white/10 flex items-center gap-1.5 overflow-x-auto">
                {selectedMeta.sheets.map((tab) => {
                  const active = tab.title === selectedTabTitle;
                  return (
                    <button
                      key={tab.sheetId}
                      type="button"
                      onClick={() => void handleSelectTab(tab.title)}
                      className={`px-3 py-1.5 rounded-t-lg text-xs font-bold font-['Chakra_Petch'] border-b-2 whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#151e2a] text-emerald-300 border-emerald-400'
                          : 'text-stone-400 border-transparent hover:text-stone-200'
                      }`}
                    >
                      {tab.title}
                    </button>
                  );
                })}
              </div>

              {/* Write / Sync Action Bar (All mutations trigger explicit confirmation) */}
              {selectedTabTitle && (
                <div className="px-4 py-2.5 bg-[#121923] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleRequestAppendSnapshot}
                    disabled={busyAction}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold font-['Chakra_Petch'] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Append Expedition Snapshot Row
                  </button>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <select
                      aria-label="Field report dataset"
                      value={syncDataset}
                      onChange={(e) => setSyncDataset(e.target.value as SyncDatasetKind)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0d1219] border border-white/15 text-xs text-stone-200 focus:outline-none focus:border-emerald-400/60"
                    >
                      <option value="summary">Expedition Summary</option>
                      <option value="species">Scanned Species Catalog</option>
                      <option value="inventory">Resources &amp; Crafted Gear</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleRequestOverwriteTab}
                      disabled={busyAction}
                      className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-[11px] font-bold font-['Chakra_Petch'] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Sync Report to &quot;{selectedTabTitle}&quot;
                    </button>
                  </div>
                </div>
              )}

              {/* Selected Cell Editor Bar */}
              {editingCell && selectedTabTitle && (
                <div className="px-4 py-2.5 bg-emerald-950/30 border-b border-emerald-500/30 flex flex-wrap items-center gap-2">
                  <span className="px-2 py-1 rounded bg-emerald-500/20 border border-emerald-400/35 text-[11px] font-mono text-emerald-200">
                    {selectedTabTitle}!{colIndexToA1(editingCell.colIndex0)}
                    {editingCell.rowIndex0 + 1}
                  </span>
                  <input
                    type="text"
                    value={editingCell.draftValue}
                    onChange={(e) =>
                      setEditingCell((prev) =>
                        prev ? { ...prev, draftValue: e.target.value } : null
                      )
                    }
                    className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg bg-[#0d1219] border border-emerald-400/40 text-xs text-stone-100 focus:outline-none"
                    placeholder="Enter new cell value..."
                  />
                  <button
                    type="button"
                    onClick={handleRequestCellUpdate}
                    disabled={busyAction}
                    className="px-3 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-black text-[11px] font-bold font-['Chakra_Petch'] flex items-center gap-1 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    Review &amp; Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingCell(null)}
                    className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-[11px] font-bold font-['Chakra_Petch'] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {/* Live Tab Values Preview */}
              {sheetError ? (
                <div className="p-4 text-xs text-red-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{sheetError}</span>
                </div>
              ) : isLoadingValues ? (
                <div className="p-4 space-y-2">
                  {[0, 1, 2, 3].map((idx) => (
                    <div
                      key={idx}
                      className="h-8 rounded bg-white/5 animate-pulse"
                    />
                  ))}
                </div>
              ) : visibleRows.length === 0 ? (
                <div className="p-6 text-center text-xs text-stone-400">
                  Tab <span className="font-mono text-stone-200">{selectedTabTitle}</span>{' '}
                  is currently empty. Use &quot;Append Expedition Snapshot Row&quot; or
                  &quot;Sync Report&quot; above to populate it with live STRATA data.
                </div>
              ) : (
                <div className="overflow-x-auto max-h-[280px] overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 bg-[#17202c] text-stone-400 text-[10px] font-mono z-10">
                      <tr>
                        <th className="px-2.5 py-1.5 border-b border-r border-white/10 w-9 text-center">
                          #
                        </th>
                        {Array.from({ length: maxColumns }).map((_, colIdx) => (
                          <th
                            key={colIdx}
                            className="px-3 py-1.5 border-b border-r border-white/10 font-semibold whitespace-nowrap"
                          >
                            {colIndexToA1(colIdx)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {visibleRows.map((row, rowIdx) => (
                        <tr
                          key={rowIdx}
                          className={
                            rowIdx === 0
                              ? 'bg-emerald-500/[0.06] font-semibold text-stone-100'
                              : 'text-stone-300 hover:bg-white/[0.025]'
                          }
                        >
                          <td className="px-2.5 py-1.5 border-r border-white/10 text-[10px] font-mono text-stone-500 text-center">
                            {rowIdx + 1}
                          </td>
                          {Array.from({ length: maxColumns }).map((_, colIdx) => {
                            const val = row[colIdx] ?? '';
                            const isSelectedCell =
                              editingCell?.rowIndex0 === rowIdx &&
                              editingCell?.colIndex0 === colIdx;
                            return (
                              <td
                                key={colIdx}
                                onClick={() =>
                                  setEditingCell({
                                    rowIndex0: rowIdx,
                                    colIndex0: colIdx,
                                    previousValue: val,
                                    draftValue: val,
                                  })
                                }
                                title="Click to edit cell"
                                className={`px-3 py-1.5 border-r border-white/5 max-w-[220px] truncate cursor-pointer transition-colors ${
                                  isSelectedCell
                                    ? 'bg-emerald-500/25 text-emerald-100 ring-1 ring-inset ring-emerald-400'
                                    : 'hover:bg-emerald-500/10'
                                }`}
                              >
                                {val || <span className="text-stone-600">—</span>}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {sheetRows.length > visibleRows.length && (
                    <div className="px-4 py-2 text-[11px] text-stone-400 bg-[#141b25] border-t border-white/10">
                      Showing first {visibleRows.length} of {sheetRows.length} rows.
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
};
