import { contextBridge, ipcRenderer } from 'electron';
import type { DiagnosisResult, SnapshotRow, StrategyTemplate } from '../shared/types';

export type ImportFileSuccess = {
  rows: SnapshotRow[];
  warnings: string[];
};

export type ImportFileNeedMapping = {
  needMapping: true;
  headers: string[];
  preview: unknown[][];
};

export type ImportFileResult = ImportFileSuccess | ImportFileNeedMapping;

const api = {
  importFile: (): Promise<ImportFileResult | null> => ipcRenderer.invoke('import-file'),
  importFileBuffer: (filename: string, data: ArrayBuffer): Promise<ImportFileResult> =>
    ipcRenderer.invoke('import-file-buffer', { filename, data }),
  diagnose: (rows: SnapshotRow[], templateId: string): Promise<DiagnosisResult[]> =>
    ipcRenderer.invoke('diagnose', rows, templateId),
  listTemplates: (): Promise<StrategyTemplate[]> => ipcRenderer.invoke('list-templates'),
  getActiveTemplateId: (): Promise<string> => ipcRenderer.invoke('get-active-template-id'),
  setActiveTemplateId: (id: string): Promise<void> =>
    ipcRenderer.invoke('set-active-template-id', id),
  saveTemplate: (t: StrategyTemplate): Promise<void> => ipcRenderer.invoke('save-template', t),
  exportResults: (results: DiagnosisResult[]): Promise<string | null> =>
    ipcRenderer.invoke('export-results', results),
};

contextBridge.exposeInMainWorld('api', api);
