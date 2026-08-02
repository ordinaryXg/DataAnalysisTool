import type { AiAnalyzeRequest, AiAnalyzeResponse } from '../shared/ai';
import type { AppSettings } from '../shared/settings';
import type { DiagnosisResult, SnapshotRow, StrategyTemplate } from '../shared/types';
import type {
  CreativeSession,
  CreativeSessionMeta,
} from '../shared/creative-session';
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
      getTagPoolSettings(): Promise<{
        enabledTagIds: string[];
        customTags: AppSettings['customTags'];
        removedTagIds: string[];
        creativeExportTemplate: string;
      }>;
      saveSettings(settings: AppSettings): Promise<AppSettings>;
      patchSettings(patch: Partial<AppSettings>): Promise<AppSettings>;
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
      listCreativeSessions(): Promise<CreativeSessionMeta[]>;
      getActiveCreativeSessionId(): Promise<string>;
      getCreativeSession(id: string): Promise<CreativeSession>;
      createCreativeSession(name?: string): Promise<CreativeSession>;
      deleteCreativeSession(
        id: string,
      ): Promise<{ activeId: string; sessions: CreativeSessionMeta[] }>;
      setActiveCreativeSessionId(id: string): Promise<void>;
      saveCreativeSessionData(payload: {
        id: string;
        selectedTagIds?: string[];
        script?: CreativeSession['script'];
        markdownText?: string;
        batchSeed?: number;
        editMode?: CreativeSession['editMode'];
        name?: string;
        wizardStep?: number;
        wizardCompleted?: boolean;
      }): Promise<CreativeSession>;
      renameCreativeSession(id: string, name: string): Promise<CreativeSession>;
      pickCreativeAttachments(sessionId: string): Promise<
        {
          id: string;
          name: string;
          relPath: string;
          size: number;
          addedAt: string;
        }[]
      >;
      openCreativeAttachment(sessionId: string, relPath: string): Promise<void>;
      deleteCreativeAttachment(sessionId: string, relPath: string): Promise<void>;
      pickCreativeRefImage(sessionId: string): Promise<{
        id: string;
        name: string;
        relPath: string;
        size: number;
        addedAt: string;
      } | null>;
      importCreativeRefImages(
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
      >;
      getCreativeAssetDataUrl(sessionId: string, relPath: string): Promise<string>;
      deleteCreativeRefImage(sessionId: string, relPath: string): Promise<void>;
      getPathForFile(file: File): string;
      aiAnalyze(request: AiAnalyzeRequest): Promise<AiAnalyzeResponse>;
      aiGenerateStoryboard(
        ctx: import('../modules/ai').AiStoryboardContext,
      ): Promise<import('../modules/ai').AiStoryboardResult>;
      onAiStoryboardStream(
        callback: (event: import('../shared/ai').AiAnalyzeStreamEvent) => void,
      ): () => void;
      aiGenerateAssetBreakdown(
        ctx: import('../modules/ai').AiAssetBreakdownContext,
      ): Promise<import('../modules/ai').AiAssetBreakdownResult>;
      onAiAssetBreakdownStream(
        callback: (event: import('../shared/ai').AiAnalyzeStreamEvent) => void,
      ): () => void;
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
