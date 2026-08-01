import fs from 'fs';
import os from 'os';
import path from 'path';
import { openDatabase, type AppDatabase } from '../../src/main/db/database';
import { WorkbenchStore } from '../../src/main/stores/workbench-store';

describe('WorkbenchStore', () => {
  let root: string;
  let db: AppDatabase;
  let store: WorkbenchStore;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-store-'));
    db = openDatabase(path.join(root, 'app.db'));
    store = new WorkbenchStore(db);
    store.ensureDefaults('tpl-1');
  });

  afterEach(() => {
    try {
      db.close();
    } catch {
      /* already closed */
    }
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('creates default workbench', () => {
    const list = store.list();
    expect(list).toHaveLength(1);
    expect(store.getActiveId()).toBe(list[0].id);
    const session = store.get(list[0].id);
    expect(session.rows).toEqual([]);
    expect(session.templateId).toBe('tpl-1');
  });

  it('persists imported data and reloads', () => {
    const id = store.getActiveId();
    store.updateData(id, {
      rows: [{ creative: 'a', cpi: 1 }],
      results: [],
      sourceFileName: 'demo.xlsx',
      name: 'demo',
    });
    db.close();
    const db2 = openDatabase(path.join(root, 'app.db'));
    const again = new WorkbenchStore(db2);
    again.ensureDefaults();
    const session = again.get(id);
    expect(session.sourceFileName).toBe('demo.xlsx');
    expect(session.rows).toHaveLength(1);
    expect(session.name).toBe('demo');
    expect(again.list()[0].rowCount).toBe(1);
    db2.close();
  });

  it('creates and deletes workbenches; last delete resets empty', () => {
    const second = store.create('第二台');
    expect(store.list()).toHaveLength(2);
    expect(store.getActiveId()).toBe(second.id);
    const firstId = store.list().find((s) => s.id !== second.id)!.id;
    const after = store.remove(second.id);
    expect(after.sessions).toHaveLength(1);
    expect(after.activeId).toBe(firstId);

    store.updateData(firstId, {
      rows: [{ creative: 'x' }],
      results: [],
      sourceFileName: 'a.xlsx',
    });
    const cleared = store.remove(firstId);
    expect(cleared.sessions).toHaveLength(1);
    expect(cleared.sessions[0].id).not.toBe(firstId);
    expect(cleared.sessions[0].rowCount).toBe(0);
    expect(store.get(cleared.activeId).sourceFileName).toBe('');
  });
});
