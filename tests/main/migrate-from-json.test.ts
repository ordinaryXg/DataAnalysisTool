import fs from 'fs';
import os from 'os';
import path from 'path';
import { openDatabase, isDatabaseEmpty } from '../../src/main/db/database';
import { migrateFromJsonIfNeeded } from '../../src/main/db/migrate-from-json';
import { WorkbenchStore } from '../../src/main/stores/workbench-store';

describe('migrateFromJsonIfNeeded', () => {
  let root: string;

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('imports legacy workbench JSON into sqlite', () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'mig-json-'));
    const wbDir = path.join(root, 'workbenches');
    fs.mkdirSync(wbDir, { recursive: true });
    const id = 'wb-legacy-1';
    const session = {
      id,
      name: '旧工作台',
      sourceFileName: 'old.xlsx',
      templateId: 'tpl',
      rowCount: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      rows: [{ creative: 'c1' }],
      results: [],
    };
    fs.writeFileSync(path.join(wbDir, `${id}.json`), JSON.stringify(session));
    fs.writeFileSync(
      path.join(wbDir, 'index.json'),
      JSON.stringify({ activeId: id, sessions: [{ ...session, rowCount: 1 }] }),
    );

    const db = openDatabase(path.join(root, 'app.db'));
    expect(isDatabaseEmpty(db)).toBe(true);
    expect(migrateFromJsonIfNeeded(db, root)).toBe(true);
    expect(isDatabaseEmpty(db)).toBe(false);

    const store = new WorkbenchStore(db);
    store.ensureDefaults();
    expect(store.getActiveId()).toBe(id);
    expect(store.get(id).name).toBe('旧工作台');
    expect(store.get(id).rows).toHaveLength(1);
    expect(fs.existsSync(path.join(root, 'legacy-json-backup'))).toBe(true);
    db.close();
  });
});
