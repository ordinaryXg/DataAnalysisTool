import type { DiagnosisResult } from './types';

/** 当前仅接入 DeepSeek */
export type AiProvider = 'deepseek';

/** 职能角色：单轮分析，无多轮对话 */
export type AiRoleId = 'ua_placement' | 'creative_planner';

/** DeepSeek V4 思考强度；产品默认 MAX */
export type AiReasoningEffort = 'high' | 'max';

export const AI_ROLE_OPTIONS: { value: AiRoleId; label: string; desc: string }[] = [
  {
    value: 'ua_placement',
    label: '发行投放',
    desc: '从买量与投放效率视角给出汰换与预算建议',
  },
  {
    value: 'creative_planner',
    label: '创意策划',
    desc: '从创意表现与脚本迭代视角给出改版方向',
  },
];

export const DEEPSEEK_DEFAULT_BASE_URL = 'https://api.deepseek.com';
export const DEEPSEEK_DEFAULT_MODEL = 'deepseek-v4-flash';

/** 整表明细抽样上限（聚合统计仍用全量） */
export const PORTFOLIO_DETAIL_MAX = 80;

/** 分析模式：单条 vs 整表组合 */
export type AiAnalyzeMode = 'single' | 'portfolio';

/** 角色 system prompt：单条 / 全体各一套 */
export type AiRolePromptPair = {
  single: string;
  portfolio: string;
};

/** 用户自定义角色 prompt（空串表示使用内置默认） */
export type AiRolePromptOverrides = Partial<Record<AiRoleId, AiRolePromptPair>>;

/** 流式增量（主进程 → 渲染进程） */
export type AiAnalyzeStreamEvent = {
  /** 正文增量 */
  deltaText?: string;
  /** 思考过程增量 */
  deltaReasoning?: string;
  phase: 'reasoning' | 'content' | 'done' | 'error';
  error?: string;
  model?: string;
};

export type AiAnalyzeRequest = {
  /** 一条或多条诊断结果；批量时按序分析 */
  results: DiagnosisResult[];
  role: AiRoleId;
  /** 当前策略模板名，可选上下文 */
  templateName?: string;
  /** 默认 single；全体分析传 portfolio */
  mode?: AiAnalyzeMode;
};

export type AiAnalyzeItemResult = {
  index: number;
  creative?: string;
  project?: string;
  channel?: string;
  platform?: string;
  /** 模型最终回复 */
  text: string;
  /** 思考链（若接口返回） */
  reasoningContent?: string;
  error?: string;
};

export type AiAnalyzeResponse = {
  role: AiRoleId;
  model: string;
  items: AiAnalyzeItemResult[];
};

/** 单条素材上持久化的 AI 分析结论 */
export type AiInsightRecord = {
  role: AiRoleId;
  text: string;
  reasoningContent?: string;
  model: string;
  analyzedAt: string;
};

export function isAiRoleId(v: unknown): v is AiRoleId {
  return v === 'ua_placement' || v === 'creative_planner';
}

export function isAiReasoningEffort(v: unknown): v is AiReasoningEffort {
  return v === 'high' || v === 'max';
}
