import {
  AUDIENCE_LABELS,
  CREATIVE_MATRIX,
  DEFAULT_TRACKING_EVENTS,
  GENRE_LABELS,
  GESTURE_LABELS,
  MARKET_LABELS,
  type CreativeAudience,
  type CreativeGenre,
  type CreativeGesture,
  type CreativeMarket,
} from '../shared/creative-matrix';

export type StoryPhase = 'hook' | 'interact' | 'feedback' | 'cta';

export interface StoryboardBeat {
  index: number;
  timeRange: string;
  action: string;
  description: string;
  note: string;
  phase: StoryPhase;
}

export interface CreativeBriefBlock {
  competitorRef: string;
  creativeBrief: string;
  artDirection: string;
}

export interface AssetSkeleton {
  scenes: string[];
  characters: string[];
  ui: string[];
  vfx: string[];
  audio: string[];
}

export interface LaunchSpec {
  channels: string;
  languages: string;
}

export interface CreativeScriptDoc {
  id: string;
  conceptName: string;
  genre: CreativeGenre;
  market: CreativeMarket;
  audience: CreativeAudience;
  hookDirection: string;
  gesture: string;
  durationSec: 60;
  brief: CreativeBriefBlock;
  storyboard: StoryboardBeat[];
  launch: LaunchSpec;
  trackingEvents: typeof DEFAULT_TRACKING_EVENTS;
  assetSkeleton: AssetSkeleton;
  iterationHint: string;
  exitChecks: { hookClear: boolean; first3sGrab: boolean };
}

export interface GenerateCreativeInput {
  genre: CreativeGenre;
  market: CreativeMarket;
  audience: CreativeAudience;
  gesture?: CreativeGesture;
  count?: number;
  /** 换一批时递增，改变变体选择 */
  batchSeed?: number;
}

const GENRE_DEFAULT_GESTURE: Record<CreativeGenre, Exclude<CreativeGesture, 'any'>> = {
  hypercasual: 'tap',
  casual: 'drag',
  midcore_slg: 'tap',
  hardcore: 'tap',
};

const ART_BY_GENRE: Record<CreativeGenre, string> = {
  hypercasual:
    '高饱和扁平色块、主体极大、文字极少；竖屏 9:16、主体居中；前 3 秒高光优先，风格服务「零门槛即时爽感」。',
  casual:
    '高饱和卡通/涂鸦风、反馈特效清晰；竖屏构图主体居中；前 3 秒高光 + 低门槛交互引导。',
  midcore_slg:
    '半写实或科幻写实、冷灰+霓虹点缀；竖屏主体居中；副玩法高光前置，末段必须锚定真实核心循环画面。',
  hardcore:
    '角色/装备高光优先：预渲染截图作背景层 + 矢量交互叠加以控包体；竖屏 9:16；前 3 秒视觉冲击拉满。',
};

const COMPETITOR_BY_GENRE: Record<CreativeGenre, string> = {
  hypercasual: '同品类超休闲 Playable/短视频：单指操作、即时奖励、极短循环。',
  casual: '同品类休闲 3P Playable Endcard：视频前段高光 + 末尾可玩互动（纯展示型为主流对照）。',
  midcore_slg: '同品类 SLG：副玩法引流常见；差异化在于末段锚定建造/布阵/联盟，而非纯跑酷收尾。',
  hardcore: '同品类 RPG/FPS：角色展示或射击爽感为主；对照「货不对板」假广告风险。',
};

const AUDIENCE_TONE: Record<
  CreativeAudience,
  { briefSuffix: string; ctaLine: string; interactBias: string }
> = {
  mass: {
    briefSuffix: '面向泛量用户：少术语、强视觉、操作一步就能懂。',
    ctaLine: '现在上手，马上变强',
    interactBias: '每一步都有金币/特效正反馈，避免策略说明。',
  },
  core: {
    briefSuffix: '面向品类核心玩家：保留更深一层决策或养成反馈。',
    ctaLine: '进入完整策略/养成',
    interactBias: '在可完成前提下加一次轻量决策（选配/布阵/装备）。',
  },
  competitor_return: {
    briefSuffix: '面向竞品回流：强调「比你玩过的更好/更快出结果」。',
    ctaLine: '回来看看新版本有多强',
    interactBias: '加入对比感文案或「秒超旧体验」的反馈峰值。',
  },
  lapsed: {
    briefSuffix: '面向老玩家召回：怀旧符号 + 新内容进化预告。',
    ctaLine: '你的进度还在，进化已准备好',
    interactBias: '用「熟悉角色/玩法升级」做情绪峰值。',
  },
};

