import { listBuiltinTags } from './builtin-catalog';
import { getEnabledTags } from './resolve';
import {
  POSITIONING_DIMENSION_ORDER,
  SESSION_TAG_DIMENSION_ORDER,
  TAG_DIMENSION_ORDER,
  type CustomTag,
  type TagDimension,
} from './types';

/**
 * 各维度「通用」首选标签：
 * - 用于标签池预置启用集补齐
 * - 用于创意定位：每维度默认至少选中一个（且必须已启用）
 */
export const DIMENSION_DEFAULT_TAG_IDS: Record<TagDimension, string> = {
  hook: 'hook.g08_07',
  market: 'market.sea',
  audience: 'audience.mass',
  channel: 'channel.applovin',
  language: 'language.en',
  theme: 'theme.fantasy',
  art_style: 'art.cartoon',
  core_genre: 'core.casual',
  interaction: 'interact.g01_01',
  conversion: 'convert.g01_01',
  cta: 'cta.g01_01',
};

/** 各维度预置启用的通用子集（偏通用、买量常见） */
export const DIMENSION_PRESET_TAG_IDS: Record<TagDimension, readonly string[]> = {
  hook: [
    'hook.g01_01',
    'hook.g04_01',
    'hook.g05_01',
    'hook.g07_01',
    'hook.g08_07',
    'hook.g09_01',
    'hook.g11_05',
    'hook.g17_02',
  ],
  market: [
    'market.na',
    'market.jpkr',
    'market.sea',
    'market.mena',
    'market.eu',
    'market.latam',
    'market.india',
    'market.cn',
    'market.twhkmo',
    'market.ru',
    'market.anz',
    'market.global',
  ],
  audience: [
    'audience.mass',
    'audience.core',
    'audience.competitor_return',
    'audience.lapsed',
    'audience.whale_potential',
    'audience.light_try',
    'audience.hardcore',
    'audience.female',
    'audience.anime',
    'audience.senior',
    'audience.family',
    'audience.new_server',
  ],
  channel: [
    'channel.applovin',
    'channel.unity',
    'channel.moloco',
    'channel.mintegral',
    'channel.meta',
    'channel.google',
    'channel.tiktok',
    'channel.ironsource',
  ],
  language: [
    'language.en',
    'language.zh_hans',
    'language.zh_hant',
    'language.ja',
    'language.ko',
    'language.ar',
    'language.vi',
    'language.es',
  ],
  theme: [
    'theme.fantasy',
    'theme.anime',
    'theme.xianxia',
    'theme.sanguo',
    'ip.original',
    'ip.hog',
    'ip.lol',
    'ip.genshin',
    'ip.sanguo',
    'ip.pokemon',
  ],
  art_style: ['art.cartoon', 'art.2d', 'art.3d', 'art.anime_render'],
  core_genre: [
    'core.casual',
    'core.hypercasual',
    'core.match3',
    'core.slg',
    'core.idle_rpg',
    'core.card_rpg',
  ],
  interaction: [
    'interact.g01_01',
    'interact.g02_01',
    'interact.g03_01',
    'interact.g04_02',
    'interact.g08_01',
  ],
  conversion: [
    'convert.g01_01',
    'convert.g02_01',
    'convert.g04_01',
    'convert.g05_01',
  ],
  cta: ['cta.g01_01', 'cta.g01_05', 'cta.g02_01', 'cta.g06_01'],
};

