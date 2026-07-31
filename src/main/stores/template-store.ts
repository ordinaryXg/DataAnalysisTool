import { app } from 'electron';
import fs from 'fs';
import path from 'path';
import { getBuiltinTemplates, getDefaultTemplate } from '../../modules/diagnosis';
import type { StrategyTemplate } from '../../shared/types';

export type TemplateStoreData = {
  templates: StrategyTemplate[];
  activeId: string;
};

function cloneTemplate(t: StrategyTemplate): StrategyTemplate {
  return { ...t, rules: t.rules.map((r) => ({ ...r })) };
}

export class TemplateStore {
  private readonly filePath: string;
  private data: TemplateStoreData;

  constructor(filePath?: string) {
    this.filePath = filePath ?? path.join(app.getPath('userData'), 'strategy-templates.json');
    this.data = { templates: [], activeId: '' };
  }

  ensureDefaults(): void {
    if (!fs.existsSync(this.filePath)) {
      const builtins = getBuiltinTemplates();
      this.data = {
        templates: builtins.map(cloneTemplate),
        activeId: builtins[0].id,
      };
      this.persist();
      return;
    }

    this.load();
    this.syncBuiltinsFromCode();
    if (!this.data.activeId || !this.data.templates.some((t) => t.id === this.data.activeId)) {
      this.data.activeId = getDefaultTemplate().id;
    }
    this.persist();
  }

  /** 用代码中的内置定义补齐/刷新 builtin（不覆盖用户自建模板） */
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
      this.data.activeId = getDefaultTemplate().id;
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
