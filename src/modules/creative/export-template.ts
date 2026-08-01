import { listBuiltinTags } from '../tag-pool';
import type { CreativeScriptDoc } from './generator';
import {
  AUDIENCE_LABELS,
  GESTURE_LABELS,
  GENRE_LABELS,
  MARKET_LABELS,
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

> 流程：创意策划 → 资产拆解 → 素材落地 → 投放发行 → 数据验证 → 素材迭代
> 三维坐标：{{coord}}
> 手势：{{gestureLabel}} · 时长：{{durationSec}}s
> 模板定位：单人作业记录框架 · 由创意生成器自动填充①与②骨架

---

## ① 创意策划 (Creative Planning)

**目标**：基于三维矩阵选中的钩子方向，提炼单一清晰核心 Hook，落地 60s 概念脚本与微交互机制。

### 1. 参考竞品 / 创意简报（Creative Brief）

{{briefTable}}

### 2. 概念脚本 / 分镜草图（60s）

{{storyboardTable}}

### 3. 投放说明（Launch Spec）

{{launchTable}}

**埋点点位（默认）**

{{trackingTable}}

- **退出检查**：
  - [{{exitCheckHook}}] 核心 Hook 单一清晰且明显差异化于竞品，前 3 秒能抓住目标用户注意力。

---

## ② 资产拆解 (Asset Breakdown)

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
  { key: 'briefTable', desc: '创意简报表格' },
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
    r.refImage,
    r.note,
  ]);
  const charRows = doc.assetSkeleton.characters.map((r, i) => [
    String(i + 1),
    r.name,
    r.refImage,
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
    briefTable: mdTable(
      ['序号', '参考物', '内容说明', '形式', '验收要点'],
      [
        ['1', '参考竞品', doc.brief.competitorRef, '文档/表', '覆盖主要竞品主套路'],
        ['2', '创意简报', doc.brief.creativeBrief, '文档', '单页可读，Hook 单一清晰'],
        ['3', '资产风格定调', doc.brief.artDirection, '文档/风格板', '风格可执行、可对齐资产'],
      ],
    ),
    storyboardTable: mdTable(['序号', '时间', '操作', '描述', '备注'], sbRows),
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
