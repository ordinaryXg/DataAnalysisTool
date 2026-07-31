import { app } from 'electron';
import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import type {
  WorkbenchIndex,
  WorkbenchSession,
  WorkbenchSessionMeta,
} from '../../shared/workbench';
import type { DiagnosisResult, SnapshotRow } from '../../shared/types';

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

export class WorkbenchStore {
  private readonly rootDir: string;
  private readonly indexPath: string;
  private index: WorkbenchIndex;

  constructor(rootDir?: string) {
    this.rootDir =
      rootDir ?? path.join(app.getPath('userData'), 'workbenches');
    this.indexPath = path.join(this.rootDir, 'index.json');
    this.index = { activeId: '', sessions: [] };
  }

  ensureDefaults(defaultTemplateId = ''): void {
    if (!fs.existsSync(this.rootDir)) {
      fs.mkdirSync(this.rootDir, { recursive: true });
    }
    if (!fs.existsSync(this.indexPath)) {
      const session = emptySession({
        name: '工作台 1',
        templateId: defaultTemplateId,
      });
      this.writeSession(session);
      this.index = { activeId: session.id, sessions: [metaOf(session)] };
      this.persistIndex();
      return;
    }
    this.loadIndex();
    if (this.index.sessions.length === 0) {
      const session = emptySession({
        name: '工作台 1',
        templateId: defaultTemplateId,
      });
      this.writeSession(session);
      this.index = { activeId: session.id, sessions: [metaOf(session)] };
      this.persistIndex();
      return;
    }
    if (!this.index.activeId || !this.index.sessions.some((s) => s.id === this.index.activeId)) {
      this.index.activeId = this.index.sessions[0].id;
      this.persistIndex();
    }
  }

  list(): WorkbenchSessionMeta[] {
    return this.index.sessions.map((s) => ({ ...s }));
  }

  getActiveId(): string {
    return this.index.activeId;
  }

  setActiveId(id: string): void {
    if (!this.index.sessions.some((s) => s.id === id)) {
      throw new Error(`工作台不存在：${id}`);
    }
    this.index.activeId = id;
    this.persistIndex();
  }

  get(id: string): WorkbenchSession {
    const file = this.sessionPath(id);
    if (!fs.existsSync(file)) {
      throw new Error(`工作台数据不存在：${id}`);
    }
    const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as WorkbenchSession;
    return {
      ...emptySession({ id }),
      ...raw,
      rows: Array.isArray(raw.rows) ? raw.rows : [],
      results: Array.isArray(raw.results) ? raw.results : [],
    };
  }

  create(name?: string, templateId = ''): WorkbenchSession {
    const n = this.index.sessions.length + 1;
    const session = emptySession({
      name: name?.trim() || `工作台 ${n}`,
      templateId,
    });
    this.writeSession(session);
    this.index.sessions.push(metaOf(session));
    this.index.activeId = session.id;
    this.persistIndex();
    return session;
  }

  /** 更新并持久化完整会话（导入/重分析后调用） */
  save(session: WorkbenchSession): WorkbenchSession {
    const next: WorkbenchSession = {
      ...session,
      rowCount: session.rows.length,
      updatedAt: nowIso(),
    };
    this.writeSession(next);
    const idx = this.index.sessions.findIndex((s) => s.id === next.id);
    const meta = metaOf(next);
    if (idx >= 0) this.index.sessions[idx] = meta;
    else this.index.sessions.push(meta);
    this.persistIndex();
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
    if (!this.index.sessions.some((s) => s.id === id)) {
      throw new Error(`工作台不存在：${id}`);
    }

    const templateId = (() => {
      try {
        return this.get(id).templateId;
      } catch {
        return '';
      }
    })();

    this.index.sessions = this.index.sessions.filter((s) => s.id !== id);
    const file = this.sessionPath(id);
    if (fs.existsSync(file)) {
      try {
        fs.unlinkSync(file);
      } catch {
        // 忽略占用中的文件，索引已去掉即可
      }
    }

    if (this.index.sessions.length === 0) {
      const fresh = emptySession({
        name: '工作台 1',
        templateId,
      });
      this.writeSession(fresh);
      this.index = { activeId: fresh.id, sessions: [metaOf(fresh)] };
      this.persistIndex();
      return { activeId: fresh.id, sessions: this.list() };
    }

    if (this.index.activeId === id || !this.index.sessions.some((s) => s.id === this.index.activeId)) {
      this.index.activeId = this.index.sessions[0].id;
    }
    this.persistIndex();
    return { activeId: this.index.activeId, sessions: this.list() };
  }

  private sessionPath(id: string): string {
    return path.join(this.rootDir, `${id}.json`);
  }

  private writeSession(session: WorkbenchSession): void {
    if (!fs.existsSync(this.rootDir)) {
      fs.mkdirSync(this.rootDir, { recursive: true });
    }
    const toWrite: WorkbenchSession = {
      ...session,
      rowCount: session.rows.length,
    };
    fs.writeFileSync(this.sessionPath(session.id), JSON.stringify(toWrite), 'utf8');
  }

  private loadIndex(): void {
    const raw = JSON.parse(fs.readFileSync(this.indexPath, 'utf8')) as WorkbenchIndex;
    this.index = {
      activeId: typeof raw.activeId === 'string' ? raw.activeId : '',
      sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
    };
  }

  private persistIndex(): void {
    if (!fs.existsSync(this.rootDir)) {
      fs.mkdirSync(this.rootDir, { recursive: true });
    }
    fs.writeFileSync(this.indexPath, JSON.stringify(this.index, null, 2), 'utf8');
  }
}
