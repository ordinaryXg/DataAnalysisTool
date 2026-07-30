import React, { useEffect, useMemo } from 'react';
import { Alert, Button, Select, Space, Table, Typography } from 'antd';
import type { ColumnsType, TableProps } from 'antd/es/table';
import { ACTION_LABELS } from '../../shared/schema';
import type { ActionCode, DiagnosisResult, MetricEvidence } from '../../shared/types';
import { ActionTag } from '../components/ActionTag';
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

function formatPassed(passed: boolean | null): string {
  if (passed == null) return '未知';
  return passed ? '达标' : '未达标';
}

const columns: ColumnsType<DiagnosisResult> = [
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
    width: 120,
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
    width: 100,
    render: (v: string | undefined) => v ?? '—',
  },
  {
    title: '动作',
    dataIndex: 'action',
    key: 'action',
    width: 110,
    render: (action: ActionCode, record) => (
      <ActionTag action={action} label={record.actionLabel} />
    ),
  },
  {
    title: '理由',
    dataIndex: 'reason',
    key: 'reason',
    ellipsis: true,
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
    width: 80,
    render: (passed: boolean | null) => formatPassed(passed),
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
  const loadTemplates = useAnalysisStore((s) => s.loadTemplates);
  const setActiveTemplate = useAnalysisStore((s) => s.setActiveTemplate);
  const importAndAnalyze = useAnalysisStore((s) => s.importAndAnalyze);
  const reAnalyze = useAnalysisStore((s) => s.reAnalyze);
  const exportResults = useAnalysisStore((s) => s.export);
  const setActionFilter = useAnalysisStore((s) => s.setActionFilter);

  useEffect(() => {
    void loadTemplates();
  }, [loadTemplates]);

  const filtered = useMemo(() => {
    if (actionFilter === 'all') return results;
    return results.filter((r) => r.action === actionFilter);
  }, [results, actionFilter]);

  return (
    <div style={{ padding: 24, minHeight: '100%', background: '#f5f5f5' }}>
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <Title level={3} style={{ margin: 0 }}>
          素材投放诊断 · 分析工作台
        </Title>

        {error ? (
          <Alert
            type="error"
            showIcon
            message={error}
            closable
            onClose={() => useAnalysisStore.setState({ error: null })}
          />
        ) : null}

        <Space wrap>
          <Select
            style={{ minWidth: 220 }}
            placeholder="选择策略模板"
            value={activeTemplateId || undefined}
            options={templates.map((t) => ({ value: t.id, label: t.name }))}
            onChange={(id) => void setActiveTemplate(id)}
            disabled={loading}
          />
          <Button type="primary" loading={loading} onClick={() => void importAndAnalyze()}>
            导入并分析
          </Button>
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
        </Space>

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
          expandable={expandedRowRender}
          pagination={{ pageSize: 50, showSizeChanger: true, showTotal: (n) => `共 ${n} 条` }}
          scroll={{ x: 900 }}
          locale={{ emptyText: '请导入含「广告素材」列的 Excel/CSV 开始分析' }}
        />
      </Space>
    </div>
  );
};
