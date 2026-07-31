import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Input,
  InputNumber,
  Select,
  Space,
  Steps,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { PlusOutlined, SaveOutlined } from '@ant-design/icons';
import { validateTemplate } from '../../core/validate-template';
import {
  METRIC_FIELD_CATALOG,
  RATE_METRIC_KEYS,
  createDiyPresetTemplate,
  mergePresetFields,
  metricFieldLabel,
} from '../../shared/schema';
import type {
  CompareOp,
  LayerName,
  MetricKey,
  MetricRule,
  StrategyTemplate,
} from '../../shared/types';
import { useAnalysisStore } from '../store/analysis-store';

const { Title, Text, Paragraph } = Typography;

const OP_OPTIONS: { value: CompareOp; label: string }[] = [
  { value: '>=', label: '≥ 大于等于' },
  { value: '<=', label: '≤ 小于等于' },
  { value: '>', label: '> 大于' },
  { value: '<', label: '< 小于' },
];

const LAYER_OPTIONS: { value: LayerName; label: string }[] = [
  { value: 'efficiency', label: '效率层（起量/成本）' },
  { value: 'quality', label: '质量层（回收/留存）' },
];

function cloneTemplate(t: StrategyTemplate): StrategyTemplate {
  return {
    ...t,
    rules: t.rules.map((r) => ({ ...r })),
  };
}

function isUnsavedDiy(draft: StrategyTemplate | null, templates: StrategyTemplate[]): boolean {
  return Boolean(draft && !draft.builtin && !templates.some((t) => t.id === draft.id));
}

function formatThresholdHint(metric: MetricKey, value: number): string {
  if (!Number.isFinite(value)) return '';
  if (RATE_METRIC_KEYS.has(metric)) {
    return `约 ${(value * 100).toFixed(1)}%`;
  }
  return '';
}

type FieldTableProps = {
  title: string;
  hint: string;
  rules: MetricRule[];
  readOnly?: boolean;
  emptyText: string;
  onChange: (metric: MetricKey, patch: Partial<MetricRule>) => void;
};

