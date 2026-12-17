import {
  DriveAuthExpiredError,
  clearCachedDriveAccessToken,
  deleteDriveFile,
  getCachedDriveAccessToken,
  signInForGoogleDrive,
  subscribeDriveAccessToken,
} from './GoogleDriveService';

export {
  DriveAuthExpiredError,
  clearCachedDriveAccessToken,
  getCachedDriveAccessToken,
  signInForGoogleDrive,
  subscribeDriveAccessToken,
};

export interface SpreadsheetListItem {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface SheetTabInfo {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl?: string;
  sheets: SheetTabInfo[];
}

export interface ExpeditionSheetExportData {
  spreadsheetTitle: string;
  regionLabel: string;
  eraLabel: string;
  expeditionDate: string;
  summaryRows: string[][];
  speciesRows: string[][];
  inventoryRows: string[][];
  snapshotHeader: string[];
  snapshotRow: string[];
}

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export function colIndexToA1(colIndex0: number): string {
  let n = colIndex0 + 1;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result || 'A';
}

export function formatSheetA1Range(sheetTitle: string, cellRange: string): string {
  const escaped = sheetTitle.replace(/'/g, "''");
  return `'${escaped}'!${cellRange}`;
}

function escapeDriveQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function workspaceFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const token = getCachedDriveAccessToken();
  if (!token) {
    throw new DriveAuthExpiredError('Sign in with Google to access Google Sheets.');
  }

  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(url, { ...init, headers });
  if (response.status === 401) {
    clearCachedDriveAccessToken();
    throw new DriveAuthExpiredError(
      'Google Sheets session expired. Please sign in with Google again.'
    );
  }

  if (!response.ok) {
    let detail = `Google Sheets API error (${response.status})`;
    try {
      const errJson = (await response.json()) as {
        error?: { message?: string; status?: string };
      };
      if (errJson?.error?.message) {
        detail = errJson.error.message;
      }
      if (
        response.status === 403 &&
        (detail.toLowerCase().includes('insufficient') ||
          detail.toLowerCase().includes('scope') ||
          detail.toLowerCase().includes('permission'))
      ) {
        clearCachedDriveAccessToken();
        throw new DriveAuthExpiredError(
          'Google Sheets access requires updated Google permissions. Please sign in with Google again and allow Sheets access.'
        );
      }
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        throw err;
      }
    }
    throw new Error(detail);
  }

  return response;
}

export async function listGoogleSpreadsheets(options: {
  searchQuery?: string;
  strataOnly?: boolean;
  pageSize?: number;
} = {}): Promise<SpreadsheetListItem[]> {
  const clauses: string[] = [
    'trashed = false',
    "mimeType = 'application/vnd.google-apps.spreadsheet'",
  ];

  if (options.strataOnly) {
    clauses.push("(name contains 'STRATA' or name contains 'strata' or name contains 'Expedition')");
  }

  const trimmed = options.searchQuery?.trim();
  if (trimmed) {
    clauses.push(`name contains '${escapeDriveQueryValue(trimmed)}'`);
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    fields: 'files(id,name,modifiedTime,webViewLink)',
    orderBy: 'modifiedTime desc',
    pageSize: String(options.pageSize ?? 25),
  });

  const res = await workspaceFetch(`${DRIVE_API_BASE}/files?${params.toString()}`);
  const data = (await res.json()) as { files?: SpreadsheetListItem[] };
  return Array.isArray(data.files) ? data.files : [];
}

export async function getSpreadsheetMetadata(
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const fields =
    'spreadsheetId,properties.title,spreadsheetUrl,sheets.properties(sheetId,title,gridProperties)';
  const res = await workspaceFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}?fields=${encodeURIComponent(fields)}`
  );
  const json = (await res.json()) as {
    spreadsheetId?: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  };

  const sheets: SheetTabInfo[] = Array.isArray(json.sheets)
    ? json.sheets
        .filter((s) => typeof s.properties?.title === 'string')
        .map((s, idx) => ({
          sheetId: s.properties?.sheetId ?? idx,
          title: s.properties?.title ?? `Tab ${idx + 1}`,
          rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
          columnCount: s.properties?.gridProperties?.columnCount ?? 26,
        }))
    : [];

  return {
    spreadsheetId: json.spreadsheetId ?? spreadsheetId,
    title: json.properties?.title ?? 'Untitled Spreadsheet',
    spreadsheetUrl: json.spreadsheetUrl,
    sheets,
  };
}

export async function readSheetValues(
  spreadsheetId: string,
  sheetTitle: string,
  cellRange = 'A1:Z200'
): Promise<string[][]> {
  const range = formatSheetA1Range(sheetTitle, cellRange);
  const res = await workspaceFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`
  );
  const json = (await res.json()) as { values?: unknown[][] };
  if (!Array.isArray(json.values)) return [];
  return json.values.map((row) =>
    Array.isArray(row) ? row.map((cell) => (cell == null ? '' : String(cell))) : []
  );
}

