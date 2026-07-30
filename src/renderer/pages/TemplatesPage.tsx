import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Col,
  Input,
  InputNumber,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { validateTemplate } from '../../core/validate-template';
import { DEFAULT_HEADER_ALIASES } from '../../shared/schema';
import type { CompareOp, MetricKey, MetricRule, StrategyTemplate } from '../../shared/types';

const { Title, Text } = Typography;

const OP_OPTIONS: { value: CompareOp; label: string }[] = [
  { value: '>=', label: '>=' },
  { value: '<=', label: '<=' },
  { value: '>', label: '>' },
  { value: '<', label: '<' },
];

function metricLabel(metric: MetricKey): string {
  const hit = Object.entries(DEFAULT_HEADER_ALIASES).find(([, key]) => key === metric);
  return hit ? `${hit[0]}（${metric}）` : metric;
}

function cloneTemplate(t: StrategyTemplate): StrategyTemplate {
  return {
    ...t,
    rules: t.rules.map((r) => ({ ...r })),
  };
}

function RuleEditor({
  rules,
  layer,
  onChange,
}: {
  rules: MetricRule[];
  layer: 'efficiency' | 'quality';
  onChange: (next: MetricRule[]) => void;
}) {
  const layerRules = rules.filter((r) => r.layer === layer);

  const patchRule = (metric: MetricKey, patch: Partial<MetricRule>) => {
    onChange(
      rules.map((r) => (r.layer === layer && r.metric === metric ? { ...r, ...patch } : r)),
    );
  };

  if (layerRules.length === 0) {
    return <Text type="secondary">暂无该层规则</Text>;
  }

  return (
    <Space direction="vertical" style={{ width: '100%' }} size="middle">
      {layerRules.map((rule) => (
        <Space key={`${layer}-${rule.metric}`} wrap align="center" style={{ width: '100%' }}>
          <Text style={{ minWidth: 200 }}>{metricLabel(rule.metric)}</Text>
          <Switch
            checked={rule.enabled}
            onChange={(enabled) => patchRule(rule.metric, { enabled })}
            checkedChildren="启用"
            unCheckedChildren="关闭"
          />
          <Select
            style={{ width: 88 }}
            value={rule.op}
            options={OP_OPTIONS}
            onChange={(op) => patchRule(rule.metric, { op })}
            disabled={!rule.enabled}
          />
          <InputNumber
            style={{ width: 140 }}
            value={rule.value}
            onChange={(value) =>
              patchRule(rule.metric, { value: typeof value === 'number' ? value : NaN })
            }
            disabled={!rule.enabled}
          />
        </Space>
      ))}
    </Space>
  );
}

