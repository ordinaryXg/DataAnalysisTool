import type { DimensionKey, MetricKey, SnapshotRow } from '../../shared/types';
import { DEFAULT_HEADER_ALIASES } from '../../shared/schema';
import { normalizeRate, parseNumber } from './normalize';

const DIMENSION_KEYS = new Set<DimensionKey>(['project', 'channel', 'platform', 'creative']);

export function mapHeaders(headers: string[]): {
  mapping: Record<number, DimensionKey | MetricKey>;
  unmapped: string[];
} {
  const mapping: Record<number, DimensionKey | MetricKey> = {};
  const unmapped: string[] = [];

  headers.forEach((header, index) => {
    const key = DEFAULT_HEADER_ALIASES[header.trim()];
    if (key) {
      mapping[index] = key;
    } else {
      unmapped.push(header);
    }
  });

  return { mapping, unmapped };
}

export function rowsFromMatrix(headers: string[], body: unknown[][]): SnapshotRow[] {
  const { mapping } = mapHeaders(headers);

  return body.map((cells) => {
    const row: SnapshotRow = {};

    for (const [indexStr, key] of Object.entries(mapping)) {
      const raw = cells[Number(indexStr)];

      if (DIMENSION_KEYS.has(key as DimensionKey)) {
        if (raw === null || raw === undefined || raw === '') continue;
        row[key as DimensionKey] = String(raw);
        continue;
      }

      const n = parseNumber(raw);
      if (n === undefined) continue;
      const metric = key as MetricKey;
      row[metric] = normalizeRate(metric, n);
    }

    return row;
  });
}
