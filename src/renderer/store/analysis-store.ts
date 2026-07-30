import { message } from 'antd';
import { create } from 'zustand';
import { assertImportFileAllowed } from '../../shared/import-limits';
import type { ActionCode, DiagnosisResult, SnapshotRow, StrategyTemplate } from '../../shared/types';

function isNeedMapping(
  result: Awaited<ReturnType<typeof window.api.importFile>>,
): result is { needMapping: true; headers: string[]; preview: unknown[][] } {
  return result != null && 'needMapping' in result && result.needMapping === true;
}

export type ActionFilter = ActionCode | 'all';
export type ResultsViewMode = 'list' | 'board';

type AnalysisState = {
  rows: SnapshotRow[];
  results: DiagnosisResult[];
  templates: StrategyTemplate[];
  activeTemplateId: string;
  loading: boolean;
  error: string | null;
  actionFilter: ActionFilter;
  viewMode: ResultsViewMode;
  loadTemplates: () => Promise<void>;
  setActiveTemplate: (id: string) => Promise<void>;
  importAndAnalyze: () => Promise<void>;
  importDroppedFile: (file: File) => Promise<void>;
  reAnalyze: () => Promise<void>;
  export: () => Promise<void>;
  setActionFilter: (filter: ActionFilter) => void;
  setViewMode: (mode: ResultsViewMode) => void;
};

async function applyImportResult(
  imported: Awaited<ReturnType<typeof window.api.importFile>>,
  get: () => AnalysisState,
  set: (partial: Partial<AnalysisState>) => void,
): Promise<void> {
  if (imported == null) {
    return;
  }
  if (isNeedMapping(imported)) {
    message.error('请使用含「广告素材」列的表');
    set({ error: '请使用含「广告素材」列的表' });
    return;
  }

  const { activeTemplateId } = get();
  if (!activeTemplateId) {
    throw new Error('尚未选择策略模板');
  }

  const results = await window.api.diagnose(imported.rows, activeTemplateId);
  if (imported.warnings.length > 0) {
    message.warning(imported.warnings.join('；'));
  }
  set({ rows: imported.rows, results, error: null });
  message.success(`已分析 ${results.length} 条素材`);
}

export const useAnalysisStore = create<AnalysisState>((set, get) => ({
  rows: [],
  results: [],
  templates: [],
  activeTemplateId: '',
  loading: false,
  error: null,
  actionFilter: 'all',
  viewMode: 'list',

  loadTemplates: async () => {
    const [templates, activeTemplateId] = await Promise.all([
      window.api.listTemplates(),
      window.api.getActiveTemplateId(),
    ]);
    set({ templates, activeTemplateId });
  },

  setActiveTemplate: async (id: string) => {
    const { activeTemplateId, rows } = get();
    if (id === activeTemplateId) {
      return;
    }
    await window.api.setActiveTemplateId(id);
    set({ activeTemplateId: id });
    if (rows.length > 0) {
      await get().reAnalyze();
    }
  },

  importAndAnalyze: async () => {
    set({ loading: true, error: null });
    try {
      const imported = await window.api.importFile();
      await applyImportResult(imported, get, set);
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
      await applyImportResult(imported, get, set);
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      set({ error: text });
      message.error(text);
    } finally {
      set({ loading: false });
    }
  },

  reAnalyze: async () => {
    const { rows, activeTemplateId } = get();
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
      set({ results });
      message.success(`已重新分析 ${results.length} 条素材`);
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
  setViewMode: (mode) => set({ viewMode: mode }),
}));
