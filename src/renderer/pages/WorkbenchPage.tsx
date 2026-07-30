import React, { useEffect, useMemo } from 'react';
import { Alert, Button, Segmented, Select, Space, Table, Tag, Typography } from 'antd';
import type { ColumnsType, TableProps } from 'antd/es/table';
import { CONFIDENCE_LABELS } from '../../core/confidence';
import { ACTION_LABELS } from '../../shared/schema';
import type {
  ActionCode,
  ConfidenceLevel,
  DiagnosisResult,
  MetricEvidence,
} from '../../shared/types';
import { ActionTag } from '../components/ActionTag';
import { ImportDropZone } from '../components/ImportDropZone';
import { ResultKanban } from '../components/ResultKanban';
import { resizableTableComponents, useResizableColumns } from '../components/useResizableColumns';
import { useAnalysisStore, type ActionFilter } from '../store/analysis-store';

const { Title, Text } = Typography;

const ACTION_FILTER_OPTIONS: { value: ActionFilter; label: string }[] = [
  { value: 'all', label: '全部动作' },
  ...(Object.entries(ACTION_LABELS) as [ActionCode, string][]).map(([value, label]) => ({
    value,
    label,
  })),
];

function formatActual(ev: MetricEvidence): string {
  if (ev.actual == null) return '缺失';
  return String(ev.actual);
}

function VerdictTag({ passed }: { passed: boolean | null }) {
  if (passed === true) return <Tag color="success">达标</Tag>;
  if (passed === false) return <Tag color="error">未达标</Tag>;
  return <Tag color="warning">缺失</Tag>;
}

function ConfidenceTag({ level, score }: { level: ConfidenceLevel; score: number }) {
  const color = level === 'high' ? 'success' : level === 'medium' ? 'warning' : 'error';
  return (
    <Tag color={color}>
      {CONFIDENCE_LABELS[level]} {score}
    </Tag>
  );
}

function FunnelTag({ label, code }: { label: string; code: string }) {
  const color =
    code === 'funnel_ok'
      ? 'success'
      : code === 'funnel_unknown'
        ? 'default'
        : code === 'bait_mismatch'
          ? 'orange'
          : 'error';
  return <Tag color={color}>{label}</Tag>;
}

const baseColumns: ColumnsType<DiagnosisResult> = [
  {
    title: '素材',
    dataIndex: ['row', 'creative'],
    key: 'creative',
    ellipsis: true,
    width: 200,
    render: (v: string | undefined) => v ?? '—',
  },
  {
    title: '项目',
    dataIndex: ['row', 'project'],
    key: 'project',
    width: 110,
    render: (v: string | undefined) => v ?? '—',
  },
  {
    title: '渠道',
    dataIndex: ['row', 'channel'],
    key: 'channel',
    width: 120,
    render: (v: string | undefined) => v ?? '—',
  },
  {
    title: '平台',
    dataIndex: ['row', 'platform'],
    key: 'platform',
    width: 90,
    render: (v: string | undefined) => v ?? '—',
  },
  {
    title: '动作',
    dataIndex: 'action',
    key: 'action',
    width: 100,
    render: (action: ActionCode, record) => (
      <ActionTag action={action} label={record.actionLabel} />
    ),
  },
  {
    title: '置信度',
    key: 'confidence',
    width: 100,
    render: (_: unknown, r) => (
      <ConfidenceTag level={r.confidenceLevel} score={r.confidence} />
    ),
  },
  {
    title: '漏斗',
    key: 'funnel',
    width: 110,
    render: (_: unknown, r) => (
      <FunnelTag label={r.funnelInsightLabel} code={r.funnelInsight} />
    ),
  },
  {
    title: '理由',
    dataIndex: 'reason',
    key: 'reason',
    ellipsis: true,
    width: 280,
  },
];

const evidenceColumns: ColumnsType<MetricEvidence> = [
  { title: '指标', dataIndex: 'metric', key: 'metric', width: 120 },
  {
    title: '实际值',
    dataIndex: 'actual',
    key: 'actual',
    width: 100,
    render: (_: unknown, ev) => formatActual(ev),
  },
  {
    title: '条件',
    key: 'threshold',
    width: 120,
    render: (_: unknown, ev) => `${ev.op} ${ev.threshold}`,
  },
  {
    title: '判定',
    dataIndex: 'passed',
    key: 'passed',
    width: 100,
    render: (passed: boolean | null) => <VerdictTag passed={passed} />,
  },
];

