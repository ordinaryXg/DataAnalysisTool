import { app } from 'electron';
import fs from 'fs';
import path from 'path';
import { getDefaultTemplate } from '../core/default-template';
import type { StrategyTemplate } from '../shared/types';

export type TemplateStoreData = {
  templates: StrategyTemplate[];
  activeId: string;
};

export class TemplateStore {
  private readonly filePath: string;
  private data: TemplateStoreData;

  constructor(filePath?: string) {
    this.filePath = filePath ?? path.join(app.getPath('userData'), 'strategy-templates.json');
    this.data = { templates: [], activeId: '' };
  }

  ensureDefaults(): void {
    if (!fs.existsSync(this.filePath)) {
      const builtin = getDefaultTemplate();
      this.data = {
        templates: [builtin],
        activeId: builtin.id,
      };
      this.persist();
      return;
    }

    this.load();

    const builtin = getDefaultTemplate();
    const hasBuiltin = this.data.templates.some((t) => t.id === builtin.id);
    if (!hasBuiltin) {
      this.data.templates.unshift(builtin);
    }
    if (!this.data.activeId || !this.data.templates.some((t) => t.id === this.data.activeId)) {
      this.data.activeId = builtin.id;
    }
    this.persist();
  }

  list(): StrategyTemplate[] {
    return this.data.templates.map((t) => ({ ...t, rules: t.rules.map((r) => ({ ...r })) }));
  }

  get(id: string): StrategyTemplate | undefined {
    const found = this.data.templates.find((t) => t.id === id);
    if (!found) return undefined;
    return { ...found, rules: found.rules.map((r) => ({ ...r })) };
  }

  save(template: StrategyTemplate): void {
    const idx = this.data.templates.findIndex((t) => t.id === template.id);
    if (idx >= 0) {
      const existing = this.data.templates[idx];
      // 内置模板可改阈值，但保留 builtin；另存为应使用新 id
      this.data.templates[idx] = existing.builtin
        ? { ...template, builtin: true }
        : { ...template, builtin: template.builtin ?? false };
    } else {
      this.data.templates.push({ ...template, builtin: template.builtin ?? false });
    }
    this.persist();
  }

  remove(id: string): void {
    const target = this.data.templates.find((t) => t.id === id);
    if (!target) return;
    if (target.builtin) {
      throw new Error('内置模板不可删除');
    }
    this.data.templates = this.data.templates.filter((t) => t.id !== id);
    if (this.data.activeId === id) {
      const builtin = getDefaultTemplate();
      this.data.activeId = builtin.id;
    }
    this.persist();
  }

  getActiveId(): string {
    return this.data.activeId;
  }

  setActiveId(id: string): void {
    if (!this.data.templates.some((t) => t.id === id)) {
      throw new Error(`模板不存在：${id}`);
    }
    this.data.activeId = id;
    this.persist();
  }

  private load(): void {
    const raw = fs.readFileSync(this.filePath, 'utf8');
    const parsed = JSON.parse(raw) as TemplateStoreData;
    this.data = {
      templates: Array.isArray(parsed.templates) ? parsed.templates : [],
      activeId: typeof parsed.activeId === 'string' ? parsed.activeId : '',
    };
  }

  private persist(): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf8');
  }
}
