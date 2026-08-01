import { getBuiltinTemplates, getDefaultTemplate } from '../../modules/diagnosis';
import type { StrategyTemplate } from '../../shared/types';
import type { AppDatabase } from '../db/database';
import { kvGet, kvSet } from '../db/database';

function cloneTemplate(t: StrategyTemplate): StrategyTemplate {
  return { ...t, rules: t.rules.map((r) => ({ ...r })) };
}

export class TemplateStore {
  private readonly db: AppDatabase;
  private data: { templates: StrategyTemplate[]; activeId: string };

  constructor(db: AppDatabase) {
    this.db = db;
    this.data = { templates: [], activeId: '' };
  }

  ensureDefaults(): void {
    this.loadFromDb();
    if (this.data.templates.length === 0) {
      const builtins = getBuiltinTemplates();
      this.data = {
        templates: builtins.map(cloneTemplate),
        activeId: builtins[0].id,
      };
      this.persistAll();
      return;
    }
    this.syncBuiltinsFromCode();
    if (!this.data.activeId || !this.data.templates.some((t) => t.id === this.data.activeId)) {
      this.data.activeId = getDefaultTemplate().id;
    }
    this.persistAll();
  }

  private syncBuiltinsFromCode(): void {
    const builtins = getBuiltinTemplates();
    for (const builtin of builtins) {
      const idx = this.data.templates.findIndex((t) => t.id === builtin.id);
      if (idx < 0) {
        this.data.templates.push(cloneTemplate(builtin));
      } else if (this.data.templates[idx].builtin) {
        this.data.templates[idx] = cloneTemplate(builtin);
      }
    }
  }

  list(): StrategyTemplate[] {
    return this.data.templates.map(cloneTemplate);
  }

  get(id: string): StrategyTemplate | undefined {
    const found = this.data.templates.find((t) => t.id === id);
    if (!found) return undefined;
    return cloneTemplate(found);
  }

  save(template: StrategyTemplate): void {
    const idx = this.data.templates.findIndex((t) => t.id === template.id);
    if (idx >= 0) {
      const existing = this.data.templates[idx];
      this.data.templates[idx] = existing.builtin
        ? { ...template, builtin: true }
        : { ...template, builtin: template.builtin ?? false };
    } else {
      this.data.templates.push({ ...template, builtin: template.builtin ?? false });
    }
    this.persistAll();
  }

  remove(id: string): void {
    const target = this.data.templates.find((t) => t.id === id);
    if (!target) return;
    if (target.builtin) {
      throw new Error('内置模板不可删除');
    }
    this.data.templates = this.data.templates.filter((t) => t.id !== id);
    if (this.data.activeId === id) {
      this.data.activeId = getDefaultTemplate().id;
    }
    this.persistAll();
  }

  getActiveId(): string {
    return this.data.activeId;
  }

  setActiveId(id: string): void {
    if (!this.data.templates.some((t) => t.id === id)) {
      throw new Error(`模板不存在：${id}`);
    }
    this.data.activeId = id;
    kvSet(this.db, 'active_template_id', id);
  }

  private loadFromDb(): void {
    const rows = this.db
      .prepare('SELECT payload_json FROM strategy_templates')
      .all() as { payload_json: string }[];
    const templates: StrategyTemplate[] = [];
    for (const row of rows) {
      try {
        templates.push(JSON.parse(row.payload_json) as StrategyTemplate);
      } catch {
        /* skip */
      }
    }
    const activeId = kvGet(this.db, 'active_template_id') ?? '';
    this.data = { templates, activeId };
  }

  private persistAll(): void {
    const tx = this.db.transaction(() => {
      this.db.prepare('DELETE FROM strategy_templates').run();
      const ins = this.db.prepare(
        'INSERT INTO strategy_templates (id, builtin, payload_json) VALUES (?, ?, ?)',
      );
      for (const t of this.data.templates) {
        ins.run(t.id, t.builtin ? 1 : 0, JSON.stringify(t));
      }
      kvSet(this.db, 'active_template_id', this.data.activeId);
    });
    tx();
  }
}
