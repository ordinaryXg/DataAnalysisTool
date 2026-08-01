import {
  BASIC_CONFIG_DIMENSION_ORDER,
  TAG_DIMENSION_LABELS,
  listBuiltinTags,
} from '../tag-pool';
import type { CreativeScriptDoc } from './generator';
import { displayRefImageLabel } from './ref-image';
import {
  GESTURE_LABELS,
  GENRE_LABELS,
  MARKET_LABELS,
  AUDIENCE_LABELS,
  type CreativeGesture,
} from './matrix';

function formatTagIds(ids: string[]): string {
  if (!ids?.length) return '';
  const map = new Map(listBuiltinTags().map((t) => [t.id, t.label]));
  return ids.map((id) => map.get(id) ?? id).join('、');
}

export function mdTable(headers: string[], rows: string[][]): string {
  const head = `|${headers.join('|')}|`;
  const sep = `|${headers.map(() => '---').join('|')}|`;
  const body = rows.map((r) => `|${r.join('|')}|`).join('\n');
  return `${head}\n${sep}\n${body}`;
}

/** 内置导出 Markdown 模板（占位符见 CREATIVE_EXPORT_PLACEHOLDERS） */
export const DEFAULT_CREATIVE_EXPORT_TEMPLATE = `# {{conceptName}}_策划脚本

> 时长：{{durationSec}}s · 手势：{{gestureLabel}}
> 坐标摘要：{{coord}}

---

## 一、创意定位 · 基本配置

{{basicConfigTable}}

---

## 二、创意策划

### 1. 钩子 / 交互 / 转化 / 号召

{{funnelTable}}

### 2. 参考竞品 / Brief

{{briefTable}}

### 3. 分镜脚本（60s）

{{storyboardTable}}

---

## 三、投放与埋点

{{launchTable}}

**埋点点位**

{{trackingTable}}

- **退出检查**：
  - [{{exitCheckHook}}] 核心 Hook 单一清晰且明显差异化于竞品，前 3 秒能抓住目标用户注意力。

---

## 四、资产拆解

**目标**：将创意结构化拆解为场景/角色/UI/特效/音频清单骨架（参考图与规格由制作环节补齐）。

### 1. 场景模型

{{sceneTable}}

### 2. 角色模型

{{charTable}}

### 3. UI

{{uiTable}}

### 4. 特效（VFX）

{{vfxTable}}

### 5. 音频（Audio）

{{audioTable}}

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
|下版迭代方向|{{iterationHint}}|生成器预填；投放后用实测替换|

---

**填空与适配建议**

> 单一卖点原则：每个素材只讲一件事。
> 门禁式自控：上一阶段退出检查未过，不进下一阶段。
> 小流量、控变量：数据验证阶段单变量测试。
`;

export const CREATIVE_EXPORT_PLACEHOLDERS: { key: string; desc: string }[] = [
  { key: 'conceptName', desc: '概念名' },
  { key: 'coord', desc: '品类·市场·受众·钩子' },
  { key: 'gestureLabel', desc: '手势文案' },
  { key: 'durationSec', desc: '时长（秒）' },
  { key: 'basicConfigTable', desc: '基本配置表' },
  { key: 'funnelTable', desc: '钩子/交互/转化/号召表' },
  { key: 'briefTable', desc: '参考竞品与 Brief 表' },
  { key: 'storyboardTable', desc: '分镜表格' },
  { key: 'launchTable', desc: '投放说明表格' },
  { key: 'trackingTable', desc: '埋点表格' },
  { key: 'exitCheckHook', desc: '退出检查勾选（x 或空格）' },
  { key: 'sceneTable', desc: '场景资产表' },
  { key: 'charTable', desc: '角色资产表' },
  { key: 'uiTable', desc: 'UI 资产表' },
  { key: 'vfxTable', desc: '特效资产表' },
  { key: 'audioTable', desc: '音频资产表' },
  { key: 'iterationHint', desc: '迭代预填' },
];

export function getDefaultCreativeExportTemplate(): string {
  return DEFAULT_CREATIVE_EXPORT_TEMPLATE;
}