export async function createExpeditionSpreadsheet(
  data: ExpeditionSheetExportData
): Promise<SpreadsheetMetadata> {
  const createRes = await workspaceFetch(SHEETS_API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      properties: {
        title: data.spreadsheetTitle,
      },
      sheets: [
        { properties: { title: 'Expedition Log' } },
        { properties: { title: 'Scanned Species' } },
        { properties: { title: 'Resources & Gear' } },
      ],
    }),
  });

  const created = (await createRes.json()) as {
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  };

  const spreadsheetId = created.spreadsheetId;

  await workspaceFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          {
            range: formatSheetA1Range('Expedition Log', 'A1'),
            values: data.summaryRows,
          },
          {
            range: formatSheetA1Range('Scanned Species', 'A1'),
            values: data.speciesRows,
          },
          {
            range: formatSheetA1Range('Resources & Gear', 'A1'),
            values: data.inventoryRows,
          },
        ],
      }),
    }
  );

  const sheets: SheetTabInfo[] = Array.isArray(created.sheets)
    ? created.sheets
        .filter((s) => typeof s.properties?.title === 'string')
        .map((s, idx) => ({
          sheetId: s.properties?.sheetId ?? idx,
          title: s.properties?.title ?? `Tab ${idx + 1}`,
          rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
          columnCount: s.properties?.gridProperties?.columnCount ?? 26,
        }))
    : [
        { sheetId: 0, title: 'Expedition Log', rowCount: 1000, columnCount: 26 },
        { sheetId: 1, title: 'Scanned Species', rowCount: 1000, columnCount: 26 },
        { sheetId: 2, title: 'Resources & Gear', rowCount: 1000, columnCount: 26 },
      ];

  return {
    spreadsheetId,
    title: created.properties?.title ?? data.spreadsheetTitle,
    spreadsheetUrl: created.spreadsheetUrl,
    sheets,
  };
}

export async function appendRowsToSheet(
  spreadsheetId: string,
  sheetTitle: string,
  rows: string[][]
): Promise<{ updatedRange: string; updatedRows: number }> {
  const range = formatSheetA1Range(sheetTitle, 'A1');
  const res = await workspaceFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        majorDimension: 'ROWS',
        values: rows,
      }),
    }
  );
  const json = (await res.json()) as {
    updates?: { updatedRange?: string; updatedRows?: number };
  };
  return {
    updatedRange: json.updates?.updatedRange ?? range,
    updatedRows: json.updates?.updatedRows ?? rows.length,
  };
}

export async function overwriteSheetValues(
  spreadsheetId: string,
  sheetTitle: string,
  rows: string[][]
): Promise<{ updatedRange: string; updatedRows: number }> {
  const clearRange = formatSheetA1Range(sheetTitle, 'A1:Z1000');
  await workspaceFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(clearRange)}:clear`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }
  );

  const writeRange = formatSheetA1Range(sheetTitle, 'A1');
  const res = await workspaceFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(writeRange)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        majorDimension: 'ROWS',
        values: rows,
      }),
    }
  );
  const json = (await res.json()) as {
    updatedRange?: string;
    updatedRows?: number;
  };
  return {
    updatedRange: json.updatedRange ?? writeRange,
    updatedRows: json.updatedRows ?? rows.length,
  };
}

export async function updateSingleCell(
  spreadsheetId: string,
  sheetTitle: string,
  rowIndex0: number,
  colIndex0: number,
  value: string
): Promise<string> {
  const cellAddress = `${colIndexToA1(colIndex0)}${rowIndex0 + 1}`;
  const range = formatSheetA1Range(sheetTitle, cellAddress);
  await workspaceFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        majorDimension: 'ROWS',
        values: [[value]],
      }),
    }
  );
  return cellAddress;
}

export async function deleteSpreadsheet(spreadsheetId: string): Promise<void> {
  await deleteDriveFile(spreadsheetId);
}