const expandedRowRender: TableProps<DiagnosisResult>['expandable'] = {
  expandedRowRender: (record) =>
    record.evidence.length === 0 ? (
      <Text type="secondary">无关键指标证据</Text>
    ) : (
      <Table
        size="small"
        pagination={false}
        rowKey={(ev) => `${ev.metric}-${ev.op}-${ev.threshold}`}
        columns={evidenceColumns}
        dataSource={record.evidence}
      />
    ),
  rowExpandable: () => true,
};

export const WorkbenchPage: React.FC = () => {
  const templates = useAnalysisStore((s) => s.templates);
  const activeTemplateId = useAnalysisStore((s) => s.activeTemplateId);
  const results = useAnalysisStore((s) => s.results);
  const loading = useAnalysisStore((s) => s.loading);
  const error = useAnalysisStore((s) => s.error);
  const actionFilter = useAnalysisStore((s) => s.actionFilter);
  const viewMode = useAnalysisStore((s) => s.viewMode);
  const loadTemplates = useAnalysisStore((s) => s.loadTemplates);
  const setActiveTemplate = useAnalysisStore((s) => s.setActiveTemplate);
  const importAndAnalyze = useAnalysisStore((s) => s.importAndAnalyze);
  const importDroppedFile = useAnalysisStore((s) => s.importDroppedFile);
  const reAnalyze = useAnalysisStore((s) => s.reAnalyze);
  const exportResults = useAnalysisStore((s) => s.export);
  const setActionFilter = useAnalysisStore((s) => s.setActionFilter);
  const setViewMode = useAnalysisStore((s) => s.setViewMode);

  const { columns, scrollX } = useResizableColumns(baseColumns);

  useEffect(() => {
    void loadTemplates();
  }, [loadTemplates]);

  const filtered = useMemo(() => {
    if (actionFilter === 'all') return results;
    return results.filter((r) => r.action === actionFilter);
  }, [results, actionFilter]);

  const tableScrollY = 'calc(100vh - 380px)';

  return (
    <div style={{ padding: 24, minHeight: '100%' }}>
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <div>
          <Title level={3} style={{ margin: 0 }}>
            分析工作台
          </Title>
          <Text type="secondary">导入汇总快照，按策略模板输出素材汰换建议</Text>
        </div>

        {error ? (
          <Alert
            type="error"
            showIcon
            message={error}
            closable
            onClose={() => useAnalysisStore.setState({ error: null })}
          />
        ) : null}

        <ImportDropZone
          disabled={loading}
          onBrowse={() => void importAndAnalyze()}
          onDropFile={(file) => void importDroppedFile(file)}
        />

        <Space wrap>
          <Select
            style={{ minWidth: 240 }}
            placeholder="选择策略模板"
            value={activeTemplateId || undefined}
            options={templates.map((t) => ({ value: t.id, label: t.name }))}
            onChange={(id) => void setActiveTemplate(id)}
            disabled={loading}
          />
          <Button loading={loading} disabled={results.length === 0} onClick={() => void reAnalyze()}>
            重新分析
          </Button>
          <Button loading={loading} disabled={results.length === 0} onClick={() => void exportResults()}>
            导出
          </Button>
          <Select
            style={{ minWidth: 140 }}
            value={actionFilter}
            options={ACTION_FILTER_OPTIONS}
            onChange={setActionFilter}
          />
          <Segmented
            value={viewMode}
            onChange={(v) => setViewMode(v as 'list' | 'board')}
            options={[
              { label: '列表模式', value: 'list' },
              { label: '看板模式', value: 'board' },
            ]}
          />
        </Space>

        {viewMode === 'list' ? (
          <div className="workbench-table-wrap">
            <Table<DiagnosisResult>
              rowKey={(r) => {
                const idx = results.indexOf(r);
                const d = r.row;
                return [
                  idx >= 0 ? String(idx) : 'x',
                  d.project ?? '',
                  d.channel ?? '',
                  d.platform ?? '',
                  d.creative ?? '',
                ].join('\u001f');
              }}
              loading={loading}
              columns={columns}
              dataSource={filtered}
              components={resizableTableComponents}
              expandable={expandedRowRender}
              pagination={{ pageSize: 50, showSizeChanger: true, showTotal: (n) => `共 ${n} 条` }}
              scroll={{ x: scrollX, y: tableScrollY }}
              locale={{ emptyText: '请导入含「广告素材」列的 Excel/CSV 开始分析' }}
            />
          </div>
        ) : (
          <ResultKanban results={filtered} />
        )}
      </Space>
    </div>
  );
};
