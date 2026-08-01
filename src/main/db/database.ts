import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS kv (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  payload_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS strategy_templates (
  id TEXT PRIMARY KEY,
  builtin INTEGER NOT NULL DEFAULT 0,
  payload_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS workbench_sessions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  source_file_name TEXT NOT NULL DEFAULT '',
  template_id TEXT NOT NULL DEFAULT '',
  row_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  payload_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS creative_sessions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  has_script INTEGER NOT NULL DEFAULT 0,
  concept_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  payload_json TEXT NOT NULL
);
`;

export type AppDatabase = Database.Database;

export function openDatabase(dbPath: string): AppDatabase {
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA_SQL);
  return db;
}

export function kvGet(db: AppDatabase, key: string): string | null {
  const row = db.prepare('SELECT value FROM kv WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? null;
}

export function kvSet(db: AppDatabase, key: string, value: string): void {
  db.prepare(
    `INSERT INTO kv (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  ).run(key, value);
}

export function isDatabaseEmpty(db: AppDatabase): boolean {
  const wb = db.prepare('SELECT COUNT(*) AS c FROM workbench_sessions').get() as {
    c: number;
  };
  const cs = db.prepare('SELECT COUNT(*) AS c FROM creative_sessions').get() as {
    c: number;
  };
  const st = db.prepare('SELECT COUNT(*) AS c FROM strategy_templates').get() as {
    c: number;
  };
  const as = db.prepare('SELECT COUNT(*) AS c FROM app_settings').get() as {
    c: number;
  };
  return wb.c === 0 && cs.c === 0 && st.c === 0 && as.c === 0;
}
