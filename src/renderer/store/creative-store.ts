import { create } from 'zustand';
import {
  normalizeCreativeScriptDoc,
  type CreativeScriptDoc,
} from '../../modules/creative';
import {
  pickDefaultSelectedTagIds,
  syncSelectedWithEnabledPool,
} from '../../modules/tag-pool';
import type { CreativeSession, CreativeSessionMeta } from '../../shared/creative-session';
import { clampWizardStep } from '../../shared/creative-session';

type CreativeState = {
  sessions: CreativeSessionMeta[];
  activeSessionId: string;
  sessionName: string;
  selectedTagIds: string[];
  script: CreativeScriptDoc | null;
  markdownText: string;
  batchSeed: number;
  editMode: 'form' | 'markdown';
  wizardStep: number;
  wizardCompleted: boolean;
  ready: boolean;
  bootstrap: () => Promise<void>;
  switchSession: (id: string) => Promise<void>;
  createSession: () => Promise<void>;
  deleteSession: (id: string) => Promise<void>;
  setSelectedTagIds: (ids: string[]) => void;
  setScriptState: (patch: {
    script?: CreativeScriptDoc | null;
    markdownText?: string;
    batchSeed?: number;
    editMode?: 'form' | 'markdown';
    selectedTagIds?: string[];
    name?: string;
    wizardStep?: number;
    wizardCompleted?: boolean;
  }) => void;
  /** 防抖落库（输入高频路径） */
  schedulePersist: () => void;
  /** 立即落库并取消未执行的防抖（切换/离开/生成完成） */
  flushPersist: () => Promise<void>;
  /** @deprecated 等同 flushPersist，保留给 await 调用方 */
  persist: () => Promise<void>;
};

const PERSIST_DEBOUNCE_MS = 420;
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let persistChain: Promise<void> = Promise.resolve();

async function loadEnabledPool() {
  const slice = await window.api.getTagPoolSettings();
  return {
    enabledTagIds: slice.enabledTagIds ?? [],
    customTags: slice.customTags ?? [],
  };
}

const POOL_CACHE_TTL_MS = 4000;
let poolCache:
  | { at: number; enabledTagIds: string[]; customTags: Awaited<ReturnType<typeof loadEnabledPool>>['customTags'] }
  | null = null;

async function loadEnabledPoolCached() {
  if (poolCache && Date.now() - poolCache.at < POOL_CACHE_TTL_MS) {
    return poolCache;
  }
  const pool = await loadEnabledPool();
  poolCache = { at: Date.now(), ...pool };
  return poolCache;
}

/** 设置变更后使标签池缓存失效（由渲染进程事件触发时可再调） */
export function invalidateCreativeEnabledPoolCache() {
  poolCache = null;
}

if (typeof window !== 'undefined') {
  window.addEventListener('app-settings-saved', () => {
    invalidateCreativeEnabledPoolCache();
  });
}

/** 空选或与启用池不同步时，补齐「每维度至少一个」 */
async function normalizeSessionSelection(
  session: CreativeSession,
): Promise<CreativeSession> {
  const { enabledTagIds, customTags } = await loadEnabledPoolCached();
  const nextIds =
    !session.selectedTagIds?.length
      ? pickDefaultSelectedTagIds(enabledTagIds, customTags)
      : syncSelectedWithEnabledPool(
          session.selectedTagIds,
          enabledTagIds,
          customTags,
        );

  const same =
    nextIds.length === session.selectedTagIds.length &&
    nextIds.every((id, i) => id === session.selectedTagIds[i]);
  if (same) return session;

  return window.api.saveCreativeSessionData({
    id: session.id,
    selectedTagIds: nextIds,
  });
}

function applySession(session: CreativeSession, set: (p: Partial<CreativeState>) => void) {
  const script = session.script
    ? normalizeCreativeScriptDoc(session.script as CreativeScriptDoc)
    : null;
  set({
    activeSessionId: session.id,
    sessionName: session.name,
    selectedTagIds: session.selectedTagIds ?? [],
    script,
    markdownText: session.markdownText ?? '',
    batchSeed: session.batchSeed ?? 0,
    editMode: session.editMode === 'markdown' ? 'markdown' : 'form',
    wizardStep: clampWizardStep(session.wizardStep),
    wizardCompleted: !!session.wizardCompleted,
  });
}

