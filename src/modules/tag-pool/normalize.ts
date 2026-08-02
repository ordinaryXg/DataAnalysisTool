import { getPresetEnabledTagIds } from './preset';
import { isTagDimension, type CustomTag, type TagDimension } from './types';

/** 旧版独立「IP 题材」维度并入题材 */
function coerceDimension(raw: unknown): TagDimension | null {
  if (raw === 'ip') return 'theme';
  return isTagDimension(raw) ? raw : null;
}

export function normalizeCustomTags(raw: unknown): CustomTag[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: CustomTag[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const id = typeof o.id === 'string' ? o.id.trim() : '';
    const label = typeof o.label === 'string' ? o.label.trim() : '';
    const dimension = coerceDimension(o.dimension);
    if (!id || !label || !dimension) continue;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ id, label, dimension });
  }
  return out;
}

/**
 * @param fallbackPresetWhenMissing raw 为 undefined/null 时回填预置；
 *        raw 为 [] 时保留空数组。
 */
export function normalizeEnabledTagIds(
  raw: unknown,
  validIds: Set<string>,
  fallbackPresetWhenMissing: boolean,
): string[] {
  if (raw === undefined || raw === null) {
    return fallbackPresetWhenMissing ? getPresetEnabledTagIds() : [];
  }
  if (!Array.isArray(raw)) {
    return fallbackPresetWhenMissing ? getPresetEnabledTagIds() : [];
  }
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of raw) {
    if (typeof id !== 'string' || !validIds.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/** 用户从标签池移除的内置标签 id（可经「恢复预置」清空） */
export function normalizeRemovedTagIds(
  raw: unknown,
  validBuiltinIds: Set<string>,
): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of raw) {
    if (typeof id !== 'string' || !validBuiltinIds.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}
