import {
  resolveTagCatalog,
  type CustomTag,
  type TagPoolItem,
} from '../tag-pool';
import type {
  CreativeAudience,
  CreativeGenre,
  CreativeGesture,
  CreativeMarket,
} from './matrix';

/** 从已选标签推导生成器矩阵参数（多选时取第一个匹配，缺省用默认） */
export function deriveCreativeParams(
  selectedTagIds: string[],
  customTags: CustomTag[] = [],
): {
  genre: CreativeGenre;
  market: CreativeMarket;
  audience: CreativeAudience;
  gesture: CreativeGesture;
  hooks: string[];
  selectedTags: TagPoolItem[];
} {
  const catalog = resolveTagCatalog(customTags);
  const byId = new Map(catalog.map((t) => [t.id, t]));
  const selected = selectedTagIds
    .map((id) => byId.get(id))
    .filter((t): t is TagPoolItem => !!t);

  const has = (id: string) => selectedTagIds.includes(id);
  const labelsOf = (dim: TagPoolItem['dimension']) =>
    selected.filter((t) => t.dimension === dim).map((t) => t.label);

  let genre: CreativeGenre = 'casual';
  if (
    has('core.hypercasual') ||
    has('intensity.hypercasual') ||
    selected.some((t) => t.label === '超休闲')
  ) {
    genre = 'hypercasual';
  } else if (
    has('core.slg') ||
    has('core.sandbox_slg') ||
    has('intensity.midcore') ||
    selected.some((t) => t.dimension === 'core_genre' && t.group === 'strategy')
  ) {
    genre = 'midcore_slg';
  } else if (
    has('core.fps') ||
    has('core.arpg') ||
    has('intensity.hardcore') ||
    selected.some((t) => t.label.includes('RPG') || t.label === 'FPS')
  ) {
    genre = 'hardcore';
  } else if (has('core.casual') || has('intensity.casual')) {
    genre = 'casual';
  }

  // 矩阵仍为四档市场：扩展标签映射到最近矩阵格
  let market: CreativeMarket = 'sea';
  if (has('market.na') || has('market.latam') || has('market.anz')) market = 'na';
  else if (has('market.jpkr') || has('market.cn') || has('market.twhkmo')) market = 'jpkr';
  else if (has('market.mena') || has('market.eu') || has('market.ru')) market = 'mena';
  else if (
    has('market.sea') ||
    has('market.india') ||
    has('market.global')
  ) {
    market = 'sea';
  }

  let audience: CreativeAudience = 'mass';
  if (has('audience.core') || has('audience.hardcore') || has('audience.whale_potential')) {
    audience = 'core';
  } else if (has('audience.competitor_return')) {
    audience = 'competitor_return';
  } else if (has('audience.lapsed') || has('audience.new_server')) {
    audience = 'lapsed';
  } else if (
    has('audience.mass') ||
    has('audience.light_try') ||
    has('audience.female') ||
    has('audience.anime') ||
    has('audience.senior') ||
    has('audience.family')
  ) {
    audience = 'mass';
  }

  // 手势维度已移除：始终按品类默认手势解析（传 any）
  const gesture: CreativeGesture = 'any';

  const hooks = labelsOf('hook');

  return { genre, market, audience, gesture, hooks, selectedTags: selected };
}