const MARKET_LANG: Record<CreativeMarket, string> = {
  na: '英（可按投放增减）',
  jpkr: '日、韩、英',
  sea: '英、越、简中、繁中',
  mena: '英、阿、俄（可按投放增减）',
};

function resolveGesture(
  genre: CreativeGenre,
  gesture: CreativeGesture | undefined
): Exclude<CreativeGesture, 'any'> {
  if (!gesture || gesture === 'any') return GENRE_DEFAULT_GESTURE[genre];
  return gesture;
}

function pickHook(
  genre: CreativeGenre,
  market: CreativeMarket,
  variantIndex: number,
  batchSeed: number
): string {
  const cell = CREATIVE_MATRIX[market][genre];
  const pool = [cell.hook, ...cell.variants];
  const idx = Math.abs(variantIndex + batchSeed) % pool.length;
  return pool[idx];
}

function conceptName(
  hook: string,
  audience: CreativeAudience,
  variantIndex: number
): string {
  const prefixes = ['亲手', '60 秒', '末卡可玩', '高光前置'];
  const prefix = prefixes[variantIndex % prefixes.length];
  const aud = AUDIENCE_LABELS[audience];
  return `${prefix}·${hook}（${aud}）`;
}

function actionVerb(gesture: string): string {
  if (gesture === 'swipe') return '滑动';
  if (gesture === 'drag') return '拖拽';
  return '点击';
}

function buildStoryboard(
  hook: string,
  genre: CreativeGenre,
  audience: CreativeAudience,
  gesture: string
): StoryboardBeat[] {
  const verb = actionVerb(gesture);
  const tone = AUDIENCE_TONE[audience];
  const anchor =
    genre === 'midcore_slg'
      ? '末段切入真实核心循环画面（建造/布阵/联盟），避免副玩法收尾。'
      : genre === 'hardcore'
        ? '峰值放在角色进化/掉装/技能爆发，CTA 紧贴情绪最高点。'
        : '保持单一手势与高完成率，避免多指与长教学。';

  return [
    {
      index: 1,
      timeRange: '0–3s',
      action: '无',
      description: `自动高光：与「${hook}」相关的悬念/反差镜头（变形、爆发、反超等）。`,
      note: 'Hook 需有悬念/反差，对应埋点 DISPLAYED',
      phase: 'hook',
    },
    {
      index: 2,
      timeRange: '3–12s',
      action: `${verb}引导`,
      description: `出现明确手势提示，用户完成首次「${hook}」相关操作；${tone.interactBias}`,
      note: '交互零门槛，对应埋点 CHALLENGE_STARTED',
      phase: 'hook',
    },
    {
      index: 3,
      timeRange: '12–20s',
      action: `${verb}推进`,
      description: `进入核心循环演示：连续 2～3 次有效操作，即时反馈（资源/战力/收集）。`,
      note: '难度缓升，避免劝退',
      phase: 'interact',
    },
    {
      index: 4,
      timeRange: '20–28s',
      action: `${verb}/确认`,
      description: `中段挑战小高潮（解锁部件/过关节点/对比超越），强化「我在变强」。`,
      note: '对应埋点 CHALLENGE_PASS_25',
      phase: 'interact',
    },
    {
      index: 5,
      timeRange: '28–36s',
      action: `${verb}深化`,
      description: `第二层爽点：组合/升级/连击；操作次数累计进入中后段。`,
      note: '保持可完成性',
      phase: 'interact',
    },
    {
      index: 6,
      timeRange: '36–45s',
      action: `${verb}收束`,
      description: `交互段收束：完成关键拼装/决策/清屏，准备进入反馈演出。`,
      note: '对应埋点 CHALLENGE_PASS_50',
      phase: 'interact',
    },
    {
      index: 7,
      timeRange: '45–55s',
      action: '少操作/自动演出',
      description: `反馈峰值：进化、掉装、资源暴涨或社交比较；${anchor}`,
      note: '对齐埋点 CHALLENGE_SOLVED / ENDCARD_SHOWN',
      phase: 'feedback',
    },
    {
      index: 8,
      timeRange: '55–60s',
      action: `${verb} CTA`,
      description: `CTA 居中（距边缘 ≥48px）：「${tone.ctaLine}」；诱导完成转化。`,
      note: '对齐埋点 CTA_CLICKED',
      phase: 'cta',
    },
  ];
}

