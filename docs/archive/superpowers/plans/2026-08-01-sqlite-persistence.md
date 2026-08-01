# SQLite Persistence Implementation Plan

> **For agentic workers:** Execute task-by-task. IPC surface must not change.

**Goal:** Replace JSON file stores with `better-sqlite3` at `{userData}/app.db`, blob JSON payloads, one-time migration.

## Files

| Path | Responsibility |
|------|----------------|
| `src/main/db/database.ts` | open/migrate schema |
| `src/main/db/migrate-from-json.ts` | JSON → SQLite once |
| `src/main/stores/*.ts` | SQLite-backed implementations |
| `src/main/ipc.ts` | wire shared Database |
| `config/webpack.main.config.ts` | external better-sqlite3 |
| `tests/main/workbench-store.test.ts` | temp db path |

## Tasks

1. Add dependency + webpack externals
2. Implement db open + schema
3. Rewrite SettingsStore / TemplateStore / WorkbenchStore / CreativeSessionStore
4. JSON migration helper
5. Wire ipc.ts
6. Fix tests, run jest + tsc
