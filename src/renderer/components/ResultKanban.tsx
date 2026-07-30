import React, { useMemo } from 'react';
import { Tag, Typography } from 'antd';
import { CONFIDENCE_LABELS } from '../../core/confidence';
import { ACTION_LABELS } from '../../shared/schema';
import type { ActionCode, DiagnosisResult } from '../../shared/types';
import { ActionTag } from './ActionTag';

const { Text, Paragraph } = Typography;

const BOARD_ORDER: ActionCode[] = ['scale_up', 'watch', 'pause', 'replace', 'undetermined'];

const COLUMN_TINT: Record<ActionCode, string> = {
  scale_up: '#f6ffed',
  watch: '#e6f4ff',
  pause: '#fff2f0',
  replace: '#fff7e6',
  undetermined: '#fafafa',
};

function formatPct(v: number | undefined): string | null {
  if (v == null || !Number.isFinite(v)) return null;
  return `${(v * 100).toFixed(1)}%`;
}

function metricChips(row: DiagnosisResult['row']): string[] {
  const chips: string[] = [];
  if (row.cpi != null) chips.push(`CPI ${row.cpi}`);
  const ctr = formatPct(row.ctr);
  if (ctr) chips.push(`CTR ${ctr}`);
  const roi = formatPct(row.roi_d7);
  if (roi) chips.push(`D7ROI ${roi}`);
  return chips.slice(0, 3);
}

type Props = {
  results: DiagnosisResult[];
};

export const ResultKanban: React.FC<Props> = ({ results }) => {
  const grouped = useMemo(() => {
    const map = new Map<ActionCode, DiagnosisResult[]>();
    for (const code of BOARD_ORDER) map.set(code, []);
    for (const r of results) {
      const list = map.get(r.action) ?? map.get('undetermined')!;
      list.push(r);
    }
    return map;
  }, [results]);

  return (
    <div className="result-kanban">
      {BOARD_ORDER.map((code) => {
        const items = grouped.get(code) ?? [];
        return (
          <div key={code} className="result-kanban-column" style={{ background: COLUMN_TINT[code] }}>
            <div className="result-kanban-column-head">
              <ActionTag action={code} label={ACTION_LABELS[code]} />
              <Text type="secondary">{items.length}</Text>
            </div>
            <div className="result-kanban-column-body">
              {items.length === 0 ? (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  暂无
                </Text>
              ) : (
                items.map((item, idx) => {
                  const chips = metricChips(item.row);
                  const confColor =
                    item.confidenceLevel === 'high'
                      ? 'success'
                      : item.confidenceLevel === 'medium'
                        ? 'warning'
                        : 'error';
                  return (
                    <div
                      key={`${code}-${idx}-${item.row.creative ?? ''}`}
                      className="result-kanban-card"
                    >
                      <Text strong ellipsis style={{ display: 'block' }}>
                        {item.row.creative ?? '（无素材名）'}
                      </Text>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {[item.row.project, item.row.channel, item.row.platform]
                          .filter(Boolean)
                          .join(' · ') || '—'}
                      </Text>
                      <div className="result-kanban-chips">
                        <Tag color={confColor} style={{ marginInlineEnd: 0 }}>
                          置信{CONFIDENCE_LABELS[item.confidenceLevel]} {item.confidence}
                        </Tag>
                        <Tag style={{ marginInlineEnd: 0 }}>{item.funnelInsightLabel}</Tag>
                        {chips.map((c) => (
                          <span key={c} className="result-kanban-chip">
                            {c}
                          </span>
                        ))}
                      </div>
                      <Paragraph
                        type="secondary"
                        ellipsis={{ rows: 2 }}
                        style={{ marginBottom: 0, marginTop: 6, fontSize: 12 }}
                      >
                        {item.reason}
                      </Paragraph>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
