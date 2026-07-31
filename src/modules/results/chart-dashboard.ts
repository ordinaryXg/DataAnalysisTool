import {
  BOARD_ACTION_ORDER,
  UNLABELED_COLUMN,
  computeActionDistribution,
  type ActionDistributionItem,
} from './result-views';
import { ACTION_LABELS } from '../../shared/schema';
import type { ActionCode, DiagnosisResult } from '../../shared/types';

export type ChannelActionPoint = {
  channel: string;
  total: number;
} & Record<ActionCode, number>;

export type ProjectActionStack = {
  project: string;
  total: number;
} & Record<ActionCode, number>;

/** 甘特泳道：每条素材一条，用置信度作条长，动作用色区分。 */
export type GanttLane = {
  id: string;
  name: string;
  project: string;
  channel: string;
  action: ActionCode;
  actionLabel: string;
  confidence: number;
  start: number;
  end: number;
};

const ACTION_COLORS: Record<ActionCode, string> = {
  scale_up: '#52c41a',
  watch: '#1677ff',
  pause: '#ff4d4f',
  replace: '#fa8c16',
  undetermined: '#8c8c8c',
};

export function getActionColor(action: ActionCode): string {
  return ACTION_COLORS[action];
}

function emptyActionCounts(): Record<ActionCode, number> {
  return {
    scale_up: 0,
    watch: 0,
    pause: 0,
    replace: 0,
    undetermined: 0,
  };
}

function dimLabel(value: string | undefined): string {
  const v = value?.trim();
  return v ? v : UNLABELED_COLUMN;
}

/** 饼图数据：动作分布（仅 count>0，或全量含 0 由调用方过滤）。 */
export function buildPieData(results: DiagnosisResult[]): ActionDistributionItem[] {
  return computeActionDistribution(results);
}

/** 折线：各渠道下五种动作数量。 */
export function buildChannelActionSeries(results: DiagnosisResult[]): ChannelActionPoint[] {
  const map = new Map<string, ChannelActionPoint>();
  for (const r of results) {
    const channel = dimLabel(r.row.channel);
    let row = map.get(channel);
    if (!row) {
      row = { channel, total: 0, ...emptyActionCounts() };
      map.set(channel, row);
    }
    row[r.action] += 1;
    row.total += 1;
  }
  return [...map.values()].sort((a, b) => {
    if (a.channel === UNLABELED_COLUMN) return 1;
    if (b.channel === UNLABELED_COLUMN) return -1;
    return b.total - a.total || a.channel.localeCompare(b.channel, 'zh-CN');
  });
}

/** 堆叠条（项目 × 动作）— 组合看板中的项目对比。 */
export function buildProjectActionStacks(results: DiagnosisResult[]): ProjectActionStack[] {
  const map = new Map<string, ProjectActionStack>();
  for (const r of results) {
    const project = dimLabel(r.row.project);
    let row = map.get(project);
    if (!row) {
      row = { project, total: 0, ...emptyActionCounts() };
      map.set(project, row);
    }
    row[r.action] += 1;
    row.total += 1;
  }
  return [...map.values()].sort((a, b) => {
    if (a.project === UNLABELED_COLUMN) return 1;
    if (b.project === UNLABELED_COLUMN) return -1;
    return b.total - a.total || a.project.localeCompare(b.project, 'zh-CN');
  });
}

/**
 * 甘特式泳道：按置信度排序取前 limit 条。
 * start=0，end=confidence，便于横向条形展示「诊断把握」。
 */
export function buildGanttLanes(results: DiagnosisResult[], limit = 24): GanttLane[] {
  const sorted = [...results].sort((a, b) => b.confidence - a.confidence);
  return sorted.slice(0, limit).map((r, idx) => {
    const name = r.row.creative?.trim() || `素材#${idx + 1}`;
    return {
      id: `${idx}-${name}`,
      name,
      project: dimLabel(r.row.project),
      channel: dimLabel(r.row.channel),
      action: r.action,
      actionLabel: ACTION_LABELS[r.action],
      confidence: r.confidence,
      start: 0,
      end: Math.max(0, Math.min(100, r.confidence)),
    };
  });
}

export { BOARD_ACTION_ORDER, ACTION_LABELS };
