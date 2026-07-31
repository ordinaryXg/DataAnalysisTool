import fs from 'fs';
import path from 'path';
import { mapHeaders, rowsFromMatrix } from '../../modules/diagnosis';
import { parseTableBuffer } from '../../modules/diagnosis';
import type { SnapshotRow } from '../../shared/types';

export type ImportSuccess = {
  rows: SnapshotRow[];
  warnings: string[];
  headers: string[];
};

/** @deprecated 保留类型兼容；导入不再因缺列阻断 */
export type ImportNeedMapping = {
  needMapping: true;
  headers: string[];
  preview: unknown[][];
};

export type ImportResult = ImportSuccess;

export const EMPTY_DATA_MESSAGE = '导入失败：表格中没有有效数据行';

function assertHasBodyRows(body: unknown[][]): void {
  if (body.length === 0) {
    throw new Error(EMPTY_DATA_MESSAGE);
  }
}

function buildFieldWarnings(
  mappingValues: string[],
  unmapped: string[],
  rows: SnapshotRow[],
): string[] {
  const warnings: string[] = [];
  const hasCreativeCol = mappingValues.includes('creative');

  if (!hasCreativeCol) {
    warnings.push('缺少字段「广告素材」，相关行将标记为无法诊断');
  } else {
    const missingCreativeRows = rows.filter(
      (r) => r.creative == null || String(r.creative).trim() === '',
    ).length;
    if (missingCreativeRows > 0) {
      warnings.push(`${missingCreativeRows} 行缺少「广告素材」值，将标记为无法诊断`);
    }
  }

  const suggested = [
    { key: 'project', label: '项目' },
    { key: 'channel', label: '渠道' },
    { key: 'cpi', label: '新增设备成本' },
    { key: 'ctr', label: '点击率' },
    { key: 'cvr', label: '转化率' },
    { key: 'roi_d7', label: '7日ROI' },
    { key: 'retain_d1', label: '次日留存' },
  ] as const;
  const missingSuggested = suggested
    .filter((s) => !mappingValues.includes(s.key))
    .map((s) => s.label);
  if (missingSuggested.length > 0) {
    warnings.push(`未映射字段（可忽略）：${missingSuggested.join('、')}`);
  }

  if (unmapped.length > 0) {
    warnings.push(`未识别列：${unmapped.join('、')}`);
  }

  return warnings;
}

export function importFileFromPath(filePath: string): ImportResult {
  const buffer = fs.readFileSync(filePath);
  return importFileBuffer(path.basename(filePath), buffer);
}

export function importFileBuffer(filename: string, buffer: Buffer): ImportResult {
  const { headers, body } = parseTableBuffer(filename, buffer);
  assertHasBodyRows(body);

  const { mapping, unmapped } = mapHeaders(headers);
  const rows = rowsFromMatrix(headers, body);
  const warnings = buildFieldWarnings(Object.values(mapping), unmapped, rows);

  return { rows, warnings, headers };
}
