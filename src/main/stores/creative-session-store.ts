import { randomUUID } from 'crypto';
import type {
  CreativeSession,
  CreativeSessionMeta,
} from '../../shared/creative-session';
import { clampWizardStep } from '../../shared/creative-session';
import type { AppDatabase } from '../db/database';
import { kvGet, kvSet } from '../db/database';

function nowIso(): string {
  return new Date().toISOString();
}

function metaOf(session: CreativeSession): CreativeSessionMeta {
  return {
    id: session.id,
    name: session.name,
    hasScript: !!session.script,
    conceptName: session.script?.conceptName ?? session.conceptName ?? '',
    wizardCompleted: !!session.wizardCompleted,
    wizardStep: clampWizardStep(session.wizardStep),
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
  };
}

/** 旧会话无 wizard 字段：有脚本则视为已完成（兼容原「有脚本→结果页」） */
function resolveWizardFlags(raw: Partial<CreativeSession>): {
  wizardCompleted: boolean;
  wizardStep: number;
} {
  const hasExplicitCompleted = typeof raw.wizardCompleted === 'boolean';
  const hasExplicitStep = typeof raw.wizardStep === 'number';
  const hasScript = !!raw.script;
  if (!hasExplicitCompleted && !hasExplicitStep) {
    return {
      wizardCompleted: hasScript,
      wizardStep: hasScript ? 5 : 0,
    };
  }
  return {
    wizardCompleted: hasExplicitCompleted ? !!raw.wizardCompleted : false,
    wizardStep: clampWizardStep(raw.wizardStep),
  };
}

function emptySession(partial?: Partial<CreativeSession>): CreativeSession {
  const ts = nowIso();
  const flags = resolveWizardFlags(partial ?? {});
  return {
    id: partial?.id ?? randomUUID(),
    name: partial?.name ?? '未命名创意',
    hasScript: false,
    conceptName: '',
    createdAt: partial?.createdAt ?? ts,
    updatedAt: partial?.updatedAt ?? ts,
    selectedTagIds: partial?.selectedTagIds ?? [],
    script: partial?.script ?? null,
    markdownText: partial?.markdownText ?? '',
    batchSeed: partial?.batchSeed ?? 0,
    editMode: partial?.editMode ?? 'form',
    wizardCompleted: flags.wizardCompleted,
    wizardStep: flags.wizardStep,
  };
}

export class CreativeSessionStore {
  private readonly db: AppDatabase;

  constructor(db: AppDatabase) {
    this.db = db;
  }

  ensureDefaults(): void {
    const count = (
      this.db.prepare('SELECT COUNT(*) AS c FROM creative_sessions').get() as {
        c: number;
      }
    ).c;
    if (count === 0) {
      const session = emptySession({ name: '创意 1' });
      this.writeSession(session);
      kvSet(this.db, 'active_creative_id', session.id);
      return;
    }
    const active = kvGet(this.db, 'active_creative_id');
    const list = this.list();
    if (!active || !list.some((s) => s.id === active)) {
      kvSet(this.db, 'active_creative_id', list[0].id);
    }
  }

  list(): CreativeSessionMeta[] {
    const rows = this.db
      .prepare(
        `SELECT id, name, has_script, concept_name, created_at, updated_at, payload_json
         FROM creative_sessions ORDER BY created_at ASC`,
      )
      .all() as {
      id: string;
      name: string;
      has_script: number;
      concept_name: string;
      created_at: string;
      updated_at: string;
      payload_json: string;
    }[];
    return rows.map((r) => {
      let raw: Partial<CreativeSession> = {};
      try {
        raw = JSON.parse(r.payload_json) as Partial<CreativeSession>;
      } catch {
        raw = {};
      }
      const flags = resolveWizardFlags({
        ...raw,
        script: r.has_script ? (raw.script ?? ({} as CreativeSession['script'])) : null,
      });
      return {
        id: r.id,
        name: r.name,
        hasScript: !!r.has_script,
        conceptName: r.concept_name,
        wizardCompleted: flags.wizardCompleted,
        wizardStep: flags.wizardStep,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      };
    });
  }

  getActiveId(): string {
    return kvGet(this.db, 'active_creative_id') ?? '';
  }

  setActiveId(id: string): void {
    if (!this.list().some((s) => s.id === id)) {
      throw new Error(`创意不存在：${id}`);
    }
    kvSet(this.db, 'active_creative_id', id);
  }

