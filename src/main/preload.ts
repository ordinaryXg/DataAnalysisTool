import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type {
  AiAnalyzeRequest,
  AiAnalyzeResponse,
  AiAnalyzeStreamEvent,
} from '../shared/ai';
import type { AppSettings } from '../shared/settings';
import type { DiagnosisResult, SnapshotRow, StrategyTemplate } from '../shared/types';
import type {
  CreativeSession,
  CreativeSessionMeta,
} from '../shared/creative-session';
import type { WorkbenchSession, WorkbenchSessionMeta } from '../shared/workbench';

export type ImportFileSuccess = {
  rows: SnapshotRow[];
  warnings: string[];
  sourceFileName?: string;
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
  exportMarkdown: (content: string, defaultFileName?: string): Promise<string | null> =>
    ipcRenderer.invoke('export-markdown', { content, defaultFileName }),
  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke('get-settings'),
  getTagPoolSettings: (): Promise<{
    enabledTagIds: string[];
    customTags: AppSettings['customTags'];
    removedTagIds: string[];
    creativeExportTemplate: string;
  }> => ipcRenderer.invoke('get-tag-pool-settings'),
  saveSettings: (settings: AppSettings): Promise<AppSettings> =>
    ipcRenderer.invoke('save-settings', settings),
  patchSettings: (patch: Partial<AppSettings>): Promise<AppSettings> =>
    ipcRenderer.invoke('patch-settings', patch),
  getAppInfo: (): Promise<{ name: string; version: string; userDataPath: string }> =>
    ipcRenderer.invoke('get-app-info'),
  openUserDataPath: (): Promise<string> => ipcRenderer.invoke('open-user-data-path'),

  listWorkbenches: (): Promise<WorkbenchSessionMeta[]> => ipcRenderer.invoke('list-workbenches'),
  getActiveWorkbenchId: (): Promise<string> => ipcRenderer.invoke('get-active-workbench-id'),
  getWorkbench: (id: string): Promise<WorkbenchSession> => ipcRenderer.invoke('get-workbench', id),
  createWorkbench: (name?: string): Promise<WorkbenchSession> =>
    ipcRenderer.invoke('create-workbench', name),
  deleteWorkbench: (
    id: string,
  ): Promise<{ activeId: string; sessions: WorkbenchSessionMeta[] }> =>
    ipcRenderer.invoke('delete-workbench', id),
  setActiveWorkbenchId: (id: string): Promise<void> =>
    ipcRenderer.invoke('set-active-workbench-id', id),
  saveWorkbenchData: (payload: {
    id: string;
    rows: SnapshotRow[];
    results: DiagnosisResult[];
    sourceFileName?: string;
    templateId?: string;
    name?: string;
  }): Promise<WorkbenchSession> => ipcRenderer.invoke('save-workbench-data', payload),
  renameWorkbench: (id: string, name: string): Promise<WorkbenchSession> =>
    ipcRenderer.invoke('rename-workbench', id, name),

  listCreativeSessions: (): Promise<CreativeSessionMeta[]> =>
    ipcRenderer.invoke('list-creative-sessions'),
  getActiveCreativeSessionId: (): Promise<string> =>
    ipcRenderer.invoke('get-active-creative-session-id'),
  getCreativeSession: (id: string): Promise<CreativeSession> =>
    ipcRenderer.invoke('get-creative-session', id),
  createCreativeSession: (name?: string): Promise<CreativeSession> =>
    ipcRenderer.invoke('create-creative-session', name),
  deleteCreativeSession: (
    id: string,
  ): Promise<{ activeId: string; sessions: CreativeSessionMeta[] }> =>
    ipcRenderer.invoke('delete-creative-session', id),
  setActiveCreativeSessionId: (id: string): Promise<void> =>
    ipcRenderer.invoke('set-active-creative-session-id', id),
  saveCreativeSessionData: (payload: {
    id: string;
    selectedTagIds?: string[];
    script?: CreativeSession['script'];
    markdownText?: string;
    batchSeed?: number;
    editMode?: CreativeSession['editMode'];
    name?: string;
    wizardStep?: number;
    wizardCompleted?: boolean;
  }): Promise<CreativeSession> => ipcRenderer.invoke('save-creative-session-data', payload),
  renameCreativeSession: (id: string, name: string): Promise<CreativeSession> =>
    ipcRenderer.invoke('rename-creative-session', id, name),

  pickCreativeAttachments: (
    sessionId: string,
  ): Promise<
    {
      id: string;
      name: string;
      relPath: string;
      size: number;
      addedAt: string;
    }[]
  > => ipcRenderer.invoke('pick-creative-attachments', sessionId),
  openCreativeAttachment: (sessionId: string, relPath: string): Promise<void> =>
    ipcRenderer.invoke('open-creative-attachment', sessionId, relPath),
  deleteCreativeAttachment: (sessionId: string, relPath: string): Promise<void> =>
    ipcRenderer.invoke('delete-creative-attachment', sessionId, relPath),

  pickCreativeRefImage: (
    sessionId: string,
  ): Promise<{
    id: string;
    name: string;
    relPath: string;
    size: number;
    addedAt: string;
  } | null> => ipcRenderer.invoke('pick-creative-ref-image', sessionId),
  importCreativeRefImages: (
    sessionId: string,
    filePaths: string[],
  ): Promise<
    {
      id: string;
      name: string;
      relPath: string;
      size: number;
      addedAt: string;
    }[]
  > => ipcRenderer.invoke('import-creative-ref-images', sessionId, filePaths),
  getCreativeAssetDataUrl: (sessionId: string, relPath: string): Promise<string> =>
    ipcRenderer.invoke('get-creative-asset-data-url', sessionId, relPath),
  deleteCreativeRefImage: (sessionId: string, relPath: string): Promise<void> =>
    ipcRenderer.invoke('delete-creative-ref-image', sessionId, relPath),
  getPathForFile: (file: File): string => webUtils.getPathForFile(file),

  aiAnalyze: (request: AiAnalyzeRequest): Promise<AiAnalyzeResponse> =>
    ipcRenderer.invoke('ai-analyze', request),
  aiGenerateStoryboard: (
    ctx: import('../modules/ai').AiStoryboardContext,
  ): Promise<import('../modules/ai').AiStoryboardResult> =>
    ipcRenderer.invoke('ai-generate-storyboard', ctx),
  onAiStoryboardStream: (
    callback: (event: AiAnalyzeStreamEvent) => void,
  ): (() => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      payload: AiAnalyzeStreamEvent,
    ) => {
      callback(payload);
    };
    ipcRenderer.on('ai-storyboard-stream', listener);
    return () => {
      ipcRenderer.removeListener('ai-storyboard-stream', listener);
    };
  },
  aiGenerateAssetBreakdown: (
    ctx: import('../modules/ai').AiAssetBreakdownContext,
  ): Promise<import('../modules/ai').AiAssetBreakdownResult> =>
    ipcRenderer.invoke('ai-generate-asset-breakdown', ctx),
  onAiAssetBreakdownStream: (
    callback: (event: AiAnalyzeStreamEvent) => void,
  ): (() => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      payload: AiAnalyzeStreamEvent,
    ) => {
      callback(payload);
    };
    ipcRenderer.on('ai-asset-breakdown-stream', listener);
    return () => {
      ipcRenderer.removeListener('ai-asset-breakdown-stream', listener);
    };
  },
  onAiAnalyzeProgress: (
    callback: (info: {
      current: number;
      total: number;
      creative?: string;
      phase: 'start' | 'done' | 'error';
      error?: string;
    }) => void,
  ): (() => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      info: {
        current: number;
        total: number;
        creative?: string;
        phase: 'start' | 'done' | 'error';
        error?: string;
      },
    ) => {
      callback(info);
    };
    ipcRenderer.on('ai-analyze-progress', listener);
    return () => {
      ipcRenderer.removeListener('ai-analyze-progress', listener);
    };
  },
  onAiAnalyzeStream: (callback: (event: AiAnalyzeStreamEvent) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: AiAnalyzeStreamEvent) => {
      callback(payload);
    };
    ipcRenderer.on('ai-analyze-stream', listener);
    return () => {
      ipcRenderer.removeListener('ai-analyze-stream', listener);
    };
  },
};

contextBridge.exposeInMainWorld('api', api);
