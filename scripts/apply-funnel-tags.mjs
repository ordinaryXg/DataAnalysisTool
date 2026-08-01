import fs from 'fs';

function loadMeta(name) {
  return JSON.parse(fs.readFileSync(`scripts/.tmp-funnel/${name}-meta.json`, 'utf8'));
}
function loadCatalog(name) {
  return fs.readFileSync(`scripts/.tmp-funnel/${name}.txt`, 'utf8');
}

const ix = loadMeta('interaction');
const cv = loadMeta('conversion');
const ct = loadMeta('cta');

const typeUnion = (keys) => keys.map((k) => `  | '${k}'`).join('\n');
const orderArr = (keys) => keys.map((k) => `  '${k}',`).join('\n');
const labelsRec = (labels) =>
  Object.entries(labels)
    .map(([k, v]) => `  ${k}: '${v.replace(/'/g, "\\'")}',`)
    .join('\n');

const typesPath = 'src/modules/tag-pool/types.ts';
let types = fs.readFileSync(typesPath, 'utf8');

// Replace TagDimension block through TAG_DIMENSION_LABELS
const dimStart = types.indexOf('export type TagDimension =');
const coreStart = types.indexOf('export type CoreGenreGroup =');
if (dimStart < 0 || coreStart < 0) throw new Error('dim markers missing');

const newDims = `export type TagDimension =
  | 'hook'
  | 'market'
  | 'audience'
  | 'channel'
  | 'language'
  | 'theme'
  | 'art_style'
  | 'core_genre'
  | 'interaction'
  | 'conversion'
  | 'cta';

export const TAG_DIMENSION_ORDER: TagDimension[] = [
  'hook',
  'market',
  'audience',
  'channel',
  'language',
  'theme',
  'art_style',
  'core_genre',
  'interaction',
  'conversion',
  'cta',
];

/** 创意定位 · 基本配置（每项必选且可多选） */
export const BASIC_CONFIG_DIMENSION_ORDER: TagDimension[] = [
  'market',
  'audience',
  'channel',
  'language',
  'theme',
  'art_style',
  'core_genre',
];

/** 创意定位五模块（顺序即向导内折叠顺序） */
export const POSITIONING_MODULE_ORDER = [
  'basic',
  'hook',
  'interaction',
  'conversion',
  'cta',
] as const;

export type PositioningModuleId = (typeof POSITIONING_MODULE_ORDER)[number];

export const POSITIONING_MODULE_LABELS: Record<PositioningModuleId, string> = {
  basic: '基本配置',
  hook: '钩子',
  interaction: '交互',
  conversion: '转化',
  cta: '号召',
};

export const POSITIONING_MODULE_DIMENSIONS: Record<PositioningModuleId, readonly TagDimension[]> = {
  basic: BASIC_CONFIG_DIMENSION_ORDER,
  hook: ['hook'],
  interaction: ['interaction'],
  conversion: ['conversion'],
  cta: ['cta'],
};

/** 创意定位全部维度（含渠道/语言） */
export const POSITIONING_DIMENSION_ORDER: TagDimension[] = TAG_DIMENSION_ORDER;

/** @deprecated 渠道/语言已并入创意定位基本配置 */
export const LAUNCH_DIMENSION_ORDER: TagDimension[] = [];

export const TAG_DIMENSION_LABELS: Record<TagDimension, string> = {
  hook: '钩子',
  market: '市场',
  audience: '受众',
  channel: '渠道',
  language: '语言',
  theme: '题材',
  art_style: '美术风格',
  core_genre: '玩法',
  interaction: '交互',
  conversion: '转化',
  cta: '号召',
};

`;

types = types.slice(0, dimStart) + newDims + types.slice(coreStart);

// Insert interaction/conversion/cta group types before ThemeGroup or after HookGroup labels
const themeGroupIdx = types.indexOf("/** 题材维度内分组");
if (themeGroupIdx < 0) throw new Error('theme group missing');

