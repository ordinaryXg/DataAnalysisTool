import { BrowserWindow, dialog, ipcMain, shell, app } from 'electron';
import fs from 'fs';
import path from 'path';
import { analyzeMaterialsWithDeepSeek } from '../modules/ai';
import { diagnoseRows } from '../modules/diagnosis';
import type { AiAnalyzeRequest, AiAnalyzeResponse } from '../shared/ai';
import {
  generateAssetBreakdownWithDeepSeek,
  generateStoryboardWithDeepSeek,
  type AiAssetBreakdownContext,
  type AiAssetBreakdownResult,
  type AiStoryboardContext,
  type AiStoryboardResult,
} from '../modules/ai';
import { assertImportFileAllowed } from '../shared/import-limits';
import type { AppSettings } from '../shared/settings';
import type { DiagnosisResult, SnapshotRow, StrategyTemplate } from '../shared/types';
import type {
  CreativeSession,
  CreativeSessionMeta,
} from '../shared/creative-session';
import type { WorkbenchSession, WorkbenchSessionMeta } from '../shared/workbench';
import { exportDiagnosisToXlsx } from './io/export-results';
import { importFileBuffer, importFileFromPath } from './io/import-file';
import { openDatabase, type AppDatabase } from './db/database';
import { migrateFromJsonIfNeeded } from './db/migrate-from-json';
import {
  deleteCreativeAttachmentFile,
  deleteCreativeRefImageFile,
  importCreativeAttachments,
  importCreativeRefImages,
  readCreativeAssetDataUrl,
  resolveCreativeAttachmentPath,
  type CreativeRefImage,
} from './creative-attachments';
import { REF_IMAGE_EXTENSIONS } from '../modules/creative/ref-image';
import { CreativeSessionStore } from './stores/creative-session-store';
import { SettingsStore } from './stores/settings-store';
import { TemplateStore } from './stores/template-store';
import { WorkbenchStore } from './stores/workbench-store';
import type { CompetitorAttachment } from '../modules/creative';

let db: AppDatabase;
let store: TemplateStore;
let workbenchStore: WorkbenchStore;
let creativeSessionStore: CreativeSessionStore;
let settingsStore: SettingsStore;

function initStores(): void {
  if (db) return;
  const userDataDir = app.getPath('userData');
  db = openDatabase(path.join(userDataDir, 'app.db'));
  migrateFromJsonIfNeeded(db, userDataDir);
  store = new TemplateStore(db);
  workbenchStore = new WorkbenchStore(db);
  creativeSessionStore = new CreativeSessionStore(db);
  settingsStore = new SettingsStore(db);
}

function getParentWindow(): BrowserWindow | undefined {
  return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
}

function toImportResponse(imported: ReturnType<typeof importFileFromPath>) {
  return {
    rows: imported.rows,
    warnings: imported.warnings,
    sourceFileName: undefined as string | undefined,
  };
}