/** 合并各维度通用预置（去重，保持维度顺序） */
export function buildGenericPresetEnabledTagIds(): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const dim of TAG_DIMENSION_ORDER) {
    for (const id of DIMENSION_PRESET_TAG_IDS[dim]) {
      if (seen.has(id)) continue;
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/**
 * 创意定位默认选中：对每个「有已启用标签」的维度，选中 1 个
 * （优先 DIMENSION_DEFAULT_TAG_IDS，否则该维度第一个已启用项）
 */
export function pickDefaultSelectedTagIds(
  enabledTagIds: string[],
  customTags: CustomTag[] = [],
): string[] {
  const enabled = getEnabledTags(enabledTagIds, customTags);
  const byDim = new Map<TagDimension, typeof enabled>();
  for (const tag of enabled) {
    const list = byDim.get(tag.dimension) ?? [];
    list.push(tag);
    byDim.set(tag.dimension, list);
  }
  const out: string[] = [];
  for (const dim of POSITIONING_DIMENSION_ORDER) {
    const list = byDim.get(dim);
    if (!list?.length) continue;
    const preferred = DIMENSION_DEFAULT_TAG_IDS[dim];
    const pick = list.find((t) => t.id === preferred) ?? list[0];
    out.push(pick.id);
  }
  return out;
}

/**
 * 将已选标签限制在启用集内（基本配置 + 漏斗维度均可保留）；
 * 仅对创意定位「基本配置」维度补默认项。
 */
export function syncSelectedWithEnabledPool(
  selectedTagIds: string[],
  enabledTagIds: string[],
  customTags: CustomTag[] = [],
): string[] {
  const enabled = getEnabledTags(enabledTagIds, customTags);
  const enabledIdSet = new Set(enabled.map((t) => t.id));
  const keepIds = new Set(
    enabled
      .filter((t) => SESSION_TAG_DIMENSION_ORDER.includes(t.dimension))
      .map((t) => t.id),
  );
  const kept = selectedTagIds.filter(
    (id) =>
      enabledIdSet.has(id) &&
      keepIds.has(id) &&
      !id.startsWith('gesture.') &&
      !id.startsWith('platform.') &&
      !id.startsWith('intensity.') &&
      !id.startsWith('mech.') &&
      !id.startsWith('monetization.') &&
      !id.startsWith('emerging.'),
  );

  const selectedByDim = new Set(
    enabled.filter((t) => kept.includes(t.id)).map((t) => t.dimension),
  );
  const byDim = new Map<TagDimension, typeof enabled>();
  for (const tag of enabled) {
    if (!POSITIONING_DIMENSION_ORDER.includes(tag.dimension)) continue;
    const list = byDim.get(tag.dimension) ?? [];
    list.push(tag);
    byDim.set(tag.dimension, list);
  }

  const next = [...kept];
  for (const dim of POSITIONING_DIMENSION_ORDER) {
    const list = byDim.get(dim);
    if (!list?.length) continue;
    if (selectedByDim.has(dim)) continue;
    const preferred = DIMENSION_DEFAULT_TAG_IDS[dim];
    const pick = list.find((t) => t.id === preferred) ?? list[0];
    next.push(pick.id);
  }
  return next;
}

/**
 * 非空启用集时：确保每个维度至少启用一个通用标签。
 * 空数组表示用户主动全关，不补。
 * @param removedTagIds 已从池中移除的内置标签，补默认时跳过
 */
export function ensureEnabledCoversDimensions(
  enabledTagIds: string[],
  removedTagIds: string[] = [],
): string[] {
  if (enabledTagIds.length === 0) return enabledTagIds;
  const removed = new Set(removedTagIds);
  const scrubbed = enabledTagIds.filter(
    (id) =>
      !removed.has(id) &&
      !id.startsWith('gesture.') &&
      !id.startsWith('platform.') &&
      !id.startsWith('intensity.') &&
      !id.startsWith('mech.') &&
      !id.startsWith('monetization.') &&
      !id.startsWith('emerging.'),
  );
  const enabled = new Set(scrubbed);
  const builtin = listBuiltinTags().filter((t) => !removed.has(t.id));
  const covered = new Set(
    builtin.filter((t) => enabled.has(t.id)).map((t) => t.dimension),
  );
  const next = [...scrubbed];
  for (const dim of TAG_DIMENSION_ORDER) {
    if (covered.has(dim)) continue;
    if (!builtin.some((t) => t.dimension === dim)) continue;
    const def = DIMENSION_DEFAULT_TAG_IDS[dim];
    const candidates = builtin.filter((t) => t.dimension === dim);
    const pick =
      (def && !removed.has(def) && candidates.find((t) => t.id === def)) ||
      candidates[0];
    if (pick && !enabled.has(pick.id)) {
      next.push(pick.id);
      enabled.add(pick.id);
    }
  }
  return next;
}
