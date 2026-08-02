/**
 * 皮肤 → Ant Design ThemeConfig + DOM data-skin
 */
import type { ThemeConfig } from 'antd';
import { theme } from 'antd';
import type { UiFontSize } from '../../shared/settings';
import type { UiSkinId } from '../../shared/skins';

type SkinPalette = {
  accent: string;
  accentSoft: string;
  accentBright: string;
  bgBase: string;
  text: string;
  textSecondary: string;
  border: string;
  glow: string;
  container: string;
  elevated: string;
  primaryShadow: string;
};

const PALETTES: Record<UiSkinId, SkinPalette> = {
  aurora: {
    accent: '#4a9de0',
    accentSoft: '#7eb8e8',
    accentBright: '#8fd0f5',
    bgBase: '#070d18',
    text: '#e8f1ff',
    textSecondary: '#8ba3c7',
    border: 'rgba(90, 160, 220, 0.28)',
    glow: 'rgba(74, 157, 224, 0.4)',
    container: 'rgba(14, 32, 58, 0.62)',
    elevated: 'rgba(12, 26, 48, 0.94)',
    primaryShadow:
      '0 0 0 1px rgba(143, 208, 245, 0.35), 0 0 16px rgba(74, 157, 224, 0.45), 0 8px 22px rgba(20, 60, 120, 0.35)',
  },
  steel: {
    accent: '#6b8fad',
    accentSoft: '#8aa4bc',
    accentBright: '#9bb6cc',
    bgBase: '#0a0c10',
    text: '#e6eaf0',
    textSecondary: '#9aa3b2',
    border: 'rgba(150, 168, 190, 0.22)',
    glow: 'rgba(140, 165, 190, 0.28)',
    container: 'rgba(22, 28, 38, 0.62)',
    elevated: 'rgba(16, 20, 28, 0.94)',
    primaryShadow:
      '0 0 0 1px rgba(170, 190, 210, 0.28), 0 0 14px rgba(120, 150, 180, 0.28), 0 8px 20px rgba(0, 0, 0, 0.3)',
  },
  pulse: {
    accent: '#d4b56a',
    accentSoft: '#e0c788',
    accentBright: '#e8d4a8',
    bgBase: '#12100c',
    text: '#f5f0e6',
    textSecondary: '#b8a88a',
    border: 'rgba(212, 181, 106, 0.28)',
    glow: 'rgba(212, 181, 106, 0.35)',
    container: 'rgba(36, 30, 20, 0.62)',
    elevated: 'rgba(28, 24, 16, 0.94)',
    primaryShadow:
      '0 0 0 1px rgba(232, 212, 168, 0.32), 0 0 16px rgba(212, 181, 106, 0.38), 0 8px 22px rgba(60, 40, 10, 0.35)',
  },
};

export function buildAntdTheme(skin: UiSkinId, fontSize: UiFontSize = 13): ThemeConfig {
  const p = PALETTES[skin];
  return {
    algorithm: theme.darkAlgorithm,
    token: {
      colorPrimary: p.accent,
      colorInfo: p.accent,
      colorSuccess: '#5cbf8a',
      colorWarning: '#d4a35c',
      colorError: '#d45a72',
      colorBgBase: p.bgBase,
      colorBgContainer: p.container,
      colorBgElevated: p.elevated,
      colorBgLayout: 'transparent',
      colorBorder: p.border,
      colorBorderSecondary: p.border.replace(/[\d.]+\)$/, '0.12)'),
      colorText: p.text,
      colorTextSecondary: p.textSecondary,
      colorTextTertiary: p.textSecondary,
      colorLink: p.accentSoft,
      borderRadius: 12,
      borderRadiusLG: 14,
      borderRadiusSM: 8,
      fontFamily: '"IBM Plex Sans", "Segoe UI", sans-serif',
      fontSize,
      controlHeight: Math.round(34 + (fontSize - 13) * 1.5),
      boxShadow: `0 0 0 1px ${p.border}, 0 12px 40px rgba(0, 0, 0, 0.45)`,
      boxShadowSecondary: `0 0 0 1px ${p.border}, 0 8px 24px rgba(0, 0, 0, 0.35)`,
    },
    components: {
      Layout: {
        siderBg: 'transparent',
        bodyBg: 'transparent',
        headerBg: 'transparent',
      },
      Card: {
        colorBgContainer: p.container.replace(/[\d.]+\)$/, '0.48)'),
        colorBorderSecondary: p.border,
        paddingLG: 16,
      },
      Table: {
        colorBgContainer: 'transparent',
        headerBg: p.container,
        headerColor: p.text,
        rowHoverBg: p.glow.replace(/[\d.]+\)$/, '0.12)'),
        borderColor: p.border.replace(/[\d.]+\)$/, '0.12)'),
        colorFillAlter: p.container.replace(/[\d.]+\)$/, '0.35)'),
      },
      Button: {
        primaryShadow: p.primaryShadow,
        defaultShadow: `0 0 0 1px ${p.border}, 0 0 10px ${p.glow}`,
        defaultBg: p.container.replace(/[\d.]+\)$/, '0.55)'),
        defaultBorderColor: p.border,
        defaultColor: p.text,
        defaultHoverBg: p.glow.replace(/[\d.]+\)$/, '0.16)'),
        defaultHoverBorderColor: p.accentBright,
        defaultHoverColor: p.accentBright,
      },
      Input: {
        activeBorderColor: p.accent,
        hoverBorderColor: p.accentSoft,
        colorBgContainer: 'rgba(8, 14, 24, 0.55)',
      },
      Select: {
        colorBgContainer: 'rgba(8, 14, 24, 0.55)',
        optionSelectedBg: p.glow.replace(/[\d.]+\)$/, '0.2)'),
      },
      Segmented: {
        trackBg: 'rgba(8, 14, 24, 0.55)',
        itemSelectedBg: p.glow.replace(/[\d.]+\)$/, '0.3)'),
        itemSelectedColor: '#fff',
      },
      Tag: {
        defaultBg: p.glow.replace(/[\d.]+\)$/, '0.14)'),
        defaultColor: p.accentSoft,
      },
      Collapse: {
        headerBg: p.container.replace(/[\d.]+\)$/, '0.4)'),
        contentBg: 'rgba(8, 14, 24, 0.35)',
      },
      Modal: {
        contentBg: p.elevated,
        headerBg: p.elevated,
      },
      Message: {
        contentBg: p.elevated,
      },
      Empty: {
        colorTextDescription: p.textSecondary,
      },
    },
  };
}

/** 默认皮肤 Ant 主题（兼容旧 import） */
export const aetherAntdTheme = buildAntdTheme('aurora');

export function applyDocumentSkin(skin: UiSkinId): void {
  document.documentElement.setAttribute('data-skin', skin);
  document.body.setAttribute('data-skin', skin);
}

export function applyDocumentFontSize(size: UiFontSize): void {
  document.documentElement.style.setProperty('--ag-font-size', `${size}px`);
  document.documentElement.style.fontSize = `${size}px`;
}