function buildAssetSkeleton(hook: string, storyboard: StoryboardBeat[]): AssetSkeleton {
  const interactActions = storyboard
    .filter((b) => b.phase === 'interact' || b.phase === 'hook')
    .map((b) => b.action)
    .filter((a) => a !== '无');

  return {
    scenes: [`主场景（服务钩子「${hook}」）`, '反馈峰值背景层', 'CTA 底板场景'],
    characters: ['主角/核心展示体', '可选：敌对单位或对比对象', '可选：进化后形态'],
    ui: [
      '手势引导指尖/箭头',
      '进度/战力/资源条',
      '确认与 CTA 按钮',
      ...interactActions.slice(0, 2).map((a) => `交互控件：${a}`),
    ],
    vfx: ['首次操作反馈特效', 'PASS_25/50 节点特效', '反馈峰值大特效', 'CTA 呼吸高光'],
    audio: ['BGM loop（3–10s · <50KB）', '点击/吸附反馈音', '峰值演出音效', 'CTA 点击音'],
  };
}

function buildBrief(
  hook: string,
  genre: CreativeGenre,
  market: CreativeMarket,
  audience: CreativeAudience
): CreativeBriefBlock {
  const tone = AUDIENCE_TONE[audience];
  return {
    competitorRef: `来源：行业 Playable Endcard / 短视频主流套路；对象：${COMPETITOR_BY_GENRE[genre]}；市场侧重：${MARKET_LABELS[market]}。`,
    creativeBrief: `创意方向：视频前段高光 + 60s 可玩/强互动主路径；核心 Hook 单一清晰——「${hook}」。${tone.briefSuffix}受众：${AUDIENCE_LABELS[audience]}。`,
    artDirection: ART_BY_GENRE[genre],
  };
}

export function generateCreativeScripts(input: GenerateCreativeInput): CreativeScriptDoc[] {
  const count = Math.min(5, Math.max(3, input.count ?? 3));
  const batchSeed = input.batchSeed ?? 0;
  const gesture = resolveGesture(input.genre, input.gesture);
  const scripts: CreativeScriptDoc[] = [];

  for (let i = 0; i < count; i += 1) {
    const hook = pickHook(input.genre, input.market, i, batchSeed);
    const storyboard = buildStoryboard(hook, input.genre, input.audience, gesture);
    scripts.push({
      id: `cg-${input.market}-${input.genre}-${batchSeed}-${i}`,
      conceptName: conceptName(hook, input.audience, i + batchSeed),
      genre: input.genre,
      market: input.market,
      audience: input.audience,
      hookDirection: hook,
      gesture,
      durationSec: 60,
      brief: buildBrief(hook, input.genre, input.market, input.audience),
      storyboard,
      launch: {
        channels: 'AppLovin（主力）、Unity、Moloco（可按项目增减）',
        languages: MARKET_LANG[input.market],
      },
      trackingEvents: DEFAULT_TRACKING_EVENTS,
      assetSkeleton: buildAssetSkeleton(hook, storyboard),
      iterationHint: `同框架换皮：保持「${hook}」与 60s 四段结构，替换主题皮肤/角色；或仅换受众叙事做单变量 AB。`,
      exitChecks: { hookClear: true, first3sGrab: true },
    });
  }

  return scripts;
}

function mdTable(headers: string[], rows: string[][]): string {
  const head = `|${headers.join('|')}|`;
  const sep = `|${headers.map(() => '---').join('|')}|`;
  const body = rows.map((r) => `|${r.join('|')}|`).join('\n');
  return `${head}\n${sep}\n${body}`;
}