  get(id: string): CreativeSession {
    const row = this.db
      .prepare('SELECT payload_json FROM creative_sessions WHERE id = ?')
      .get(id) as { payload_json: string } | undefined;
    if (!row) {
      throw new Error(`创意数据不存在：${id}`);
    }
    const raw = JSON.parse(row.payload_json) as CreativeSession;
    const flags = resolveWizardFlags(raw);
    return {
      ...emptySession({ id }),
      ...raw,
      selectedTagIds: Array.isArray(raw.selectedTagIds) ? raw.selectedTagIds : [],
      script: raw.script ?? null,
      markdownText: typeof raw.markdownText === 'string' ? raw.markdownText : '',
      batchSeed: typeof raw.batchSeed === 'number' ? raw.batchSeed : 0,
      editMode: raw.editMode === 'markdown' ? 'markdown' : 'form',
      wizardCompleted: flags.wizardCompleted,
      wizardStep: flags.wizardStep,
    };
  }

  create(name?: string): CreativeSession {
    const n = this.list().length + 1;
    const session = emptySession({
      name: name?.trim() || `创意 ${n}`,
      wizardCompleted: false,
      wizardStep: 0,
    });
    this.writeSession(session);
    kvSet(this.db, 'active_creative_id', session.id);
    return session;
  }

  save(session: CreativeSession): CreativeSession {
    const next: CreativeSession = {
      ...session,
      hasScript: !!session.script,
      conceptName: session.script?.conceptName ?? session.conceptName ?? '',
      wizardCompleted: !!session.wizardCompleted,
      wizardStep: clampWizardStep(session.wizardStep),
      updatedAt: nowIso(),
    };
    this.writeSession(next);
    return next;
  }

  rename(id: string, name: string): CreativeSession {
    const session = this.get(id);
    session.name = name.trim() || session.name;
    return this.save(session);
  }

  updateData(
    id: string,
    payload: Partial<
      Pick<
        CreativeSession,
        | 'selectedTagIds'
        | 'script'
        | 'markdownText'
        | 'batchSeed'
        | 'editMode'
        | 'name'
        | 'wizardStep'
        | 'wizardCompleted'
      >
    >,
  ): CreativeSession {
    const session = this.get(id);
    if (payload.selectedTagIds != null) session.selectedTagIds = payload.selectedTagIds;
    if (payload.script !== undefined) session.script = payload.script;
    if (payload.markdownText != null) session.markdownText = payload.markdownText;
    if (payload.batchSeed != null) session.batchSeed = payload.batchSeed;
    if (payload.editMode != null) session.editMode = payload.editMode;
    if (payload.name != null && payload.name.trim()) session.name = payload.name.trim();
    if (payload.wizardStep != null) session.wizardStep = clampWizardStep(payload.wizardStep);
    if (payload.wizardCompleted != null) session.wizardCompleted = !!payload.wizardCompleted;
    return this.save(session);
  }

  remove(id: string): { activeId: string; sessions: CreativeSessionMeta[] } {
    if (!this.list().some((s) => s.id === id)) {
      throw new Error(`创意不存在：${id}`);
    }
    this.db.prepare('DELETE FROM creative_sessions WHERE id = ?').run(id);
    const remaining = this.list();
    if (remaining.length === 0) {
      const fresh = emptySession({ name: '创意 1', wizardCompleted: false, wizardStep: 0 });
      this.writeSession(fresh);
      kvSet(this.db, 'active_creative_id', fresh.id);
      return { activeId: fresh.id, sessions: this.list() };
    }
    const active = this.getActiveId();
    if (active === id || !remaining.some((s) => s.id === active)) {
      kvSet(this.db, 'active_creative_id', remaining[0].id);
    }
    return { activeId: this.getActiveId(), sessions: this.list() };
  }

  private writeSession(session: CreativeSession): void {
    const toWrite: CreativeSession = {
      ...session,
      hasScript: !!session.script,
      conceptName: session.script?.conceptName ?? session.conceptName ?? '',
      wizardCompleted: !!session.wizardCompleted,
      wizardStep: clampWizardStep(session.wizardStep),
    };
    const meta = metaOf(toWrite);
    this.db
      .prepare(
        `INSERT INTO creative_sessions
          (id, name, has_script, concept_name, created_at, updated_at, payload_json)
         VALUES
          (@id, @name, @has_script, @concept_name, @created_at, @updated_at, @payload_json)
         ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          has_script = excluded.has_script,
          concept_name = excluded.concept_name,
          updated_at = excluded.updated_at,
          payload_json = excluded.payload_json`,
      )
      .run({
        id: meta.id,
        name: meta.name,
        has_script: meta.hasScript ? 1 : 0,
        concept_name: meta.conceptName,
        created_at: meta.createdAt,
        updated_at: meta.updatedAt,
        payload_json: JSON.stringify(toWrite),
      });
  }
}
