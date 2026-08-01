import type { CreativeScriptDoc } from '../modules/creative';

/** 侧栏列表用的轻量元数据 */
export type CreativeSessionMeta = {
  id: string;
  name: string;
  /** 是否已生成脚本 */
  hasScript: boolean;
  conceptName: string;
  /**
   * 是否已点「保存完成」进入完整文档页。
   * false 时即使有脚本也应回到分步向导（并恢复 wizardStep）。
   */
  wizardCompleted: boolean;
  /** 分步向导当前步 0–5（列表展示/恢复用） */
  wizardStep: number;
  createdAt: string;
  updatedAt: string;
};

/** 完整创意会话（本地持久化） */
export type CreativeSession = CreativeSessionMeta & {
  /** 创意定位：各标签池维度多选 id */
  selectedTagIds: string[];
  script: CreativeScriptDoc | null;
  markdownText: string;
  batchSeed: number;
  editMode: 'form' | 'markdown';
};

/** 打开创意时应进入的路由 */
export function creativeSessionRoute(meta: Pick<CreativeSessionMeta, 'hasScript' | 'wizardCompleted'>): string {
  if (meta.hasScript && meta.wizardCompleted) return '/creative-gen/result';
  return '/creative-gen';
}

export function clampWizardStep(step: unknown): number {
  const n = typeof step === 'number' && Number.isFinite(step) ? Math.floor(step) : 0;
  return Math.min(5, Math.max(0, n));
}

export type CreativeSessionIndex = {
  activeId: string;
  sessions: CreativeSessionMeta[];
};
