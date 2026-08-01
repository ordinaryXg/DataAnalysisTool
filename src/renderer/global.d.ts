import type { AiAnalyzeRequest, AiAnalyzeResponse } from '../shared/ai';
import type { AppSettings } from '../shared/settings';
import type { DiagnosisResult, SnapshotRow, StrategyTemplate } from '../shared/types';
import type { WorkbenchSession, WorkbenchSessionMeta } from '../shared/workbench';

export {};

type ImportFileSuccess = {
  rows: SnapshotRow[];
  warnings: string[];
  sourceFileName?: string;
};

type ImportFileNeedMapping = {
  needMapping: true;
  headers: string[];
  preview: unknown[][];
};

type ImportFileResult = ImportFileSuccess | ImportFileNeedMapping;

declare global {
  interface Window {
    api: {
      importFile(): Promise<ImportFileResult | null>;
      importFileBuffer(filename: string, data: ArrayBuffer): Promise<ImportFileResult>;
      diagnose(rows: SnapshotRow[], templateId: string): Promise<DiagnosisResult[]>;
      listTemplates(): Promise<StrategyTemplate[]>;
      getActiveTemplateId(): Promise<string>;
      setActiveTemplateId(id: string): Promise<void>;
      saveTemplate(t: StrategyTemplate): Promise<void>;
      exportResults(results: DiagnosisResult[]): Promise<string | null>;
      exportMarkdown(content: string, defaultFileName?: string): Promise<string | null>;
      getSettings(): Promise<AppSettings>;
      saveSettings(settings: AppSettings): Promise<AppSettings>;
      getAppInfo(): Promise<{ name: string; version: string; userDataPath: string }>;
      openUserDataPath(): Promise<string>;
      listWorkbenches(): Promise<WorkbenchSessionMeta[]>;
      getActiveWorkbenchId(): Promise<string>;
      getWorkbench(id: string): Promise<WorkbenchSession>;
      createWorkbench(name?: string): Promise<WorkbenchSession>;
      deleteWorkbench(
        id: string,
      ): Promise<{ activeId: string; sessions: WorkbenchSessionMeta[] }>;
      setActiveWorkbenchId(id: string): Promise<void>;
      saveWorkbenchData(payload: {
        id: string;
        rows: SnapshotRow[];
        results: DiagnosisResult[];
        sourceFileName?: string;
        templateId?: string;
        name?: string;
      }): Promise<WorkbenchSession>;
      renameWorkbench(id: string, name: string): Promise<WorkbenchSession>;
      aiAnalyze(request: AiAnalyzeRequest): Promise<AiAnalyzeResponse>;
      onAiAnalyzeProgress(
        callback: (info: {
          current: number;
          total: number;
          creative?: string;
          phase: 'start' | 'done' | 'error';
          error?: string;
        }) => void,
      ): () => void;
      onAiAnalyzeStream(callback: (event: import('../shared/ai').AiAnalyzeStreamEvent) => void): () => void;
    };
  }
}