const funnelGroups = `
/** 交互标签分组 */
export type InteractionGroup =
${typeUnion(ix.groupKeys)};

export const INTERACTION_GROUP_ORDER: InteractionGroup[] = [
${orderArr(ix.groupKeys)}
];

export const INTERACTION_GROUP_LABELS: Record<InteractionGroup, string> = {
${labelsRec(ix.groupLabels)}
};

/** 转化标签分组 */
export type ConversionGroup =
${typeUnion(cv.groupKeys)};

export const CONVERSION_GROUP_ORDER: ConversionGroup[] = [
${orderArr(cv.groupKeys)}
];

export const CONVERSION_GROUP_LABELS: Record<ConversionGroup, string> = {
${labelsRec(cv.groupLabels)}
};

/** 号召（CTA）标签分组 */
export type CtaGroup =
${typeUnion(ct.groupKeys)};

export const CTA_GROUP_ORDER: CtaGroup[] = [
${orderArr(ct.groupKeys)}
];

export const CTA_GROUP_LABELS: Record<CtaGroup, string> = {
${labelsRec(ct.groupLabels)}
};

`;

types = types.slice(0, themeGroupIdx) + funnelGroups + types.slice(themeGroupIdx);

// Update TagPoolItem group union
types = types.replace(
  /group\?: CoreGenreGroup \| HookGroup \| ThemeGroup;/,
  "group?: CoreGenreGroup | HookGroup | ThemeGroup | InteractionGroup | ConversionGroup | CtaGroup;",
);
types = types.replace(
  '/** core_genre → CoreGenreGroup；hook → HookGroup；theme → ThemeGroup */',
  '/** 分组：品类 / 钩子 / 题材 / 交互 / 转化 / 号召 */',
);

fs.writeFileSync(typesPath, types, 'utf8');

// Patch catalog: remove retired dimensions, append funnel tags
const catalogPath = 'src/modules/tag-pool/builtin-catalog.ts';
let catalog = fs.readFileSync(catalogPath, 'utf8');

catalog = catalog.replace(
  /import type \{[\s\S]*?\} from '\.\/types';/,
  `import type {
  ConversionGroup,
  CoreGenreGroup,
  CtaGroup,
  HookGroup,
  InteractionGroup,
  TagDimension,
  TagPoolItem,
  ThemeGroup,
} from './types';
`,
);
catalog = catalog.replace(
  /group\?: CoreGenreGroup \| HookGroup \| ThemeGroup;/,
  'group?: CoreGenreGroup | HookGroup | ThemeGroup | InteractionGroup | ConversionGroup | CtaGroup;',
);

// Remove platform / mechanic / monetization / intensity / emerging (through end of array)
const cutAt = catalog.indexOf('  // —— 平台 ——');
const endArr = catalog.lastIndexOf('\n]);');
if (cutAt < 0 || endArr < 0) throw new Error('catalog cut markers missing');
const head = catalog.slice(0, cutAt).replace(/[ \t]+$/m, '');
const append = `  // —— 交互 ——
${loadCatalog('interaction')}

  // —— 转化 ——
${loadCatalog('conversion')}

  // —— 号召 CTA ——
${loadCatalog('cta')}
`;
catalog = `${head}${append}\n]);\n\nexport function listBuiltinTags(): TagPoolItem[] {\n  return BUILTIN_TAGS;\n}\n`;

catalog = catalog.replace('// —— 核心品类：', '// —— 玩法 · ');
catalog = catalog.replace(
  '// —— 渠道（投放埋点用，不进创意定位）——',
  '// —— 渠道 ——',
);
catalog = catalog.replace(
  '// —— 语言（投放埋点用，不进创意定位）——',
  '// —— 语言 ——',
);

fs.writeFileSync(catalogPath, catalog, 'utf8');
console.log('types+catalog applied');
console.log({
  ix: ix.count,
  cv: cv.count,
  cta: ct.count,
  leftoverPlatform: (catalog.match(/dimension: 'platform'/g) || []).length,
  leftoverIntensity: (catalog.match(/dimension: 'intensity'/g) || []).length,
  leftoverMechanic: (catalog.match(/dimension: 'mechanic'/g) || []).length,
});
