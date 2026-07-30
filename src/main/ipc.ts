import { BrowserWindow, dialog, ipcMain } from 'electron';
import { diagnoseRows } from '../core/diagnose';
import type { DiagnosisResult, SnapshotRow, StrategyTemplate } from '../shared/types';
import { exportDiagnosisToXlsx } from './export-results';
import { importFileFromPath } from './import-file';
import { TemplateStore } from './template-store';

const store = new TemplateStore();

function getParentWindow(): BrowserWindow | undefined {
  return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
}

export function registerIpcHandlers(): void {
  store.ensureDefaults();

  ipcMain.handle('import-file', async () => {
    const parent = getParentWindow();
    const result = parent
      ? await dialog.showOpenDialog(parent, {
          title: '导入素材汇总表',
          filters: [
            { name: '表格文件', extensions: ['xlsx', 'xls', 'csv'] },
            { name: '全部文件', extensions: ['*'] },
          ],
          properties: ['openFile'],
        })
      : await dialog.showOpenDialog({
          title: '导入素材汇总表',
          filters: [
            { name: '表格文件', extensions: ['xlsx', 'xls', 'csv'] },
            { name: '全部文件', extensions: ['*'] },
          ],
          properties: ['openFile'],
        });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    const imported = importFileFromPath(result.filePaths[0]);
    if ('needMapping' in imported) {
      // Task 7 MappingModal 消费；MVP 无映射 UI 时可提示：请使用含广告素材列的表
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
  });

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
      // 新 id：强制非内置
      store.save({ ...template, builtin: false });
      return;
    }
    if (existing.builtin) {
      // 内置模板请另存为，避免 IPC 就地覆盖
      throw new Error('内置模板不可直接覆盖，请另存为新模板');
    }
    store.save({ ...template, builtin: false });
  });

  ipcMain.handle(
    'export-results',
    async (_event, results: DiagnosisResult[]): Promise<string | null> => {
      const parent = getParentWindow();
      const result = parent
        ? await dialog.showSaveDialog(parent, {
            title: '导出诊断结果',
            defaultPath: '诊断结果.xlsx',
            filters: [{ name: 'Excel', extensions: ['xlsx'] }],
          })
        : await dialog.showSaveDialog({
            title: '导出诊断结果',
            defaultPath: '诊断结果.xlsx',
            filters: [{ name: 'Excel', extensions: ['xlsx'] }],
          });

      if (result.canceled || !result.filePath) {
        return null;
      }

      exportDiagnosisToXlsx(results, result.filePath);
      return result.filePath;
    },
  );
}