export const TemplatesPage: React.FC = () => {
  const [templates, setTemplates] = useState<StrategyTemplate[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [draft, setDraft] = useState<StrategyTemplate | null>(null);
  const [saving, setSaving] = useState(false);

  const reload = useCallback(async () => {
    const [list, activeId] = await Promise.all([
      window.api.listTemplates(),
      window.api.getActiveTemplateId(),
    ]);
    setTemplates(list);
    setSelectedId((prev) => {
      if (prev && list.some((t) => t.id === prev)) return prev;
      if (activeId && list.some((t) => t.id === activeId)) return activeId;
      return list[0]?.id ?? '';
    });
  }, []);

  useEffect(() => {
    void reload().catch((err) => {
      const text = err instanceof Error ? err.message : String(err);
      message.error(text);
    });
  }, [reload]);

  useEffect(() => {
    const found = templates.find((t) => t.id === selectedId);
    setDraft(found ? cloneTemplate(found) : null);
  }, [templates, selectedId]);

  const isBuiltin = Boolean(draft?.builtin);

  const patchDraft = (patch: Partial<StrategyTemplate>) => {
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const patchRules = (rules: MetricRule[]) => {
    setDraft((prev) => (prev ? { ...prev, rules } : prev));
  };

  const options = useMemo(
    () =>
      templates.map((t) => ({
        value: t.id,
        label: t.builtin ? `${t.name}（内置）` : t.name,
      })),
    [templates],
  );

  const persist = async (template: StrategyTemplate) => {
    const check = validateTemplate(template);
    if (!check.ok) {
      message.error(check.message);
      return;
    }
    setSaving(true);
    try {
      await window.api.saveTemplate(template);
      await window.api.setActiveTemplateId(template.id);
      message.success('模板已保存');
      await reload();
      setSelectedId(template.id);
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      message.error(text);
    } finally {
      setSaving(false);
    }
  };

  const handleSave = () => {
    if (!draft) return;
    if (draft.builtin) {
      message.error('内置模板不可直接覆盖，请使用「另存为」');
      return;
    }
    void persist({ ...draft, builtin: false });
  };

  const handleSaveAs = () => {
    if (!draft) return;
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `tpl-${Date.now()}`;
    const name = draft.name.trim() || '未命名模板';
    const next: StrategyTemplate = {
      ...cloneTemplate(draft),
      id,
      name: draft.builtin && name === draft.name ? `${name}（副本）` : name,
      builtin: false,
    };
    void persist(next);
  };

  return (
    <div style={{ padding: 24, minHeight: '100%', background: '#f5f5f5' }}>
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <Title level={3} style={{ margin: 0 }}>
          策略模板
        </Title>
        <Text type="secondary">内置含通用手游、SLG、二合三消/休闲；内置请另存为后调整</Text>

        <Space wrap>
          <Select
            style={{ minWidth: 260 }}
            value={selectedId || undefined}
            options={options}
            onChange={setSelectedId}
            placeholder="选择模板"
          />
          {isBuiltin ? (
            <Button type="primary" loading={saving} disabled={!draft} onClick={handleSaveAs}>
              另存为
            </Button>
          ) : (
            <>
              <Button type="primary" loading={saving} disabled={!draft} onClick={handleSave}>
                保存
              </Button>
              <Button loading={saving} disabled={!draft} onClick={handleSaveAs}>
                另存为
              </Button>
            </>
          )}
        </Space>

        {draft && (
          <>
            <Space align="center">
              <Text>模板名称</Text>
              <Input
                style={{ width: 320 }}
                value={draft.name}
                onChange={(e) => patchDraft({ name: e.target.value })}
              />
              {isBuiltin && <Text type="secondary">内置模板请「另存为」新模板后再使用</Text>}
            </Space>

            <Row gutter={16}>
              <Col xs={24} lg={12}>
                <Card title="效率层" size="small">
                  <RuleEditor
                    rules={draft.rules}
                    layer="efficiency"
                    onChange={patchRules}
                  />
                </Card>
              </Col>
              <Col xs={24} lg={12}>
                <Card title="质量层" size="small">
                  <RuleEditor
                    rules={draft.rules}
                    layer="quality"
                    onChange={patchRules}
                  />
                </Card>
              </Col>
            </Row>
          </>
        )}

        <Card title="已有模板" size="small">
          <Table
            size="small"
            rowKey="id"
            pagination={false}
            dataSource={templates}
            onRow={(record) => ({
              onClick: () => setSelectedId(record.id),
              style: {
                cursor: 'pointer',
                background: record.id === selectedId ? '#e6f4ff' : undefined,
              },
            })}
            columns={[
              {
                title: '名称',
                dataIndex: 'name',
                key: 'name',
                render: (name: string, r: StrategyTemplate) => (
                  <Space>
                    <Text>{name}</Text>
                    {r.id === selectedId ? <Tag color="blue">编辑中</Tag> : null}
                  </Space>
                ),
              },
              {
                title: '类型',
                key: 'kind',
                width: 100,
                render: (_: unknown, r: StrategyTemplate) =>
                  r.builtin ? <Tag>内置</Tag> : <Tag color="processing">自定义</Tag>,
              },
              {
                title: '启用规则数',
                key: 'rules',
                width: 110,
                render: (_: unknown, r: StrategyTemplate) =>
                  r.rules.filter((rule) => rule.enabled).length,
              },
              {
                title: '操作',
                key: 'action',
                width: 100,
                render: (_: unknown, r: StrategyTemplate) => (
                  <Button
                    type="link"
                    size="small"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(r.id);
                    }}
                  >
                    编辑
                  </Button>
                ),
              },
            ]}
            locale={{ emptyText: '暂无模板' }}
          />
        </Card>
      </Space>
    </div>
  );
};