function patchSessionMeta(
  sessions: CreativeSessionMeta[],
  saved: CreativeSession,
): CreativeSessionMeta[] {
  const meta: CreativeSessionMeta = {
    id: saved.id,
    name: saved.name,
    hasScript: !!saved.script,
    conceptName: saved.script?.conceptName ?? '',
    wizardCompleted: !!saved.wizardCompleted,
    wizardStep: clampWizardStep(saved.wizardStep),
    createdAt: saved.createdAt,
    updatedAt: saved.updatedAt,
  };
  let found = false;
  const next = sessions.map((s) => {
    if (s.id !== saved.id) return s;
    found = true;
    return meta;
  });
  return found ? next : [meta, ...next];
}

export const useCreativeStore = create<CreativeState>((set, get) => {
  const runPersist = async () => {
    const {
      activeSessionId,
      selectedTagIds,
      script,
      markdownText,
      batchSeed,
      editMode,
      sessionName,
      wizardStep,
      wizardCompleted,
    } = get();
    if (!activeSessionId) return;
    const { enabledTagIds, customTags } = await loadEnabledPoolCached();
    const syncedIds = syncSelectedWithEnabledPool(
      selectedTagIds,
      enabledTagIds,
      customTags,
    );
    if (
      syncedIds.length !== selectedTagIds.length ||
      syncedIds.some((id, i) => id !== selectedTagIds[i])
    ) {
      set({ selectedTagIds: syncedIds });
    }
    const saved = await window.api.saveCreativeSessionData({
      id: activeSessionId,
      selectedTagIds: syncedIds,
      script,
      markdownText,
      batchSeed,
      editMode,
      wizardStep: clampWizardStep(wizardStep),
      wizardCompleted,
      name:
        script?.conceptName &&
        (sessionName.startsWith('创意 ') || sessionName === '未命名创意')
          ? script.conceptName
          : undefined,
    });
    set((state) => ({
      sessions: patchSessionMeta(state.sessions, saved),
      sessionName: saved.name,
    }));
  };

  const flushPersist = async () => {
    if (persistTimer != null) {
      clearTimeout(persistTimer);
      persistTimer = null;
    }
    persistChain = persistChain.then(runPersist).catch(() => {
      /* 单次失败不阻断后续链 */
    });
    await persistChain;
  };

  return {
    sessions: [],
    activeSessionId: '',
    sessionName: '',
    selectedTagIds: [],
    script: null,
    markdownText: '',
    batchSeed: 0,
    editMode: 'form',
    wizardStep: 0,
    wizardCompleted: false,
    ready: false,

    bootstrap: async () => {
      const [sessions, activeId] = await Promise.all([
        window.api.listCreativeSessions(),
        window.api.getActiveCreativeSessionId(),
      ]);
      const id = activeId || sessions[0]?.id;
      if (!id) {
        set({ sessions, ready: true });
        return;
      }
      let session = await window.api.getCreativeSession(id);
      session = await normalizeSessionSelection(session);
      const list = await window.api.listCreativeSessions();
      set({ sessions: list, ready: true });
      applySession(session, set);
    },

    switchSession: async (id: string) => {
      await get().flushPersist();
      await window.api.setActiveCreativeSessionId(id);
      let session = await window.api.getCreativeSession(id);
      session = await normalizeSessionSelection(session);
      const sessions = await window.api.listCreativeSessions();
      set({ sessions });
      applySession(session, set);
    },

    createSession: async () => {
      await get().flushPersist();
      let session = await window.api.createCreativeSession();
      session = await normalizeSessionSelection(session);
      const sessions = await window.api.listCreativeSessions();
      set({ sessions });
      applySession(session, set);
    },

    deleteSession: async (id: string) => {
      await get().flushPersist();
      const { activeId } = await window.api.deleteCreativeSession(id);
      let session = await window.api.getCreativeSession(activeId);
      session = await normalizeSessionSelection(session);
      const sessions = await window.api.listCreativeSessions();
      set({ sessions });
      applySession(session, set);
    },

    setSelectedTagIds: (ids) => set({ selectedTagIds: ids }),

    setScriptState: (patch) => set(patch),

    schedulePersist: () => {
      if (persistTimer != null) clearTimeout(persistTimer);
      persistTimer = setTimeout(() => {
        persistTimer = null;
        void get().flushPersist();
      }, PERSIST_DEBOUNCE_MS);
    },

    flushPersist,
    persist: flushPersist,
  };
});