/** 导出为对齐机甲捏形框架的 Markdown 策划脚本 */
export function creativeScriptToMarkdown(doc: CreativeScriptDoc): string {
  const coord = `${GENRE_LABELS[doc.genre]} · ${MARKET_LABELS[doc.market]} · ${AUDIENCE_LABELS[doc.audience]} · 钩子：${doc.hookDirection}`;
  const sbRows = doc.storyboard.map((b) => [
    String(b.index),
    b.timeRange,
    b.action,
    b.description,
    b.note,
  ]);
  const trackRows = doc.trackingEvents.map((e, i) => [String(i + 1), e.timing, e.event]);
  const sceneRows = doc.assetSkeleton.scenes.map((n, i) => [String(i + 1), n, '（待补参考图）', '']);
  const charRows = doc.assetSkeleton.characters.map((n, i) => [
    String(i + 1),
    n,
    '（待补）',
    '',
    '',
    '',
    '',
  ]);
  const uiRows = doc.assetSkeleton.ui.map((n, i) => [String(i + 1), n, 'png', '（待定）', '']);
  const vfxRows = doc.assetSkeleton.vfx.map((n, i) => [String(i + 1), n, '（待定）', '', '']);
  const audioRows = doc.assetSkeleton.audio.map((n, i) => [String(i + 1), n, '', '', '']);

  return `# ${doc.conceptName}_策划脚本

> 流程：创意策划 → 资产拆解 → 素材落地 → 投放发行 → 数据验证 → 素材迭代
> 三维坐标：${coord}
> 手势：${GESTURE_LABELS[doc.gesture as CreativeGesture] ?? doc.gesture} · 时长：${doc.durationSec}s
> 模板定位：单人作业记录框架 · 由创意生成器自动填充①与②骨架

---

## ① 创意策划 (Creative Planning)

**目标**：基于三维矩阵选中的钩子方向，提炼单一清晰核心 Hook，落地 60s 概念脚本与微交互机制。

### 1. 参考竞品 / 创意简报（Creative Brief）

${mdTable(
  ['序号', '参考物', '内容说明', '形式', '验收要点'],
  [
    ['1', '参考竞品', doc.brief.competitorRef, '文档/表', '覆盖主要竞品主套路'],
    ['2', '创意简报', doc.brief.creativeBrief, '文档', '单页可读，Hook 单一清晰'],
    ['3', '资产风格定调', doc.brief.artDirection, '文档/风格板', '风格可执行、可对齐资产'],
  ]
)}

### 2. 概念脚本 / 分镜草图（60s）

${mdTable(['序号', '时间', '操作', '描述', '备注'], sbRows)}

### 3. 投放说明（Launch Spec）

${mdTable(
  ['序号', '类型', '选项', '备注'],
  [
    ['1', '渠道', doc.launch.channels, '可按项目增减'],
    ['2', '语言', doc.launch.languages, '可按目标市场增减'],
    ['3', '埋点', '9 个标准点位（见下表）', '口径统一可回收'],
  ]
)}

**埋点点位（默认）**

${mdTable(['序号', '触发时机', '事件名'], trackRows)}

- **退出检查**：
  - [${doc.exitChecks.hookClear ? 'x' : ' '}] 核心 Hook 单一清晰且明显差异化于竞品，前 3 秒能抓住目标用户注意力。

---

## ② 资产拆解 (Asset Breakdown)

**目标**：将创意结构化拆解为场景/角色/UI/特效/音频清单骨架（参考图与规格由制作环节补齐）。

### 1. 场景模型

${mdTable(['序号', '名称', '参考图', '备注'], sceneRows)}

### 2. 角色模型

${mdTable(['序号', '名称', '参考图', '面数', '动作', '合计大小', '备注'], charRows)}

### 3. UI

${mdTable(['序号', '名称', '格式', '分辨率', '备注'], uiRows)}

### 4. 特效（VFX）

${mdTable(['序号', '名称', '格式', '分辨率', '备注'], vfxRows)}

### 5. 音频（Audio）

${mdTable(['序号', '名称', '类型', '时长', '备注'], audioRows)}

- **退出检查**：
  - [ ] 五类资产清单完整无遗漏，且埋点规划已对齐数据验证需求。

---

## ③ 素材落地 (Material Production)

**目标**：按拆解清单完成制作，交付可玩原型并通过验收。

**交付检查**：
- [ ] 素材质量达标、可玩原型无阻塞 bug、包体/兼容/埋点可回收。

---

## ④ 投放发行 (Launch Approval)

**目标**：合规与策略审核；确认 AB 与 KPI 基准。

|序号|交付物|内容说明|形式|验收要点|
|---|---|---|---|---|
|1|Approval Sign-off|合规（无虚假奖励/诱导点击等）|文档|100% 合规|
|2|AB Test Matrix|建议单变量：受众叙事或末卡类型|表格|变量单一可对比|
|3|KPI Target Sheet|CTR/CVR/CPA/D7ROI（待填目标）|表格|有历史/行业依据|

---

## ⑤ 数据验证 (Data Validation)

|序号|指标|目标值|实测值|达标|备注|
|---|---|---|---|---|---|
|1|CTR|（待填）| | | |
|2|CPA|（待填）| | | |
|3|安装率 CVR|（待填）| | | |
|4|次留/7留|（待填）| | | |
|5|ROI|（待填）| | | |

---

## ⑥ 素材迭代 (Material Iteration)

|维度|结论 / 方向|关键数据 / 说明|
|---|---|---|
|下版迭代方向|${doc.iterationHint}|生成器预填；投放后用实测替换|

---

**填空与适配建议**

> 单一卖点原则：每个素材只讲一件事。
> 门禁式自控：上一阶段退出检查未过，不进下一阶段。
> 小流量、控变量：数据验证阶段单变量测试。
`;
}

export function creativeScriptsToMarkdownBundle(docs: CreativeScriptDoc[]): string {
  return docs.map((d, i) => `<!-- 变体 ${i + 1}/${docs.length} -->\n${creativeScriptToMarkdown(d)}`).join('\n\n---\n\n');
}
