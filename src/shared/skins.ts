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
    label: '淡黄暖',
    desc: '偏淡暖黄 · 柔和玻璃',
    swatch: ['#d4b56a', '#1a1610', '#e8d4a8'],
  },
];

export function isUiSkinId(v: unknown): v is UiSkinId {
  return v === 'aurora' || v === 'steel' || v === 'pulse';
}
