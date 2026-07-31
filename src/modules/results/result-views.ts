import { ACTION_LABELS } from '../../shared/schema';
import type { ActionCode, DiagnosisResult } from '../../shared/types';

export type BoardDimension = 'action' | 'channel' | 'project';

export const BOARD_ACTION_ORDER: ActionCode[] = [
  'scale_up',
  'watch',
  'pause',
  'replace',
  'undetermined',
];

export const UNLABELED_COLUMN = '未标注';

export type ActionDistributionItem = {
  action: ActionCode;
  label: string;
  count: number;
  /** 0–100，total=0 时为 0 */
  percent: number;
};

export type BoardColumn = {
  key: string;
  title: string;
  items: DiagnosisResult[];
};

/** 基于全量结果计算动作分布（不受列表筛选影响）。 */
export function computeActionDistribution(
  results: DiagnosisResult[],
): ActionDistributionItem[] {
  const total = results.length;
  const counts = new Map<ActionCode, number>();
  for (const code of BOARD_ACTION_ORDER) counts.set(code, 0);
  for (const r of results) {
    counts.set(r.action, (counts.get(r.action) ?? 0) + 1);
  }
  return BOARD_ACTION_ORDER.map((action) => {
    const count = counts.get(action) ?? 0;
    return {
      action,
      label: ACTION_LABELS[action],
      count,
      percent: total === 0 ? 0 : Math.round((count / total) * 1000) / 10,
    };
  });
}

function dimensionValue(row: DiagnosisResult, dimension: BoardDimension): string {
  if (dimension === 'action') return row.action;
  if (dimension === 'channel') {
    const v = row.row.channel?.trim();
    return v ? v : UNLABELED_COLUMN;
  }
  const v = row.row.project?.trim();
  return v ? v : UNLABELED_COLUMN;
}

function columnTitle(dimension: BoardDimension, key: string): string {
  if (dimension === 'action') {
    return ACTION_LABELS[key as ActionCode] ?? key;
  }
  return key;
}

/** 按看板维度分列；动作固定五列顺序，渠道/项目按 locale 排序，「未标注」置末。 */
export function groupResultsByDimension(
  results: DiagnosisResult[],
  dimension: BoardDimension,
): BoardColumn[] {
  if (dimension === 'action') {
    const map = new Map<ActionCode, DiagnosisResult[]>();
    for (const code of BOARD_ACTION_ORDER) map.set(code, []);
    for (const r of results) {
      const list = map.get(r.action) ?? map.get('undetermined')!;
      list.push(r);
    }
    return BOARD_ACTION_ORDER.map((code) => ({
      key: code,
      title: ACTION_LABELS[code],
      items: map.get(code) ?? [],
    }));
  }

  const map = new Map<string, DiagnosisResult[]>();
  for (const r of results) {
    const key = dimensionValue(r, dimension);
    const list = map.get(key);
    if (list) list.push(r);
    else map.set(key, [r]);
  }

  const keys = [...map.keys()].sort((a, b) => {
    if (a === UNLABELED_COLUMN) return 1;
    if (b === UNLABELED_COLUMN) return -1;
    return a.localeCompare(b, 'zh-CN');
  });

  return keys.map((key) => ({
    key,
    title: columnTitle(dimension, key),
    items: map.get(key) ?? [],
  }));
}