export function registerIpcHandlers(): void {
  initStores();
  store.ensureDefaults();
  workbenchStore.ensureDefaults(store.getActiveId());
  creativeSessionStore.ensureDefaults();
  settingsStore.load();

  ipcMain.handle('get-settings', async (): Promise<AppSettings> => {
    return settingsStore.get();
  });

  ipcMain.handle('get-tag-pool-settings', async () => {
    return settingsStore.getTagPoolSlice();
  });

  ipcMain.handle('save-settings', async (_event, next: AppSettings): Promise<AppSettings> => {
    // store 内统一 merge，避免 IPC 与 store 双重 mergeAppSettings
    const saved = settingsStore.save(next);
    if (saved.defaultTemplateId && store.get(saved.defaultTemplateId)) {
      store.setActiveId(saved.defaultTemplateId);
    }
    return saved;
  });

  ipcMain.handle(
    'patch-settings',
    async (_event, patch: Partial<AppSettings>): Promise<AppSettings> => {
      const saved = settingsStore.patch(patch ?? {});
      if (saved.defaultTemplateId && store.get(saved.defaultTemplateId)) {
        store.setActiveId(saved.defaultTemplateId);
      }
      return saved;
    },
  );

  ipcMain.handle('get-app-info', async () => {
    return {
      name: app.getName(),
      version: app.getVersion(),
      userDataPath: app.getPath('userData'),
    };
  });

  ipcMain.handle('open-user-data-path', async (): Promise<string> => {
    const dir = app.getPath('userData');
    await shell.openPath(dir);
    return dir;
  });

  ipcMain.handle('import-file', async () => {
    const parent = getParentWindow();
    const dialogOpts = {
      title: '导入素材汇总表',
      filters: [
        { name: '表格文件', extensions: ['xlsx', 'xls', 'csv'] },
        { name: '全部文件', extensions: ['*'] },
      ],
      properties: ['openFile' as const],
    };
    const result = parent
      ? await dialog.showOpenDialog(parent, dialogOpts)
      : await dialog.showOpenDialog(dialogOpts);

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    const filePath = result.filePaths[0];
    const stat = fs.statSync(filePath);
    assertImportFileAllowed(filePath, stat.size);

    return {
      ...toImportResponse(importFileFromPath(filePath)),
      sourceFileName: path.basename(filePath),
    };
  });

  ipcMain.handle(
    'import-file-buffer',
    async (_event, payload: { filename: string; data: ArrayBuffer }) => {
      const filename = payload?.filename ?? '';
      const data = payload?.data;
      if (!filename || data == null) {
        throw new Error('无效的导入文件');
      }
      const buffer = Buffer.from(data);
      assertImportFileAllowed(filename, buffer.byteLength);
      return {
        ...toImportResponse(importFileBuffer(filename, buffer)),
        sourceFileName: path.basename(filename),
      };
    },
  );

  ipcMain.handle(
    'diagnose',
    async (_event, rows: SnapshotRow[], templateId: string): Promise<DiagnosisResult[]> => {
      const template = store.get(templateId);
      if (!template) {
        throw new Error(`模板不存在：${templateId}`);
      }
      return diagnoseRows(rows, template);
    },
  );

  ipcMain.handle('list-templates', async (): Promise<StrategyTemplate[]> => {
    return store.list();
  });

  ipcMain.handle('get-active-template-id', async (): Promise<string> => {
    return store.getActiveId();
  });

  ipcMain.handle('set-active-template-id', async (_event, id: string): Promise<void> => {
    store.setActiveId(id);
  });

  ipcMain.handle('save-template', async (_event, template: StrategyTemplate): Promise<void> => {
    const existing = store.get(template.id);
    if (!existing) {
      store.save({ ...template, builtin: false });
      return;
    }
    if (existing.builtin) {
      throw new Error('内置模板不可直接覆盖，请另存为新模板');
    }
    store.save({ ...template, builtin: false });
  });

  ipcMain.handle(
    'export-results',
    async (_event, results: DiagnosisResult[]): Promise<string | null> => {
      const parent = getParentWindow();
      const saveOpts = {
        title: '导出诊断结果',
        defaultPath: '诊断结果.xlsx',
        filters: [{ name: 'Excel', extensions: ['xlsx'] }],
      };
      const result = parent
        ? await dialog.showSaveDialog(parent, saveOpts)
        : await dialog.showSaveDialog(saveOpts);

      if (result.canceled || !result.filePath) {
        return null;
      }

      exportDiagnosisToXlsx(results, result.filePath);
      return result.filePath;
    },
  );

  ipcMain.handle(
    'export-markdown',
    async (
      _event,
      payload: { content: string; defaultFileName?: string },
    ): Promise<string | null> => {
      const parent = getParentWindow();
      const rawName = (payload.defaultFileName || '策划脚本').replace(/[<>:"/\\|?*]/g, '_');
      const defaultPath = rawName.toLowerCase().endsWith('.md') ? rawName : `${rawName}.md`;
      const saveOpts = {
        title: '导出 Markdown 文档',
        defaultPath,
        filters: [{ name: 'Markdown', extensions: ['md'] }],
      };
      const result = parent
        ? await dialog.showSaveDialog(parent, saveOpts)
        : await dialog.showSaveDialog(saveOpts);

      if (result.canceled || !result.filePath) {
        return null;
      }

      const dest = result.filePath.toLowerCase().endsWith('.md')
        ? result.filePath
        : `${result.filePath}.md`;
      fs.writeFileSync(dest, payload.content ?? '', 'utf8');
      return dest;
    },
  );

  ipcMain.handle('list-workbenches', async (): Promise<WorkbenchSessionMeta[]> => {
    return workbenchStore.list();
  });

  ipcMain.handle('get-active-workbench-id', async (): Promise<string> => {
    return workbenchStore.getActiveId();
  });

  ipcMain.handle('get-workbench', async (_event, id: string): Promise<WorkbenchSession> => {
    return workbenchStore.get(id);
  });

  ipcMain.handle(
    'create-workbench',
    async (_event, name?: string): Promise<WorkbenchSession> => {
      return workbenchStore.create(name, store.getActiveId());
    },
  );

  ipcMain.handle('delete-workbench', async (_event, id: string) => {
    return workbenchStore.remove(id);
  });

  ipcMain.handle('set-active-workbench-id', async (_event, id: string): Promise<void> => {
    workbenchStore.setActiveId(id);
  });

  ipcMain.handle(
    'save-workbench-data',
    async (
      _event,
      payload: {
        id: string;
        rows: SnapshotRow[];
        results: DiagnosisResult[];
        sourceFileName?: string;
        templateId?: string;
        name?: string;
      },
    ): Promise<WorkbenchSession> => {
      return workbenchStore.updateData(payload.id, payload);
    },
  );

  ipcMain.handle(
    'rename-workbench',
    async (_event, id: string, name: string): Promise<WorkbenchSession> => {
      return workbenchStore.rename(id, name);
    },
  );

  ipcMain.handle('list-creative-sessions', async (): Promise<CreativeSessionMeta[]> => {
    return creativeSessionStore.list();
  });

  ipcMain.handle('get-active-creative-session-id', async (): Promise<string> => {
    return creativeSessionStore.getActiveId();
  });

  ipcMain.handle(
    'get-creative-session',
    async (_event, id: string): Promise<CreativeSession> => {
      return creativeSessionStore.get(id);
    },
  );

  ipcMain.handle(
    'create-creative-session',
    async (_event, name?: string): Promise<CreativeSession> => {
      return creativeSessionStore.create(name);
    },
  );

  ipcMain.handle('delete-creative-session', async (_event, id: string) => {
    return creativeSessionStore.remove(id);
  });

  ipcMain.handle(
    'set-active-creative-session-id',
    async (_event, id: string): Promise<void> => {
      creativeSessionStore.setActiveId(id);
    },
  );

  ipcMain.handle(
    'save-creative-session-data',
    async (
      _event,
      payload: {
        id: string;
        selectedTagIds?: string[];
        script?: CreativeSession['script'];
        markdownText?: string;
        batchSeed?: number;
        editMode?: CreativeSession['editMode'];
        name?: string;
        wizardStep?: number;
        wizardCompleted?: boolean;
      },
    ): Promise<CreativeSession> => {
      const { id, ...rest } = payload;
      return creativeSessionStore.updateData(id, rest);
    },
  );

  ipcMain.handle(
    'rename-creative-session',
    async (_event, id: string, name: string): Promise<CreativeSession> => {
      return creativeSessionStore.rename(id, name);
    },
  );

  ipcMain.handle(
    'pick-creative-attachments',
    async (_event, sessionId: string): Promise<CompetitorAttachment[]> => {
      const parent = getParentWindow();
      const dialogOpts = {
        title: '添加参考竞品附件',
        properties: ['openFile' as const, 'multiSelections' as const],
        filters: [
          {
            name: '常用参考',
            extensions: [
              'html',
              'htm',
              'mp4',
              'mov',
              'webm',
              'mkv',
              'avi',
              'pdf',
              'doc',
              'docx',
              'xls',
              'xlsx',
              'ppt',
              'pptx',
              'txt',
              'md',
              'png',
              'jpg',
              'jpeg',
              'gif',
              'webp',
              'zip',
            ],
          },
          { name: '全部文件', extensions: ['*'] },
        ],
      };
      const result = parent
        ? await dialog.showOpenDialog(parent, dialogOpts)
        : await dialog.showOpenDialog(dialogOpts);
      if (result.canceled || !result.filePaths.length) return [];
      return importCreativeAttachments(sessionId, result.filePaths);
    },
  );

  ipcMain.handle(
    'open-creative-attachment',
    async (_event, sessionId: string, relPath: string): Promise<void> => {
      const abs = resolveCreativeAttachmentPath(sessionId, relPath);
      const err = await shell.openPath(abs);
      if (err) throw new Error(err);
    },
  );

  ipcMain.handle(
    'delete-creative-attachment',
    async (_event, sessionId: string, relPath: string): Promise<void> => {
      deleteCreativeAttachmentFile(sessionId, relPath);
    },
  );

  ipcMain.handle(
    'pick-creative-ref-image',
    async (_event, sessionId: string): Promise<CreativeRefImage | null> => {
      const parent = getParentWindow();
      const dialogOpts = {
        title: '选择参考图',
        properties: ['openFile' as const],
        filters: [
          {
            name: '图片',
            extensions: [...REF_IMAGE_EXTENSIONS],
          },
        ],
      };
      const result = parent
        ? await dialog.showOpenDialog(parent, dialogOpts)
        : await dialog.showOpenDialog(dialogOpts);
      if (result.canceled || !result.filePaths.length) return null;
      const imported = importCreativeRefImages(sessionId, result.filePaths.slice(0, 1));
      return imported[0] ?? null;
    },
  );

  ipcMain.handle(
    'import-creative-ref-images',
    async (
      _event,
      sessionId: string,
      filePaths: string[],
    ): Promise<CreativeRefImage[]> => {
      return importCreativeRefImages(sessionId, filePaths ?? []);
    },
  );

  ipcMain.handle(
    'get-creative-asset-data-url',
    async (_event, sessionId: string, relPath: string): Promise<string> => {
      return readCreativeAssetDataUrl(sessionId, relPath);
    },
  );

  ipcMain.handle(
    'delete-creative-ref-image',
    async (_event, sessionId: string, relPath: string): Promise<void> => {
      deleteCreativeRefImageFile(sessionId, relPath);
    },
  );

  ipcMain.handle(
    'ai-analyze',
    async (event, request: AiAnalyzeRequest): Promise<AiAnalyzeResponse> => {
      const settings = settingsStore.get();
      if (settings.aiProvider !== 'deepseek') {
        throw new Error('当前仅支持 DeepSeek 接口');
      }
      if (!settings.aiApiKey?.trim()) {
        throw new Error('未配置 DeepSeek API Key，请先在「设置 → AI 接口」中填写并点击保存');
      }
      if (!request?.results?.length) {
        throw new Error('没有可分析的素材');
      }
      console.log(
        `[ai-analyze] mode=${request.mode ?? 'single'} model=${settings.aiModel} effort=${settings.aiReasoningEffort} items=${request.results.length}`,
      );
      return analyzeMaterialsWithDeepSeek(request, {
        apiKey: settings.aiApiKey,
        baseUrl: settings.aiBaseUrl,
        model: settings.aiModel,
        reasoningEffort: settings.aiReasoningEffort,
        promptOverrides: settings.aiRolePrompts,
        onProgress: (info) => {
          if (!event.sender.isDestroyed()) {
            event.sender.send('ai-analyze-progress', info);
          }
        },
        onStream: (chunk) => {
          if (!event.sender.isDestroyed()) {
            event.sender.send('ai-analyze-stream', chunk);
          }
        },
      });
    },
  );

  ipcMain.handle(
    'ai-generate-storyboard',
    async (event, ctx: AiStoryboardContext): Promise<AiStoryboardResult> => {
      const settings = settingsStore.get();
      if (settings.aiProvider !== 'deepseek') {
        throw new Error('当前仅支持 DeepSeek 接口');
      }
      if (!settings.aiApiKey?.trim()) {
        throw new Error('未配置 DeepSeek API Key，请先在「设置 → AI 接口」中填写并点击保存');
      }
      if (!ctx || typeof ctx !== 'object') {
        throw new Error('无效的分镜生成上下文');
      }
      console.log(
        `[ai-generate-storyboard] model=${settings.aiModel} concept=${ctx.conceptName ?? ''}`,
      );
      try {
        return await generateStoryboardWithDeepSeek(ctx, {
          apiKey: settings.aiApiKey,
          baseUrl: settings.aiBaseUrl,
          model: settings.aiModel,
          reasoningEffort: settings.aiReasoningEffort,
          promptOverrides: settings.aiRolePrompts,
          onStream: (chunk) => {
            if (!event.sender.isDestroyed()) {
              event.sender.send('ai-storyboard-stream', chunk);
            }
          },
        });
      } catch (err) {
        if (!event.sender.isDestroyed()) {
          event.sender.send('ai-storyboard-stream', {
            phase: 'error',
            error: err instanceof Error ? err.message : String(err),
          });
        }
        throw err;
      }
    },
  );

  ipcMain.handle(
    'ai-generate-asset-breakdown',
    async (event, ctx: AiAssetBreakdownContext): Promise<AiAssetBreakdownResult> => {
      const settings = settingsStore.get();
      if (settings.aiProvider !== 'deepseek') {
        throw new Error('当前仅支持 DeepSeek 接口');
      }
      if (!settings.aiApiKey?.trim()) {
        throw new Error('未配置 DeepSeek API Key，请先在「设置 → AI 接口」中填写并点击保存');
      }
      if (!ctx || typeof ctx !== 'object') {
        throw new Error('无效的资产拆解上下文');
      }
      console.log(
        `[ai-generate-asset-breakdown] model=${settings.aiModel} concept=${ctx.conceptName ?? ''}`,
      );
      try {
        return await generateAssetBreakdownWithDeepSeek(ctx, {
          apiKey: settings.aiApiKey,
          baseUrl: settings.aiBaseUrl,
          model: settings.aiModel,
          reasoningEffort: settings.aiReasoningEffort,
          promptOverrides: settings.aiRolePrompts,
          onStream: (chunk) => {
            if (!event.sender.isDestroyed()) {
              event.sender.send('ai-asset-breakdown-stream', chunk);
            }
          },
        });
      } catch (err) {
        if (!event.sender.isDestroyed()) {
          event.sender.send('ai-asset-breakdown-stream', {
            phase: 'error',
            error: err instanceof Error ? err.message : String(err),
          });
        }
        throw err;
      }
    },
  );
}
