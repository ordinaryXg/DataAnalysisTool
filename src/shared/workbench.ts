import type { DiagnosisResult, SnapshotRow } from './types';

/** 侧栏列表用的轻量元数据（不含 rows/results） */
export type WorkbenchSessionMeta = {
  id: string;
  name: string;
  /** 最近一次导入的文件名，未导入为空 */
  sourceFileName: string;
  templateId: string;
  rowCount: number;
  createdAt: string;
  updatedAt: string;
};

/** 完整子工作台（本地持久化） */
export type WorkbenchSession = WorkbenchSessionMeta & {
  rows: SnapshotRow[];
  results: DiagnosisResult[];
};

export type WorkbenchIndex = {
  activeId: string;
  sessions: WorkbenchSessionMeta[];
};
