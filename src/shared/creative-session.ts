import type { CreativeScriptDoc } from '../modules/creative';

/** 侧栏列表用的轻量元数据 */
export type CreativeSessionMeta = {
  id: string;
  name: string;
  /** 是否已生成脚本 */
  hasScript: boolean;
  conceptName: string;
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

export type CreativeSessionIndex = {
  activeId: string;
  sessions: CreativeSessionMeta[];
};
