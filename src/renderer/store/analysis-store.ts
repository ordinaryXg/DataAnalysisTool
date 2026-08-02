import { message } from 'antd';
import { create } from 'zustand';
import { assertImportFileAllowed } from '../../shared/import-limits';
import type { AiInsightRecord } from '../../shared/ai';
import type { AppSettings } from '../../shared/settings';
import type { ActionCode, DiagnosisResult, SnapshotRow, StrategyTemplate } from '../../shared/types';
import type { WorkbenchSession, WorkbenchSessionMeta } from '../../shared/workbench';

function isNeedMapping(
  result: Awaited<ReturnType<typeof window.api.importFile>>,
): result is { needMapping: true; headers: string[]; preview: unknown[][] } {
  return result != null && 'needMapping' in result && result.needMapping === true;
}

export type ActionFilter = ActionCode | 'all';
export type ResultsViewMode = 'list' | 'board';

type AnalysisState = {
  workbenches: WorkbenchSessionMeta[];
  activeWorkbenchId: string;
  workbenchName: string;
  sourceFileName: string;
  rows: SnapshotRow[];
  results: DiagnosisResult[];
  templates: StrategyTemplate[];
  activeTemplateId: string;
  loading: boolean;
  error: string | null;
  actionFilter: ActionFilter;
  viewMode: ResultsViewMode;
  pageSize: 10 | 20 | 50 | 100;
  bootstrap: () => Promise<void>;
  loadTemplates: () => Promise<void>;
  /** 模板页保存后同步到工作台下拉，并设为当前选用（有数据则重分析） */
  applySavedTemplate: (templateId: string) => Promise<void>;
  setActiveTemplate: (id: string) => Promise<void>;
  switchWorkbench: (id: string) => Promise<void>;
  createWorkbench: () => Promise<void>;
  deleteWorkbench: (id: string) => Promise<void>;
  importAndAnalyze: () => Promise<void>;
  importDroppedFile: (file: File) => Promise<void>;
  reAnalyze: () => Promise<void>;
  export: () => Promise<void>;
  setActionFilter: (filter: ActionFilter) => void;
  setViewMode: (mode: ResultsViewMode) => void;
  setPageSize: (size: 10 | 20 | 50 | 100) => void;
  applySettingsPrefs: (settings: AppSettings) => void;
  drillToListByAction: (action: ActionCode) => void;
  /** 将单条 AI 结论合并进 results[index] 并持久化 */
  saveAiInsight: (index: number, insight: AiInsightRecord) => Promise<void>;
};

function applySessionToState(
  session: WorkbenchSession,
  set: (partial: Partial<AnalysisState>) => void,
  extra?: Partial<AnalysisState>,
): void {
  set({
    activeWorkbenchId: session.id,
    workbenchName: session.name,
    sourceFileName: session.sourceFileName,
    rows: session.rows,
    results: session.results,
    actionFilter: 'all',
    error: null,
    ...extra,
  });
}

async function persistCurrentData(
  get: () => AnalysisState,
  set: (partial: Partial<AnalysisState>) => void,
  patch: {
    rows: SnapshotRow[];
    results: DiagnosisResult[];
    sourceFileName?: string;
    templateId?: string;
    name?: string;
  },
): Promise<void> {
  const { activeWorkbenchId } = get();
  if (!activeWorkbenchId) return;
  const saved = await window.api.saveWorkbenchData({
    id: activeWorkbenchId,
    ...patch,
  });
  const list = await window.api.listWorkbenches();
  set({
    workbenches: list,
    workbenchName: saved.name,
    sourceFileName: saved.sourceFileName,
    rows: saved.rows,
    results: saved.results,
  });
}

async function applyImportResult(
  imported: Awaited<ReturnType<typeof window.api.importFile>>,
  fallbackFileName: string,
  get: () => AnalysisState,
  set: (partial: Partial<AnalysisState>) => void,
): Promise<void> {
  if (imported == null) {
    return;
  }
  if (isNeedMapping(imported)) {
    message.warning('缺少字段「广告素材」，请检查表头后重试或换一份可识别列的表');
    set({ error: null });
    return;
  }

  const { activeTemplateId, workbenchName, sourceFileName: prevName } = get();
  if (!activeTemplateId) {
    throw new Error('尚未选择策略模板');
  }

  const sourceFileName =
    ('sourceFileName' in imported && imported.sourceFileName) || fallbackFileName || 'imported.xlsx';

  const results = await window.api.diagnose(imported.rows, activeTemplateId);
  if (imported.warnings.length > 0) {
    message.warning(imported.warnings.join('；'), 6);
  }

  const baseName = sourceFileName.replace(/\.[^.]+$/, '');
  const shouldRename =
    !prevName && (workbenchName.startsWith('工作台') || workbenchName === '未命名工作台');

  await persistCurrentData(get, set, {
    rows: imported.rows,
    results,
    sourceFileName,
    templateId: activeTemplateId,
    name: shouldRename && baseName ? baseName : undefined,
  });
  message.success(`已分析并保存 ${results.length} 条素材`);
}

