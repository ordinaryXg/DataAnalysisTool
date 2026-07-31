/** UI 皮肤 */

export type UiSkinId = 'aurora' | 'steel' | 'pulse';

export const UI_SKIN_OPTIONS: {
  id: UiSkinId;
  label: string;
  desc: string;
  swatch: [string, string, string];
}[] = [
  {
    id: 'aurora',
    label: '极光蓝',
    desc: '默认 · 中等饱和蓝黑玻璃',
    swatch: ['#4a9de0', '#1a2a44', '#7ec8f0'],
  },
  {
    id: 'steel',
    label: '钢青灰',
    desc: '低饱和 · 冷灰偏蓝',
    swatch: ['#6b8fad', '#10141a', '#9bb6cc'],
  },
  {
    id: 'pulse',
    label: '脉冲青',
    desc: '高对比 · 青蓝辉光更强',
    swatch: ['#2eb8ff', '#06101f', '#6aecff'],
  },
];

export function isUiSkinId(v: unknown): v is UiSkinId {
  return v === 'aurora' || v === 'steel' || v === 'pulse';
}
