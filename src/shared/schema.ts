import type { ActionCode, DimensionKey, MetricKey } from './types';

export const RATE_METRIC_KEYS = new Set<MetricKey>([
  'ctr', 'cvr', 'roi_d0', 'roi_d7', 'roi_d14', 'roi_d21',
  'retain_d1', 'retain_d7', 'pay_rate_d0', 'pay_rate_d7',
]);

export const ACTION_LABELS: Record<ActionCode, string> = {
  scale_up: '加投',
  watch: '观察',
  pause: '停投',
  replace: '换素材',
  undetermined: '无法诊断',
};

export const DEFAULT_HEADER_ALIASES: Record<string, MetricKey | DimensionKey> = {
  '项目英文简称': 'project',
  '渠道名称': 'channel',
  '设备平台': 'platform',
  '广告素材': 'creative',
  '广告花费(美元)': 'spend',
  '新增设备数': 'new_devices',
  '新增设备成本': 'cpi',
  'D1CPA': 'd1_cpa',
  '点击量': 'clicks',
  '安装量': 'installs',
  '点击率': 'ctr',
  '首日包含变现ROI': 'roi_d0',
  '7日包含变现ROI': 'roi_d7',
  '14日包含变现ROI': 'roi_d14',
  '21日包含变现ROI': 'roi_d21',
  '新增设备次日留存': 'retain_d1',
  '新增设备7日留存': 'retain_d7',
  '首日付费率': 'pay_rate_d0',
  '第7日累计付费率': 'pay_rate_d7',
  '首日ARPPU': 'arppu_d0',
  '第7日累计ARPPU': 'arppu_d7',
  '转化率': 'cvr',
  '价值分(花费×7日ROI)': 'value_score',
};
