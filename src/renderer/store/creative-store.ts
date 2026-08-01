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
  persist: () => Promise<void>;
};

async function loadEnabledPool() {
  const settings = await window.api.getSettings();
  return {
    enabledTagIds: settings.enabledTagIds ?? [],
    customTags: settings.customTags ?? [],
  };
}

/** 空选或与启用池不同步时，补齐「每维度至少一个」 */
async function normalizeSessionSelection(
  session: CreativeSession,
): Promise<CreativeSession> {
  const { enabledTagIds, customTags } = await loadEnabledPool();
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

export const useCreativeStore = create<CreativeState>((set, get) => ({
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
    await window.api.setActiveCreativeSessionId(id);
    let session = await window.api.getCreativeSession(id);
    session = await normalizeSessionSelection(session);
    const sessions = await window.api.listCreativeSessions();
    set({ sessions });
    applySession(session, set);
  },

  createSession: async () => {
    let session = await window.api.createCreativeSession();
    session = await normalizeSessionSelection(session);
    const sessions = await window.api.listCreativeSessions();
    set({ sessions });
    applySession(session, set);
  },

  deleteSession: async (id: string) => {
    const { activeId } = await window.api.deleteCreativeSession(id);
    let session = await window.api.getCreativeSession(activeId);
    session = await normalizeSessionSelection(session);
    const sessions = await window.api.listCreativeSessions();
    set({ sessions });
    applySession(session, set);
  },

  setSelectedTagIds: (ids) => set({ selectedTagIds: ids }),

  setScriptState: (patch) => set(patch),

  persist: async () => {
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
    const { enabledTagIds, customTags } = await loadEnabledPool();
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
    const sessions = await window.api.listCreativeSessions();
    set({ sessions, sessionName: saved.name });
  },
}));