export function buildCreativeExportVars(doc: CreativeScriptDoc): Record<string, string> {
  const coord = `${GENRE_LABELS[doc.genre]} · ${MARKET_LABELS[doc.market]} · ${AUDIENCE_LABELS[doc.audience]} · 钩子：${doc.hookDirection}`;
  const attachNames =
    doc.brief.competitorAttachments?.map((a) => a.name).join('、') || '（无附件）';
  const snap = doc.positioningSnapshot ?? {};
  const basicConfigTable = mdTable(
    ['维度', '已选标签'],
    BASIC_CONFIG_DIMENSION_ORDER.map((dim) => {
      let text = (snap[dim] || '').trim();
      if (!text && dim === 'channel') text = formatTagIds(doc.launch.channelIds);
      if (!text && dim === 'language') text = formatTagIds(doc.launch.languageIds);
      return [TAG_DIMENSION_LABELS[dim], text || '—'];
    }),
  );
  const funnelTable = mdTable(
    ['环节', '已选标签'],
    [
      ['钩子', doc.hookDirection || '—'],
      ['交互', doc.interactionDirection || '—'],
      ['转化', doc.conversionDirection || '—'],
      ['号召', doc.ctaDirection || '—'],
    ],
  );
  const sbRows = doc.storyboard.map((b) => [
    String(b.index),
    b.timeRange,
    b.action,
    b.description,
    b.note,
  ]);
  const trackRows = doc.trackingEvents.map((e, i) => [String(i + 1), e.timing, e.event]);
  const sceneRows = doc.assetSkeleton.scenes.map((r, i) => [
    String(i + 1),
    r.name,
    displayRefImageLabel(r.refImage),
    r.note,
  ]);
  const charRows = doc.assetSkeleton.characters.map((r, i) => [
    String(i + 1),
    r.name,
    displayRefImageLabel(r.refImage),
    r.polyCount,
    r.animation,
    r.totalSize,
    r.note,
  ]);
  const uiRows = doc.assetSkeleton.ui.map((r, i) => [
    String(i + 1),
    r.name,
    r.format,
    r.resolution,
    r.note,
  ]);
  const vfxRows = doc.assetSkeleton.vfx.map((r, i) => [
    String(i + 1),
    r.name,
    r.format,
    r.resolution,
    r.note,
  ]);
  const audioRows = doc.assetSkeleton.audio.map((r, i) => [
    String(i + 1),
    r.name,
    r.type,
    r.duration,
    r.note,
  ]);
  const channelText = formatTagIds(doc.launch.channelIds);
  const languageText = formatTagIds(doc.launch.languageIds);

  return {
    conceptName: doc.conceptName,
    coord,
    gestureLabel: GESTURE_LABELS[doc.gesture as CreativeGesture] ?? doc.gesture,
    durationSec: String(doc.durationSec),
    basicConfigTable,
    funnelTable,
    briefTable: mdTable(
      ['项目', '内容'],
      [
        ['参考竞品', doc.brief.competitorRef || '—'],
        ['附件', attachNames],
        ['创意 Brief', doc.brief.creativeBrief || '—'],
      ],
    ),
    storyboardTable: mdTable(['序号', '时间', '引导动作', '描述', '备注'], sbRows),
    launchTable: mdTable(
      ['序号', '类型', '选项', '备注'],
      [
        ['1', '渠道', channelText || '（未选）', '可按项目增减'],
        ['2', '语言', languageText || '（未选）', '可按目标市场增减'],
        ['3', '埋点', '9 个标准点位（见下表）', '口径统一可回收'],
      ],
    ),
    trackingTable: mdTable(['序号', '触发时机', '事件名'], trackRows),
    exitCheckHook: doc.exitChecks.hookClear ? 'x' : ' ',
    sceneTable: mdTable(['序号', '名称', '参考图', '备注'], sceneRows),
    charTable: mdTable(
      ['序号', '名称', '参考图', '面数', '动作', '合计大小', '备注'],
      charRows,
    ),
    uiTable: mdTable(['序号', '名称', '格式', '分辨率', '备注'], uiRows),
    vfxTable: mdTable(['序号', '名称', '格式', '分辨率', '备注'], vfxRows),
    audioTable: mdTable(['序号', '名称', '类型', '时长', '备注'], audioRows),
    iterationHint: doc.iterationHint,
  };
}

/** 将 {{key}} 替换为变量；未知 key 置空 */
export function applyCreativeExportTemplate(
  template: string,
  vars: Record<string, string>,
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_m, key: string) => vars[key] ?? '');
}

export function renderCreativeExportMarkdown(
  doc: CreativeScriptDoc,
  template?: string | null,
): string {
  const tpl = template?.trim() ? template : DEFAULT_CREATIVE_EXPORT_TEMPLATE;
  return applyCreativeExportTemplate(tpl, buildCreativeExportVars(doc));
}