const FieldTable: React.FC<FieldTableProps> = ({
  title,
  hint,
  rules,
  readOnly,
  emptyText,
  onChange,
}) => (
  <Card
    size="small"
    className="diy-field-card"
    title={
      <Space>
        <span>{title}</span>
        <Tag>{rules.length}</Tag>
      </Space>
    }
  >
    <Paragraph type="secondary" style={{ marginTop: 0 }}>
      {hint}
    </Paragraph>
    <Table<MetricRule>
      size="small"
      rowKey="metric"
      pagination={false}
      dataSource={rules}
      locale={{ emptyText }}
      columns={[
        {
          title: '指标字段',
          key: 'metric',
          width: 200,
          render: (_: unknown, r) => (
            <div>
              <Text strong={r.enabled}>{metricFieldLabel(r.metric)}</Text>
            </div>
          ),
        },
        {
          title: '是否参与诊断',
          key: 'enabled',
          width: 120,
          render: (_: unknown, r) => (
            <Switch
              checked={r.enabled}
              disabled={readOnly}
              checkedChildren="参与"
              unCheckedChildren="不用"
              onChange={(enabled) => onChange(r.metric, { enabled })}
            />
          ),
        },
        {
          title: '比较方式',
          key: 'op',
          width: 150,
          render: (_: unknown, r) => (
            <Select
              style={{ width: 140 }}
              value={r.op}
              options={OP_OPTIONS}
              disabled={readOnly || !r.enabled}
              onChange={(op) => onChange(r.metric, { op })}
            />
          ),
        },
        {
          title: '达标阈值',
          key: 'value',
          width: 160,
          render: (_: unknown, r) => (
            <Space direction="vertical" size={0}>
              <InputNumber
                style={{ width: 130 }}
                value={r.value}
                disabled={readOnly || !r.enabled}
                onChange={(value) =>
                  onChange(r.metric, { value: typeof value === 'number' ? value : NaN })
                }
              />
              {r.enabled && formatThresholdHint(r.metric, r.value) ? (
                <Text type="secondary" style={{ fontSize: 11 }}>
                  {formatThresholdHint(r.metric, r.value)}
                </Text>
              ) : null}
            </Space>
          ),
        },
        {
          title: '归入哪一层',
          key: 'layer',
          width: 180,
          render: (_: unknown, r) => (
            <Select
              style={{ width: 170 }}
              value={r.layer}
              options={LAYER_OPTIONS}
              disabled={readOnly}
              onChange={(layer) => onChange(r.metric, { layer })}
            />
          ),
        },
      ]}
    />
  </Card>
);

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
    setDraft((prev) => {
      // 新建未保存的 DIY：列表里还没有，不要被 effect 清掉
      if (prev && prev.id === selectedId && !templates.some((t) => t.id === prev.id)) {
        return prev;
      }
      const found = templates.find((t) => t.id === selectedId);
      return found ? cloneTemplate(found) : null;
    });
  }, [templates, selectedId]);

  const isBuiltin = Boolean(draft?.builtin);
  const unsavedDiy = isUnsavedDiy(draft, templates);
  const isDiyEditor = Boolean(draft && !draft.builtin);

  const enabledRules = useMemo(
    () => (draft ? draft.rules.filter((r) => r.enabled) : []),
    [draft],
  );
  const disabledRules = useMemo(
    () => (draft ? draft.rules.filter((r) => !r.enabled) : []),
    [draft],
  );

  const missingPresetCount = useMemo(() => {
    if (!draft) return 0;
    const have = new Set(draft.rules.map((r) => r.metric));
    return METRIC_FIELD_CATALOG.filter((m) => !have.has(m.key)).length;
  }, [draft]);

  const patchDraft = (patch: Partial<StrategyTemplate>) => {
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const patchRule = (metric: MetricKey, patch: Partial<MetricRule>) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            rules: prev.rules.map((r) => (r.metric === metric ? { ...r, ...patch } : r)),
          }
        : prev,
    );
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
      await useAnalysisStore.getState().applySavedTemplate(template.id);
      message.success('模板已保存，并已同步到工作台，可直接选用');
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
      message.error('内置模板不可直接覆盖，请另存为 DIY');
      return;
    }
    void persist({ ...draft, builtin: false });
  };

  const handleSaveAs = () => {
    if (!draft) return;
    const base = draft.builtin ? mergePresetFields(cloneTemplate(draft)) : cloneTemplate(draft);
    const preset = createDiyPresetTemplate(
      draft.name.trim() ? `${draft.name.replace(/（DIY）$/, '')}（DIY）` : 'DIY 策略模板',
    );
    const byMetric = new Map(base.rules.map((r) => [r.metric, r]));
    const rules = preset.rules.map((r) => {
      const cur = byMetric.get(r.metric);
      return cur ? { ...cur } : r;
    });
    for (const [, rule] of byMetric) {
      if (!rules.some((r) => r.metric === rule.metric)) rules.push({ ...rule });
    }
    void persist({ ...preset, rules, builtin: false });
  };

  const handleCreateDiy = () => {
    const preset = createDiyPresetTemplate('我的投放策略');
    setDraft(preset);
    setSelectedId(preset.id);
  };

  const handleFillPresets = () => {
    if (!draft || draft.builtin) return;
    setDraft(mergePresetFields(draft));
    message.success('已补齐全部预置字段');
  };

  const handleCancelUnsaved = () => {
    const first = templates[0];
    if (first) {
      setSelectedId(first.id);
      setDraft(cloneTemplate(first));
    } else {
      setSelectedId('');
      setDraft(null);
    }
  };

  return (
    <div className="page-shell page-shell-scroll">
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <div>
          <Title level={3} style={{ margin: 0 }}>
            策略模板
          </Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            模板决定「哪些指标达标算加投/停投」。可先用内置模板，或新建 DIY 自己勾选字段。
          </Paragraph>
        </div>

        <Card size="small" className="diy-toolbar-card">
          <Space wrap align="center">
            <Text>当前模板</Text>
            <Select
              style={{ minWidth: 260 }}
              value={unsavedDiy ? undefined : selectedId || undefined}
              options={options}
              onChange={(id) => {
                setSelectedId(id);
                const found = templates.find((t) => t.id === id);
                if (found) setDraft(cloneTemplate(found));
              }}
              placeholder={unsavedDiy ? '（正在编辑未保存的 DIY）' : '选择模板'}
              disabled={unsavedDiy}
            />
            <Button type="primary" icon={<PlusOutlined />} onClick={handleCreateDiy}>
              新建 DIY 模板
            </Button>
            {isBuiltin ? (
              <Button loading={saving} disabled={!draft} onClick={handleSaveAs}>
                另存为 DIY 再编辑
              </Button>
            ) : (
              <>
                <Button
                  type="primary"
                  icon={<SaveOutlined />}
                  loading={saving}
                  disabled={!draft}
                  onClick={handleSave}
                >
                  {unsavedDiy ? '保存为我的模板' : '保存修改'}
                </Button>
                <Button loading={saving} disabled={!draft} onClick={handleSaveAs}>
                  另存一份
                </Button>
                {missingPresetCount > 0 ? (
                  <Button onClick={handleFillPresets}>补齐预置字段</Button>
                ) : null}
                {unsavedDiy ? (
                  <Button onClick={handleCancelUnsaved}>取消新建</Button>
                ) : null}
              </>
            )}
          </Space>
        </Card>

        {isDiyEditor && draft ? (
          <div className="diy-editor-panel">
            <Alert
              type="info"
              showIcon
              className="diy-guide-alert"
              message="DIY 模板怎么用（3 步）"
              description={
                <Steps
                  size="small"
                  current={unsavedDiy ? 1 : 2}
                  items={[
                    {
                      title: '起名',
                      description: '给策略起个好认的名字',
                    },
                    {
                      title: '勾选字段',
                      description: '打开「参与」= 该指标要进诊断',
                    },
                    {
                      title: '设门槛并保存',
                      description: '改比较方式与阈值，点保存后去工作台选用',
                    },
                  ]}
                />
              }
            />

            <Card size="small" title="① 模板名称">
              <Space wrap>
                <Input
                  style={{ width: 360 }}
                  value={draft.name}
                  placeholder="例如：东南亚休闲包 / SLG 测新"
                  onChange={(e) => patchDraft({ name: e.target.value })}
                />
                {unsavedDiy ? <Tag color="orange">未保存</Tag> : <Tag color="green">已在列表中</Tag>}
                <Text type="secondary">
                  已勾选参与 {enabledRules.length} / {draft.rules.length} 个字段
                </Text>
              </Space>
            </Card>

            <Card
              size="small"
              title="② 组合模型：勾选要参与诊断的字段"
              extra={
                <Text type="secondary">
                  效率层看起量成本 · 质量层看回收留存 · 两层一起决定动作建议
                </Text>
              }
            >
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <FieldTable
                  title="正在参与诊断（已勾选）"
                  hint="这些字段会参与「加投 / 观察 / 停投 / 换素材」判断。关掉开关即可移出诊断。"
                  rules={enabledRules}
                  readOnly={false}
                  emptyText="还没有启用任何字段，请到下方备选列表打开「参与」"
                  onChange={patchRule}
                />
                <FieldTable
                  title="备选字段（未参与，可随时打开）"
                  hint={`预置了 ${METRIC_FIELD_CATALOG.length} 个常用指标。需要时打开「参与」，并设置比较方式与阈值。`}
                  rules={disabledRules}
                  readOnly={false}
                  emptyText="全部字段都已参与诊断"
                  onChange={patchRule}
                />
              </Space>
            </Card>

            <Card size="small" title="③ 保存">
              <Space wrap>
                <Button type="primary" size="large" icon={<SaveOutlined />} loading={saving} onClick={handleSave}>
                  {unsavedDiy ? '保存为我的模板' : '保存修改'}
                </Button>
                <Text type="secondary">保存后，回到「分析工作台」顶部模板下拉即可选用。</Text>
              </Space>
            </Card>
          </div>
        ) : null}

        {draft && isBuiltin ? (
          <Alert
            type="warning"
            showIcon
            message={`正在查看内置模板「${draft.name}」（只读）`}
            description="内置模板不能直接改。点「另存为 DIY 再编辑」会复制出一份带全量预置字段的 DIY 模板供你组合。"
            action={
              <Button size="small" type="primary" onClick={handleSaveAs}>
                另存为 DIY
              </Button>
            }
          />
        ) : null}

        <Card title="已保存的模板" size="small">
          <Table
            size="small"
            rowKey="id"
            pagination={false}
            dataSource={templates}
            onRow={(record) => ({
              onClick: () => {
                setSelectedId(record.id);
                setDraft(cloneTemplate(record));
              },
              style: {
                cursor: 'pointer',
                background: record.id === draft?.id ? '#e6f4ff' : undefined,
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
                    {r.id === draft?.id ? <Tag color="blue">当前</Tag> : null}
                  </Space>
                ),
              },
              {
                title: '类型',
                key: 'kind',
                width: 100,
                render: (_: unknown, r: StrategyTemplate) =>
                  r.builtin ? <Tag>内置</Tag> : <Tag color="processing">DIY</Tag>,
              },
              {
                title: '参与诊断字段数',
                key: 'rules',
                width: 130,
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
                      setDraft(cloneTemplate(r));
                    }}
                  >
                    打开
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
