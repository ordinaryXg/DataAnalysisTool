import React, { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Collapse,
  Descriptions,
  Empty,
  Row,
  Segmented,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useNavigate, useParams } from 'react-router-dom';
import {
  confidenceTagColor,
  formatConfidenceScore,
  funnelInsightLabel,
} from '../../modules/diagnosis';
import { AI_ROLE_OPTIONS, type AiRoleId } from '../../shared/ai';
import { RATE_METRIC_KEYS, metricFieldLabel } from '../../shared/schema';
import type { MetricEvidence, MetricKey, SnapshotRow } from '../../shared/types';
import { ActionTag } from '../components/ActionTag';
import { SimpleMarkdown } from '../components/SimpleMarkdown';
import { useAnalysisStore } from '../store/analysis-store';

const { Title, Text, Paragraph } = Typography;

function VerdictTag({ passed }: { passed: boolean | null }) {
  if (passed === true) return <Tag color="success">达标</Tag>;
  if (passed === false) return <Tag color="error">未达标</Tag>;
  return <Tag color="warning">缺失</Tag>;
}

function formatMetricValue(key: MetricKey, value: number | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  if (RATE_METRIC_KEYS.has(key)) return `${(value * 100).toFixed(2)}%`;
  return String(value);
}

const evidenceColumns: ColumnsType<MetricEvidence> = [
  {
    title: '指标',
    dataIndex: 'metric',
    key: 'metric',
    render: (m: MetricKey) => metricFieldLabel(m),
  },
  {
    title: '实际值',
    key: 'actual',
    width: 120,
    render: (_: unknown, ev) =>
      ev.actual == null ? '缺失' : formatMetricValue(ev.metric, ev.actual),
  },
  {
    title: '条件',
    key: 'threshold',
    width: 140,
    render: (_: unknown, ev) => {
      const th = RATE_METRIC_KEYS.has(ev.metric)
        ? `${(ev.threshold * 100).toFixed(2)}%`
        : String(ev.threshold);
      return `${ev.op} ${th}`;
    },
  },
  {
    title: '判定',
    dataIndex: 'passed',
    key: 'passed',
    width: 100,
    render: (passed: boolean | null) => <VerdictTag passed={passed} />,
  },
];

function rowMetricEntries(row: SnapshotRow): { key: MetricKey; label: string; value: string }[] {
  const keys = Object.keys(row).filter(
    (k) => !['project', 'channel', 'platform', 'creative'].includes(k),
  ) as MetricKey[];
  return keys.map((key) => ({
    key,
    label: metricFieldLabel(key),
    value: formatMetricValue(key, row[key]),
  }));
}

