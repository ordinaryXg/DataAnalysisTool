import type { DiagnosisResult, SnapshotRow, StrategyTemplate } from '../shared/types';

export {};

type ImportFileSuccess = {
  rows: SnapshotRow[];
  warnings: string[];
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
    };
  }
}
