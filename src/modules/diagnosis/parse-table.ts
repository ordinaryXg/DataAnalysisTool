import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { DEFAULT_HEADER_ALIASES } from '../../shared/schema';

const MAX_BODY_ROWS = 20000;

export type ParsedTable = {
  headers: string[];
  body: unknown[][];
};

function cellStr(cell: unknown): string {
  if (cell === null || cell === undefined) return '';
  return String(cell).trim();
}

function rowHasKnownHeaders(row: unknown[]): boolean {
  return row.some((cell) => DEFAULT_HEADER_ALIASES[cellStr(cell)] !== undefined);
}

function assertBodyLimit(body: unknown[][]): void {
  if (body.length > MAX_BODY_ROWS) {
    throw new Error(`数据行数超过上限（${MAX_BODY_ROWS} 行），请拆分后再导入`);
  }
}

function toHeaderStrings(row: unknown[]): string[] {
  return row.map((cell) => cellStr(cell));
}

function parseCsv(buffer: Buffer): ParsedTable {
  const text = buffer.toString('utf8');
  const parsed = Papa.parse<string[]>(text, {
    header: false,
    skipEmptyLines: true,
  });

  if (parsed.errors.length > 0) {
    const first = parsed.errors[0];
    throw new Error(`CSV 解析失败：${first.message}`);
  }

  const rows = parsed.data as unknown[][];
  if (rows.length === 0) {
    return { headers: [], body: [] };
  }

  const headers = toHeaderStrings(rows[0]);
  const body = rows.slice(1);
  assertBodyLimit(body);
  return { headers, body };
}

function parseXlsx(buffer: Buffer): ParsedTable {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    return { headers: [], body: [] };
  }

  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: false,
  }) as unknown[][];

  if (rows.length === 0) {
    return { headers: [], body: [] };
  }

  const row0 = rows[0] ?? [];
  const row1 = rows[1] ?? [];
  const sheetRow0LooksLikeTitle = !rowHasKnownHeaders(row0);
  const row1HasKnown = rows.length > 1 && rowHasKnownHeaders(row1);

  let headers: string[];
  let body: unknown[][];

  if (sheetRow0LooksLikeTitle && row1HasKnown) {
    headers = toHeaderStrings(row1);
    body = rows.slice(2);
  } else {
    headers = toHeaderStrings(row0);
    body = rows.slice(1);
  }

  assertBodyLimit(body);
  return { headers, body };
}

export function parseTableBuffer(filename: string, buffer: Buffer): ParsedTable {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.csv')) {
    return parseCsv(buffer);
  }
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    return parseXlsx(buffer);
  }
  throw new Error('不支持的文件格式，仅支持 xlsx / xls / csv');
}