export const CreativeDetailPage: React.FC = () => {
  const navigate = useNavigate();
  const { index: indexParam } = useParams<{ index: string }>();
  const results = useAnalysisStore((s) => s.results);
  const workbenchName = useAnalysisStore((s) => s.workbenchName);

  const index = Number(indexParam);
  const record = useMemo(() => {
    if (!Number.isInteger(index) || index < 0 || index >= results.length) return null;
    return results[index];
  }, [index, results]);

  const insightRoles = useMemo(() => {
    const map = record?.aiInsights ?? {};
    return AI_ROLE_OPTIONS.map((o) => o.value).filter((role) => Boolean(map[role]?.text));
  }, [record?.aiInsights]);
  const [aiRoleTab, setAiRoleTab] = useState<AiRoleId | null>(null);
  const activeAiRole: AiRoleId | null =
    aiRoleTab && insightRoles.includes(aiRoleTab)
      ? aiRoleTab
      : insightRoles[0] ?? null;
  const activeInsight = activeAiRole ? record?.aiInsights?.[activeAiRole] : undefined;

  if (!record) {
    return (
      <div className="page-shell page-shell-scroll">
        <Empty description="未找到该素材详情（可能已重新分析或切换工作台）">
          <Button type="primary" onClick={() => navigate('/')}>
            返回工作台
          </Button>
        </Empty>
      </div>
    );
  }

  const conf = formatConfidenceScore(record.confidence);
  const metrics = rowMetricEntries(record.row);

  return (
    <div className="page-shell page-shell-scroll">
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <Space wrap align="center">
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/')}>
            返回列表
          </Button>
          <div>
            <Title level={3} style={{ margin: 0 }}>
              {record.row.creative?.trim() || '（无素材名）'}
            </Title>
            <Text type="secondary">
              {workbenchName || '工作台'} · 第 {index + 1} 条 / 共 {results.length} 条
            </Text>
          </div>
        </Space>

        <Card size="small" title="AI 分析">
          {insightRoles.length === 0 || !activeInsight ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="暂无 AI 分析，请在工作台对该素材点「AI」"
            />
          ) : (
            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
              {insightRoles.length > 1 ? (
                <Segmented
                  value={activeAiRole ?? undefined}
                  onChange={(v) => setAiRoleTab(v as AiRoleId)}
                  options={insightRoles.map((role) => ({
                    value: role,
                    label: AI_ROLE_OPTIONS.find((o) => o.value === role)?.label ?? role,
                  }))}
                />
              ) : (
                <Text type="secondary">
                  {AI_ROLE_OPTIONS.find((o) => o.value === activeAiRole)?.label ?? activeAiRole}
                </Text>
              )}
              <Text type="secondary" style={{ fontSize: 12 }}>
                {activeInsight.model}
                {activeInsight.analyzedAt
                  ? ` · ${new Date(activeInsight.analyzedAt).toLocaleString()}`
                  : ''}
              </Text>
              <SimpleMarkdown text={activeInsight.text} />
              {activeInsight.reasoningContent ? (
                <Collapse
                  items={[
                    {
                      key: 'reasoning',
                      label: '思考过程',
                      children: (
                        <Paragraph type="secondary" style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
                          {activeInsight.reasoningContent}
                        </Paragraph>
                      ),
                    },
                  ]}
                />
              ) : null}
            </Space>
          )}
        </Card>

        <Card size="small" title="诊断结论">
          <Space direction="vertical" size="small" style={{ width: '100%' }}>
            <Space wrap>
              <ActionTag action={record.action} label={record.actionLabel} />
              <Tag color={confidenceTagColor(conf)}>置信度 {conf}</Tag>
              <Tag>{funnelInsightLabel(record.funnelInsight)}</Tag>
              <Tag color={record.efficiency === 'pass' ? 'success' : record.efficiency === 'fail' ? 'error' : 'default'}>
                效率层：{record.efficiency === 'pass' ? '达标' : record.efficiency === 'fail' ? '未达标' : '无法判定'}
              </Tag>
              <Tag color={record.quality === 'pass' ? 'success' : record.quality === 'fail' ? 'error' : 'default'}>
                质量层：{record.quality === 'pass' ? '达标' : record.quality === 'fail' ? '未达标' : '无法判定'}
              </Tag>
            </Space>
            <Paragraph style={{ marginBottom: 0 }}>{record.reason}</Paragraph>
            {record.anomalies.length > 0 ? (
              <Alert
                type="warning"
                showIcon
                message="数据异常"
                description={record.anomalies.join('；')}
              />
            ) : null}
          </Space>
        </Card>

        <Row gutter={16}>
          <Col xs={24} lg={10}>
            <Card size="small" title="基础信息">
              <Descriptions column={1} size="small">
                <Descriptions.Item label="素材">{record.row.creative ?? '—'}</Descriptions.Item>
                <Descriptions.Item label="项目">{record.row.project ?? '—'}</Descriptions.Item>
                <Descriptions.Item label="渠道">{record.row.channel ?? '—'}</Descriptions.Item>
                <Descriptions.Item label="平台">{record.row.platform ?? '—'}</Descriptions.Item>
              </Descriptions>
            </Card>
          </Col>
          <Col xs={24} lg={14}>
            <Card size="small" title="导入指标明细">
              {metrics.length === 0 ? (
                <Text type="secondary">无可用指标字段</Text>
              ) : (
                <Descriptions column={2} size="small">
                  {metrics.map((m) => (
                    <Descriptions.Item key={m.key} label={m.label}>
                      {m.value}
                    </Descriptions.Item>
                  ))}
                </Descriptions>
              )}
            </Card>
          </Col>
        </Row>

        <Card size="small" title="判定证据（相对当前模板阈值）">
          {record.evidence.length === 0 ? (
            <Text type="secondary">无关键指标证据</Text>
          ) : (
            <Table
              size="small"
              pagination={false}
              rowKey={(ev) => `${ev.metric}-${ev.op}-${ev.threshold}`}
              columns={evidenceColumns}
              dataSource={record.evidence}
            />
          )}
        </Card>
      </Space>
    </div>
  );
};
