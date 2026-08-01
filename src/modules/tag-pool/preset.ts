import { listBuiltinTags } from './builtin-catalog';
import { buildGenericPresetEnabledTagIds } from './defaults';

/** 默认启用：各维度通用子集（偏买量/通用） */
export const PRESET_ENABLED_TAG_IDS: readonly string[] = buildGenericPresetEnabledTagIds();

export function getPresetEnabledTagIds(): string[] {
  return [...PRESET_ENABLED_TAG_IDS];
}

export function assertPresetSubsetOfBuiltin(): void {
  const ids = new Set(listBuiltinTags().map((t) => t.id));
  for (const id of PRESET_ENABLED_TAG_IDS) {
    if (!ids.has(id)) throw new Error(`preset id missing in builtin: ${id}`);
  }
}
