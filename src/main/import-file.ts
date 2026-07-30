import fs from 'fs';
import path from 'path';
import { mapHeaders, rowsFromMatrix } from '../core/map-headers';
import { parseTableBuffer } from '../core/parse-table';
import type { SnapshotRow } from '../shared/types';

export type ImportSuccess = {
  rows: SnapshotRow[];
  warnings: string[];
  headers: string[];
};

export type ImportNeedMapping = {
  needMapping: true;
  headers: string[];
  preview: unknown[][];
};

export type ImportResult = ImportSuccess | ImportNeedMapping;

export const EMPTY_DATA_MESSAGE = '导入失败：表格中没有有效数据行';

function assertHasValidDataRows(body: unknown[][], rows: SnapshotRow[]): void {
  const hasCreativeRow = rows.some((r) => r.creative != null && String(r.creative).trim() !== '');
  if (body.length === 0 || !hasCreativeRow) {
    throw new Error(EMPTY_DATA_MESSAGE);
  }
}

export function importFileFromPath(filePath: string): ImportResult {
  const buffer = fs.readFileSync(filePath);
  return importFileBuffer(path.basename(filePath), buffer);
}

export function importFileBuffer(filename: string, buffer: Buffer): ImportResult {
  const { headers, body } = parseTableBuffer(filename, buffer);
  const { mapping, unmapped } = mapHeaders(headers);
  const hasCreative = Object.values(mapping).includes('creative');

  if (!hasCreative) {
    return {
      needMapping: true,
      headers,
      preview: body.slice(0, 5),
    };
  }

  const rows = rowsFromMatrix(headers, body);
  assertHasValidDataRows(body, rows);
  const warnings: string[] = [];
  if (unmapped.length > 0) {
    warnings.push(`未识别列：${unmapped.join('、')}`);
  }

  return { rows, warnings, headers };
}
