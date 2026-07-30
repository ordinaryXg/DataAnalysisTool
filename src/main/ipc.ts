import { BrowserWindow, dialog, ipcMain } from 'electron';
import fs from 'fs';
import { diagnoseRows } from '../core/diagnose';
import { assertImportFileAllowed } from '../shared/import-limits';
import type { DiagnosisResult, SnapshotRow, StrategyTemplate } from '../shared/types';
import { exportDiagnosisToXlsx } from './export-results';
import { importFileBuffer, importFileFromPath } from './import-file';
import { TemplateStore } from './template-store';

const store = new TemplateStore();

function getParentWindow(): BrowserWindow | undefined {
  return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
}

function toImportResponse(imported: ReturnType<typeof importFileFromPath>) {
  if ('needMapping' in imported) {
    return {
      needMapping: true as const,
      headers: imported.headers,
      preview: imported.preview,
    };
  }
  return {
    rows: imported.rows,
    warnings: imported.warnings,
  };
}

export function registerIpcHandlers(): void {
  store.ensureDefaults();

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

    return toImportResponse(importFileFromPath(filePath));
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
      return toImportResponse(importFileBuffer(filename, buffer));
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
}
