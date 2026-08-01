import fs from 'fs';
import path from 'path';
import type { AppSettings } from '../../shared/settings';
import type { CreativeSession, CreativeSessionIndex } from '../../shared/creative-session';
import type { WorkbenchIndex, WorkbenchSession } from '../../shared/workbench';
import type { StrategyTemplate } from '../../shared/types';
import type { AppDatabase } from './database';
import { isDatabaseEmpty, kvSet } from './database';

type TemplateFile = {
  templates: StrategyTemplate[];
  activeId: string;
};

/**
 * 若 SQLite 为空且 userData 下仍有旧 JSON，则导入一次并备份旧文件。
 */
export function migrateFromJsonIfNeeded(db: AppDatabase, userDataDir: string): boolean {
  if (!isDatabaseEmpty(db)) return false;

  const settingsPath = path.join(userDataDir, 'app-settings.json');
  const templatesPath = path.join(userDataDir, 'strategy-templates.json');
  const wbDir = path.join(userDataDir, 'workbenches');
  const csDir = path.join(userDataDir, 'creative-sessions');

  const hasLegacy =
    fs.existsSync(settingsPath) ||
    fs.existsSync(templatesPath) ||
    fs.existsSync(path.join(wbDir, 'index.json')) ||
    fs.existsSync(path.join(csDir, 'index.json'));

  if (!hasLegacy) return false;

  const insertWb = db.prepare(`
    INSERT INTO workbench_sessions
      (id, name, source_file_name, template_id, row_count, created_at, updated_at, payload_json)
    VALUES (@id, @name, @source_file_name, @template_id, @row_count, @created_at, @updated_at, @payload_json)
  `);
  const insertCs = db.prepare(`
    INSERT INTO creative_sessions
      (id, name, has_script, concept_name, created_at, updated_at, payload_json)
    VALUES (@id, @name, @has_script, @concept_name, @created_at, @updated_at, @payload_json)
  `);
  const insertTpl = db.prepare(`
    INSERT INTO strategy_templates (id, builtin, payload_json)
    VALUES (?, ?, ?)
  `);

  const tx = db.transaction(() => {
    if (fs.existsSync(settingsPath)) {
      try {
        const raw = JSON.parse(fs.readFileSync(settingsPath, 'utf8')) as AppSettings;
        db.prepare(
          `INSERT INTO app_settings (id, payload_json) VALUES (1, ?)
           ON CONFLICT(id) DO UPDATE SET payload_json = excluded.payload_json`,
        ).run(JSON.stringify(raw));
      } catch {
        /* skip corrupt */
      }
    }

    if (fs.existsSync(templatesPath)) {
      try {
        const data = JSON.parse(fs.readFileSync(templatesPath, 'utf8')) as TemplateFile;
        for (const t of data.templates ?? []) {
          insertTpl.run(t.id, t.builtin ? 1 : 0, JSON.stringify(t));
        }
        if (data.activeId) kvSet(db, 'active_template_id', data.activeId);
      } catch {
        /* skip */
      }
    }

    const wbIndexPath = path.join(wbDir, 'index.json');
    if (fs.existsSync(wbIndexPath)) {
      try {
        const index = JSON.parse(fs.readFileSync(wbIndexPath, 'utf8')) as WorkbenchIndex;
        for (const meta of index.sessions ?? []) {
          const file = path.join(wbDir, `${meta.id}.json`);
          if (!fs.existsSync(file)) continue;
          const session = JSON.parse(fs.readFileSync(file, 'utf8')) as WorkbenchSession;
          const rows = Array.isArray(session.rows) ? session.rows : [];
          insertWb.run({
            id: session.id,
            name: session.name,
            source_file_name: session.sourceFileName ?? '',
            template_id: session.templateId ?? '',
            row_count: rows.length,
            created_at: session.createdAt,
            updated_at: session.updatedAt,
            payload_json: JSON.stringify({ ...session, rows, rowCount: rows.length }),
          });
        }
        if (index.activeId) kvSet(db, 'active_workbench_id', index.activeId);
      } catch {
        /* skip */
      }
    }

    const csIndexPath = path.join(csDir, 'index.json');
    if (fs.existsSync(csIndexPath)) {
      try {
        const index = JSON.parse(fs.readFileSync(csIndexPath, 'utf8')) as CreativeSessionIndex;
        for (const meta of index.sessions ?? []) {
          const file = path.join(csDir, `${meta.id}.json`);
          if (!fs.existsSync(file)) continue;
          const session = JSON.parse(fs.readFileSync(file, 'utf8')) as CreativeSession;
          insertCs.run({
            id: session.id,
            name: session.name,
            has_script: session.script ? 1 : 0,
            concept_name: session.script?.conceptName ?? session.conceptName ?? '',
            created_at: session.createdAt,
            updated_at: session.updatedAt,
            payload_json: JSON.stringify(session),
          });
        }
        if (index.activeId) kvSet(db, 'active_creative_id', index.activeId);
      } catch {
        /* skip */
      }
    }
  });

  tx();

  // 备份旧 JSON，避免下次误判
  const backupRoot = path.join(userDataDir, 'legacy-json-backup');
  try {
    if (!fs.existsSync(backupRoot)) fs.mkdirSync(backupRoot, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const dest = path.join(backupRoot, stamp);
    fs.mkdirSync(dest, { recursive: true });
    for (const p of [settingsPath, templatesPath]) {
      if (fs.existsSync(p)) {
        fs.renameSync(p, path.join(dest, path.basename(p)));
      }
    }
    for (const dir of [wbDir, csDir]) {
      if (fs.existsSync(dir)) {
        fs.renameSync(dir, path.join(dest, path.basename(dir)));
      }
    }
  } catch {
    // 备份失败不阻断；库已写入
  }

  return true;
}
