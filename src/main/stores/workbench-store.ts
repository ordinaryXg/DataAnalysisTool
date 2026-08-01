import { randomUUID } from 'crypto';
import type {
  WorkbenchSession,
  WorkbenchSessionMeta,
} from '../../shared/workbench';
import type { DiagnosisResult, SnapshotRow } from '../../shared/types';
import type { AppDatabase } from '../db/database';
import { kvGet, kvSet } from '../db/database';

function nowIso(): string {
  return new Date().toISOString();
}

function metaOf(session: WorkbenchSession): WorkbenchSessionMeta {
  return {
    id: session.id,
    name: session.name,
    sourceFileName: session.sourceFileName,
    templateId: session.templateId,
    rowCount: session.rows.length,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
  };
}

function emptySession(partial?: Partial<WorkbenchSession>): WorkbenchSession {
  const ts = nowIso();
  return {
    id: partial?.id ?? randomUUID(),
    name: partial?.name ?? '未命名工作台',
    sourceFileName: partial?.sourceFileName ?? '',
    templateId: partial?.templateId ?? '',
    rowCount: 0,
    createdAt: partial?.createdAt ?? ts,
    updatedAt: partial?.updatedAt ?? ts,
    rows: partial?.rows ?? [],
    results: partial?.results ?? [],
  };
}

type WbRow = {
  id: string;
  name: string;
  source_file_name: string;
  template_id: string;
  row_count: number;
  created_at: string;
  updated_at: string;
  payload_json: string;
};

export class WorkbenchStore {
  private readonly db: AppDatabase;

  constructor(db: AppDatabase) {
    this.db = db;
  }

  ensureDefaults(defaultTemplateId = ''): void {
    const count = (
      this.db.prepare('SELECT COUNT(*) AS c FROM workbench_sessions').get() as {
        c: number;
      }
    ).c;
    if (count === 0) {
      const session = emptySession({
        name: '工作台 1',
        templateId: defaultTemplateId,
      });
      this.writeSession(session);
      kvSet(this.db, 'active_workbench_id', session.id);
      return;
    }
    const active = kvGet(this.db, 'active_workbench_id');
    const list = this.list();
    if (!active || !list.some((s) => s.id === active)) {
      kvSet(this.db, 'active_workbench_id', list[0].id);
    }
  }

  list(): WorkbenchSessionMeta[] {
    const rows = this.db
      .prepare(
        `SELECT id, name, source_file_name, template_id, row_count, created_at, updated_at
         FROM workbench_sessions ORDER BY created_at ASC`,
      )
      .all() as Omit<WbRow, 'payload_json'>[];
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      sourceFileName: r.source_file_name,
      templateId: r.template_id,
      rowCount: r.row_count,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  getActiveId(): string {
    return kvGet(this.db, 'active_workbench_id') ?? '';
  }

  setActiveId(id: string): void {
    if (!this.list().some((s) => s.id === id)) {
      throw new Error(`工作台不存在：${id}`);
    }
    kvSet(this.db, 'active_workbench_id', id);
  }

  get(id: string): WorkbenchSession {
    const row = this.db
      .prepare('SELECT payload_json FROM workbench_sessions WHERE id = ?')
      .get(id) as { payload_json: string } | undefined;
    if (!row) {
      throw new Error(`工作台数据不存在：${id}`);
    }
    const raw = JSON.parse(row.payload_json) as WorkbenchSession;
    return {
      ...emptySession({ id }),
      ...raw,
      rows: Array.isArray(raw.rows) ? raw.rows : [],
      results: Array.isArray(raw.results) ? raw.results : [],
    };
  }

  create(name?: string, templateId = ''): WorkbenchSession {
    const n = this.list().length + 1;
    const session = emptySession({
      name: name?.trim() || `工作台 ${n}`,
      templateId,
    });
    this.writeSession(session);
    kvSet(this.db, 'active_workbench_id', session.id);
    return session;
  }

  save(session: WorkbenchSession): WorkbenchSession {
    const next: WorkbenchSession = {
      ...session,
      rowCount: session.rows.length,
      updatedAt: nowIso(),
    };
    this.writeSession(next);
    return next;
  }

  rename(id: string, name: string): WorkbenchSession {
    const session = this.get(id);
    session.name = name.trim() || session.name;
    return this.save(session);
  }

  updateData(
    id: string,
    payload: {
      rows: SnapshotRow[];
      results: DiagnosisResult[];
      sourceFileName?: string;
      templateId?: string;
      name?: string;
    },
  ): WorkbenchSession {
    const session = this.get(id);
    if (payload.sourceFileName != null) session.sourceFileName = payload.sourceFileName;
    if (payload.templateId != null) session.templateId = payload.templateId;
    if (payload.name != null && payload.name.trim()) session.name = payload.name.trim();
    session.rows = payload.rows;
    session.results = payload.results;
    return this.save(session);
  }

  remove(id: string): { activeId: string; sessions: WorkbenchSessionMeta[] } {
    if (!this.list().some((s) => s.id === id)) {
      throw new Error(`工作台不存在：${id}`);
    }

    let templateId = '';
    try {
      templateId = this.get(id).templateId;
    } catch {
      /* ignore */
    }

    this.db.prepare('DELETE FROM workbench_sessions WHERE id = ?').run(id);
    const remaining = this.list();

    if (remaining.length === 0) {
      const fresh = emptySession({
        name: '工作台 1',
        templateId,
      });
      this.writeSession(fresh);
      kvSet(this.db, 'active_workbench_id', fresh.id);
      return { activeId: fresh.id, sessions: this.list() };
    }

    const active = this.getActiveId();
    if (active === id || !remaining.some((s) => s.id === active)) {
      kvSet(this.db, 'active_workbench_id', remaining[0].id);
    }
    return { activeId: this.getActiveId(), sessions: this.list() };
  }

  private writeSession(session: WorkbenchSession): void {
    const toWrite: WorkbenchSession = {
      ...session,
      rowCount: session.rows.length,
    };
    const meta = metaOf(toWrite);
    this.db
      .prepare(
        `INSERT INTO workbench_sessions
          (id, name, source_file_name, template_id, row_count, created_at, updated_at, payload_json)
         VALUES
          (@id, @name, @source_file_name, @template_id, @row_count, @created_at, @updated_at, @payload_json)
         ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          source_file_name = excluded.source_file_name,
          template_id = excluded.template_id,
          row_count = excluded.row_count,
          updated_at = excluded.updated_at,
          payload_json = excluded.payload_json`,
      )
      .run({
        id: meta.id,
        name: meta.name,
        source_file_name: meta.sourceFileName,
        template_id: meta.templateId,
        row_count: meta.rowCount,
        created_at: meta.createdAt,
        updated_at: meta.updatedAt,
        payload_json: JSON.stringify(toWrite),
      });
  }
}