export const useAnalysisStore = create<AnalysisState>((set, get) => ({
  workbenches: [],
  activeWorkbenchId: '',
  workbenchName: '',
  sourceFileName: '',
  rows: [],
  results: [],
  templates: [],
  activeTemplateId: '',
  loading: false,
  error: null,
  actionFilter: 'all',
  viewMode: 'list',
  pageSize: 20,

  bootstrap: async () => {
    set({ loading: true, error: null });
    try {
      const [templates, activeTemplateId, workbenches, activeWorkbenchId, settings] =
        await Promise.all([
          window.api.listTemplates(),
          window.api.getActiveTemplateId(),
          window.api.listWorkbenches(),
          window.api.getActiveWorkbenchId(),
          window.api.getSettings(),
        ]);
      const preferredTemplate =
        settings.defaultTemplateId && templates.some((t) => t.id === settings.defaultTemplateId)
          ? settings.defaultTemplateId
          : activeTemplateId;
      set({
        templates,
        activeTemplateId: preferredTemplate,
        workbenches,
        viewMode: settings.defaultResultsView === 'board' ? 'board' : 'list',
        pageSize: settings.defaultPageSize,
      });
      if (settings.defaultTemplateId && settings.defaultTemplateId !== activeTemplateId) {
        await window.api.setActiveTemplateId(preferredTemplate);
      }
      const id = activeWorkbenchId || workbenches[0]?.id;
      if (!id) {
        const created = await window.api.createWorkbench('工作台 1');
        applySessionToState(created, set, {
          workbenches: await window.api.listWorkbenches(),
          activeTemplateId: created.templateId || preferredTemplate,
          viewMode: settings.defaultResultsView === 'board' ? 'board' : 'list',
          pageSize: settings.defaultPageSize,
        });
        return;
      }
      const session = await window.api.getWorkbench(id);
      applySessionToState(session, set, {
        activeTemplateId: session.templateId || preferredTemplate,
        viewMode: settings.defaultResultsView === 'board' ? 'board' : 'list',
        pageSize: settings.defaultPageSize,
      });
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      set({ error: text });
      message.error(text);
    } finally {
      set({ loading: false });
    }
  },

  loadTemplates: async () => {
    const [templates, activeTemplateId] = await Promise.all([
      window.api.listTemplates(),
      window.api.getActiveTemplateId(),
    ]);
    set({ templates, activeTemplateId });
  },

  applySavedTemplate: async (templateId: string) => {
    const templates = await window.api.listTemplates();
    if (!templates.some((t) => t.id === templateId)) {
      throw new Error('模板保存后未找到，请重试');
    }
    await window.api.setActiveTemplateId(templateId);
    set({ templates, activeTemplateId: templateId });

    const { rows, activeWorkbenchId } = get();
    if (rows.length > 0) {
      await get().reAnalyze();
    } else if (activeWorkbenchId) {
      await persistCurrentData(get, set, {
        rows: [],
        results: [],
        templateId,
      });
    }
  },

  setActiveTemplate: async (id: string) => {
    const { activeTemplateId, rows, activeWorkbenchId } = get();
    if (id === activeTemplateId) {
      return;
    }
    await window.api.setActiveTemplateId(id);
    set({ activeTemplateId: id });
    if (rows.length > 0) {
      await get().reAnalyze();
    } else if (activeWorkbenchId) {
      await persistCurrentData(get, set, {
        rows: [],
        results: [],
        templateId: id,
      });
    }
  },

  switchWorkbench: async (id: string) => {
    const { activeWorkbenchId } = get();
    if (id === activeWorkbenchId) return;
    set({ loading: true, error: null });
    try {
      await window.api.setActiveWorkbenchId(id);
      const session = await window.api.getWorkbench(id);
      applySessionToState(session, set, {
        activeTemplateId: session.templateId || get().activeTemplateId,
      });
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      set({ error: text });
      message.error(text);
    } finally {
      set({ loading: false });
    }
  },

  createWorkbench: async () => {
    set({ loading: true, error: null });
    try {
      const session = await window.api.createWorkbench();
      const workbenches = await window.api.listWorkbenches();
      applySessionToState(session, set, {
        workbenches,
        activeTemplateId: session.templateId || get().activeTemplateId,
        viewMode: 'list',
      });
      message.success(`已新建「${session.name}」`);
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      set({ error: text });
      message.error(text);
    } finally {
      set({ loading: false });
    }
  },

  deleteWorkbench: async (id: string) => {
    set({ loading: true, error: null });
    try {
      const { activeId, sessions } = await window.api.deleteWorkbench(id);
      const session = await window.api.getWorkbench(activeId);
      applySessionToState(session, set, {
        workbenches: sessions,
        activeTemplateId: session.templateId || get().activeTemplateId,
      });
      message.success(
        sessions.length === 1 && session.rowCount === 0 ? '已清空并重置工作台' : '已删除',
      );
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      set({ error: text });
      message.error(text);
      throw err;
    } finally {
      set({ loading: false });
    }
  },

  importAndAnalyze: async () => {
    set({ loading: true, error: null });
    try {
      const imported = await window.api.importFile();
      if (imported == null) return;
      await applyImportResult(imported, '', get, set);
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      set({ error: text });
      message.error(text);
    } finally {
      set({ loading: false });
    }
  },

  importDroppedFile: async (file: File) => {
    set({ loading: true, error: null });
    try {
      assertImportFileAllowed(file.name, file.size);
      const data = await file.arrayBuffer();
      const imported = await window.api.importFileBuffer(file.name, data);
      await applyImportResult(imported, file.name, get, set);
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      set({ error: text });
      message.error(text);
    } finally {
      set({ loading: false });
    }
  },

  reAnalyze: async () => {
    const { rows, activeTemplateId, sourceFileName } = get();
    if (rows.length === 0) {
      message.warning('请先导入数据');
      return;
    }
    if (!activeTemplateId) {
      message.error('尚未选择策略模板');
      return;
    }

    set({ loading: true, error: null });
    try {
      const results = await window.api.diagnose(rows, activeTemplateId);
      await persistCurrentData(get, set, {
        rows,
        results,
        templateId: activeTemplateId,
        sourceFileName,
      });
      message.success(`已重新分析并保存 ${results.length} 条素材`);
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      set({ error: text });
      message.error(text);
    } finally {
      set({ loading: false });
    }
  },

  export: async () => {
    const { results } = get();
    if (results.length === 0) {
      message.warning('暂无结果可导出');
      return;
    }
    set({ loading: true, error: null });
    try {
      const path = await window.api.exportResults(results);
      if (path == null) {
        return;
      }
      message.success(`已导出：${path}`);
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      set({ error: text });
      message.error(text);
    } finally {
      set({ loading: false });
    }
  },

  setActionFilter: (filter) => set({ actionFilter: filter }),
  setViewMode: (mode) => set({ viewMode: mode === 'board' ? 'board' : 'list' }),
  setPageSize: (size) => set({ pageSize: size }),
  applySettingsPrefs: (settings) => {
    const patch: Partial<AnalysisState> = {
      viewMode: settings.defaultResultsView === 'board' ? 'board' : 'list',
      pageSize: settings.defaultPageSize,
    };
    if (settings.defaultTemplateId) {
      patch.activeTemplateId = settings.defaultTemplateId;
    }
    set(patch);
    if (typeof document !== 'undefined' && settings.uiSkin) {
      document.documentElement.setAttribute('data-skin', settings.uiSkin);
      document.body.setAttribute('data-skin', settings.uiSkin);
      window.dispatchEvent(new CustomEvent('app-skin-change', { detail: settings.uiSkin }));
    }
    if (typeof document !== 'undefined' && settings.uiFontSize) {
      document.documentElement.style.setProperty('--ag-font-size', `${settings.uiFontSize}px`);
      document.documentElement.style.fontSize = `${settings.uiFontSize}px`;
      window.dispatchEvent(
        new CustomEvent('app-font-size-change', { detail: settings.uiFontSize }),
      );
    }
  },
  drillToListByAction: (action) =>
    set({
      actionFilter: action,
      viewMode: 'list',
    }),

  saveAiInsight: async (index, insight) => {
    const { results, rows, activeTemplateId, sourceFileName } = get();
    if (index < 0 || index >= results.length) {
      throw new Error('素材索引无效，无法保存 AI 分析');
    }
    const next = results.map((r, i) => {
      if (i !== index) return r;
      return {
        ...r,
        aiInsights: {
          ...(r.aiInsights ?? {}),
          [insight.role]: insight,
        },
      };
    });
    set({ results: next });
    await persistCurrentData(get, set, {
      rows,
      results: next,
      templateId: activeTemplateId,
      sourceFileName,
    });
  },
}));
