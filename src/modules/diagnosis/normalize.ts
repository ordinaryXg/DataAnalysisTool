import type { MetricKey } from '../../shared/types';
import { RATE_METRIC_KEYS } from '../../shared/schema';

export function parseNumber(raw: unknown): number | undefined {
  if (raw === null || raw === undefined || raw === '') return undefined;
  const n = typeof raw === 'number' ? raw : Number(String(raw).replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : undefined;
}

export function normalizeRate(metric: MetricKey, raw: number): number {
  if (RATE_METRIC_KEYS.has(metric) && raw > 1) return raw / 100;
  return raw;
}
