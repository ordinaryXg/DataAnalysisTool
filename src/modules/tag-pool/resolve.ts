import { BUILTIN_TAGS, listBuiltinTags } from './builtin-catalog';
import { getPresetEnabledTagIds } from './preset';
import type { CustomTag, TagPoolItem } from './types';

export function resolveTagCatalog(customTags: CustomTag[]): TagPoolItem[] {
  const customItems: TagPoolItem[] = customTags.map((t) => ({
    ...t,
    builtin: false,
  }));
  return [...listBuiltinTags(), ...customItems];
}

export function getEnabledTags(
  enabledTagIds: string[],
  customTags: CustomTag[],
): TagPoolItem[] {
  const map = new Map(resolveTagCatalog(customTags).map((t) => [t.id, t]));
  const out: TagPoolItem[] = [];
  for (const id of enabledTagIds) {
    const item = map.get(id);
    if (item) out.push(item);
  }
  return out;
}

/** 返回预置启用 id；自定义标签由调用方保留且不出现在此列表中即为禁用 */
export function restorePresetEnabledState(): string[] {
  return getPresetEnabledTagIds();
}

export function createCustomTagId(): string {
  return `custom.${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export { listBuiltinTags, BUILTIN_TAGS };
