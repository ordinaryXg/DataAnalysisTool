import React, { useMemo, useState } from 'react';
import {
  Button,
  Collapse,
  Input,
  Modal,
  Select,
  Space,
  Typography,
  message,
} from 'antd';
import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  UndoOutlined,
} from '@ant-design/icons';
import {
  CORE_GROUP_LABELS,
  CORE_GROUP_ORDER,
  CONVERSION_GROUP_LABELS,
  CONVERSION_GROUP_ORDER,
  CTA_GROUP_LABELS,
  CTA_GROUP_ORDER,
  HOOK_GROUP_LABELS,
  HOOK_GROUP_ORDER,
  INTERACTION_GROUP_LABELS,
  INTERACTION_GROUP_ORDER,
  TAG_DIMENSION_LABELS,
  TAG_DIMENSION_ORDER,
  THEME_GROUP_LABELS,
  THEME_GROUP_ORDER,
  createCustomTagId,
  getEnabledTags,
  resolveTagCatalog,
  restorePresetEnabledState,
  type CustomTag,
  type TagDimension,
  type TagPoolItem,
} from '../../modules/tag-pool';

const { Text, Paragraph } = Typography;

export type TagPoolSettingsPanelProps = {
  enabledTagIds: string[];
  customTags: CustomTag[];
  onEnabledChange: (ids: string[]) => void;
  onCustomTagsChange: (tags: CustomTag[]) => void;
};

function matchesSearch(tag: TagPoolItem, q: string): boolean {
  if (!q) return true;
  const s = q.trim().toLowerCase();
  return tag.label.toLowerCase().includes(s) || tag.id.toLowerCase().includes(s);
}

function renderGroupedChips(
  dimTags: TagPoolItem[],
  groupOrder: readonly string[],
  groupLabels: Record<string, string>,
  enabledSet: Set<string>,
  setEnabled: (id: string, on: boolean) => void,
  onEdit: (t: TagPoolItem) => void,
  onDelete: (id: string) => void,
) {
  return (
    <div className="tag-pool-groups">
      {groupOrder.map((g) => {
        const groupTags = dimTags.filter((t) => t.group === g);
        if (groupTags.length === 0) return null;
        return (
          <div key={g} style={{ marginBottom: 12 }}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {groupLabels[g] ?? g}
            </Text>
            <div className="tag-pool-chips" style={{ marginTop: 6 }}>
              {groupTags.map((t) => (
                <TagChip
                  key={t.id}
                  tag={t}
                  checked={enabledSet.has(t.id)}
                  onToggle={(on) => setEnabled(t.id, on)}
                  onEdit={
                    t.builtin
                      ? undefined
                      : () => onEdit(t)
                  }
                  onDelete={t.builtin ? undefined : () => onDelete(t.id)}
                />
              ))}
            </div>
          </div>
        );
      })}
      {dimTags.filter((t) => !t.group).length > 0 && (
        <div className="tag-pool-chips">
          {dimTags
            .filter((t) => !t.group)
            .map((t) => (
              <TagChip
                key={t.id}
                tag={t}
                checked={enabledSet.has(t.id)}
                onToggle={(on) => setEnabled(t.id, on)}
                onEdit={t.builtin ? undefined : () => onEdit(t)}
                onDelete={t.builtin ? undefined : () => onDelete(t.id)}
              />
            ))}
        </div>
      )}
    </div>
  );
}

export const TagPoolSettingsPanel: React.FC<TagPoolSettingsPanelProps> = ({
  enabledTagIds,
  customTags,
  onEnabledChange,
  onCustomTagsChange,
}) => {
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newDimension, setNewDimension] = useState<TagDimension>('hook');
  const [editTag, setEditTag] = useState<CustomTag | null>(null);
  const [editLabel, setEditLabel] = useState('');

  const catalog = useMemo(() => resolveTagCatalog(customTags), [customTags]);
  const enabledSet = useMemo(() => new Set(enabledTagIds), [enabledTagIds]);
  const enabledTags = useMemo(
    () => getEnabledTags(enabledTagIds, customTags),
    [enabledTagIds, customTags],
  );

  const filtered = useMemo(
    () => catalog.filter((t) => matchesSearch(t, search)),
    [catalog, search],
  );

  const filteredIds = useMemo(() => filtered.map((t) => t.id), [filtered]);

  const setEnabled = (id: string, on: boolean) => {
    if (on) {
      if (enabledSet.has(id)) return;
      onEnabledChange([...enabledTagIds, id]);
    } else {
      onEnabledChange(enabledTagIds.filter((x) => x !== id));
    }
  };

  const selectFiltered = () => {
    const next = new Set(enabledTagIds);
    for (const id of filteredIds) next.add(id);
    onEnabledChange([...next]);
    message.info('已启用当前筛选结果');
  };

  const disableAll = () => {
    onEnabledChange([]);
    message.info('已全部禁用');
  };

  const restorePreset = () => {
    onEnabledChange(restorePresetEnabledState());
    message.info('已恢复预置启用集（自定义标签已禁用）');
  };

  const openEdit = (t: TagPoolItem) => {
    setEditTag({ id: t.id, label: t.label, dimension: t.dimension });
    setEditLabel(t.label);
  };

  const openAddForDimension = (dim: TagDimension) => {
    setNewDimension(dim);
    setNewLabel('');
    setAddOpen(true);
  };

  const submitAdd = () => {
    const label = newLabel.trim();
    if (!label) {
      message.warning('请填写标签名称');
      return;
    }
    if (label.length > 12) {
      message.warning('建议标签名称不超过 12 字');
    }
    const sameDim = catalog.some(
      (t) => t.dimension === newDimension && t.label === label,
    );
    if (sameDim) {
      message.warning('同维度下已有相同名称的标签（仍可添加）');
    }
    const id = createCustomTagId();
    onCustomTagsChange([...customTags, { id, label, dimension: newDimension }]);
    onEnabledChange([...enabledTagIds, id]);
    setAddOpen(false);
    setNewLabel('');
    message.info('已添加自定义标签并启用');
  };

  const submitEdit = () => {
    if (!editTag) return;
    const label = editLabel.trim();
    if (!label) {
      message.warning('名称不能为空');
      return;
    }
    onCustomTagsChange(
      customTags.map((t) => (t.id === editTag.id ? { ...t, label } : t)),
    );
    setEditTag(null);
    message.info('已更新名称');
  };

  const removeCustom = (id: string) => {
    onCustomTagsChange(customTags.filter((t) => t.id !== id));
    onEnabledChange(enabledTagIds.filter((x) => x !== id));
    message.info('已删除自定义标签');
  };

  const collapseItems = TAG_DIMENSION_ORDER.map((dim) => {
    const dimTags = filtered.filter((t) => t.dimension === dim);
    const totalInDim = catalog.filter((t) => t.dimension === dim).length;

    let body: React.ReactNode;
    if (dimTags.length === 0) {
      body = (
        <Text type="secondary" style={{ fontSize: 12 }}>
          {search.trim() ? '当前筛选无匹配标签' : '暂无标签，点击标题旁「+」添加'}
        </Text>
      );
    } else if (dim === 'hook') {
      body = renderGroupedChips(
        dimTags,
        HOOK_GROUP_ORDER,
        HOOK_GROUP_LABELS,
        enabledSet,
        setEnabled,
        openEdit,
        removeCustom,
      );
    } else if (dim === 'core_genre') {
      body = renderGroupedChips(
        dimTags,
        CORE_GROUP_ORDER,
        CORE_GROUP_LABELS,
        enabledSet,
        setEnabled,
        openEdit,
        removeCustom,
      );
    } else if (dim === 'theme') {
      body = renderGroupedChips(
        dimTags,
        THEME_GROUP_ORDER,
        THEME_GROUP_LABELS,
        enabledSet,
        setEnabled,
        openEdit,
        removeCustom,
      );
    } else if (dim === 'interaction') {
      body = renderGroupedChips(
        dimTags,
        INTERACTION_GROUP_ORDER,
        INTERACTION_GROUP_LABELS,
        enabledSet,
        setEnabled,
        openEdit,
        removeCustom,
      );
    } else if (dim === 'conversion') {
      body = renderGroupedChips(
        dimTags,
        CONVERSION_GROUP_ORDER,
        CONVERSION_GROUP_LABELS,
        enabledSet,
        setEnabled,
        openEdit,
        removeCustom,
      );
    } else if (dim === 'cta') {
      body = renderGroupedChips(
        dimTags,
        CTA_GROUP_ORDER,
        CTA_GROUP_LABELS,
        enabledSet,
        setEnabled,
        openEdit,
        removeCustom,
      );
    } else {
      body = (
        <div className="tag-pool-chips">
          {dimTags.map((t) => (
            <TagChip
              key={t.id}
              tag={t}
              checked={enabledSet.has(t.id)}
              onToggle={(on) => setEnabled(t.id, on)}
              onEdit={t.builtin ? undefined : () => openEdit(t)}
              onDelete={t.builtin ? undefined : () => removeCustom(t.id)}
            />
          ))}
        </div>
      );
    }

    const enabledInDim = catalog.filter(
      (t) => t.dimension === dim && enabledSet.has(t.id),
    ).length;

    return {
      key: dim,
      label: (
        <span className="tag-pool-dim-label">
          <span>
            {TAG_DIMENSION_LABELS[dim]}（{enabledInDim}/{totalInDim}）
          </span>
          <button
            type="button"
            className="tag-pool-dim-add"
            title={`在「${TAG_DIMENSION_LABELS[dim]}」下新增标签`}
            aria-label={`新增${TAG_DIMENSION_LABELS[dim]}标签`}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              openAddForDimension(dim);
            }}
          >
            <PlusOutlined />
          </button>
        </span>
      ),
      children: body,
    };
  });

  return (
    <div className="tag-pool-panel">
      <Paragraph type="secondary" style={{ marginTop: 0 }}>
        含钩子 / 交互 / 转化 / 号召 / 市场 / 受众 / 渠道 / 语言 / 题材 / 玩法等。内置仅可开关。
        创意定位选用基本配置（市场/受众/渠道/语言/题材/美术/玩法）；钩子/交互/转化/号召在「创意策划」中点选。
      </Paragraph>

      <div className="tag-pool-enabled-bar">
        <div className="tag-pool-enabled-bar-head">
          <Text strong>已开启</Text>
          <Text type="secondary">
            {enabledTags.length} 个
            {enabledTags.length === 0 ? '（点击下方标签或「恢复预置」）' : ''}
          </Text>
        </div>
        {enabledTags.length > 0 ? (
          <div className="tag-pool-chips tag-pool-enabled-chips">
            {enabledTags.map((t) => (
              <button
                key={t.id}
                type="button"
                className="tag-pool-chip is-on tag-pool-enabled-chip"
                title={`${TAG_DIMENSION_LABELS[t.dimension]} · ${t.id}（点击关闭）`}
                onClick={() => setEnabled(t.id, false)}
              >
                <span className="tag-pool-chip-main">
                  <span className="tag-pool-chip-dot" aria-hidden />
                  <span className="tag-pool-chip-label">{t.label}</span>
                  {!t.builtin && <span className="tag-pool-chip-custom">自</span>}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <Text type="secondary" style={{ fontSize: 12 }}>
            暂无开启的标签
          </Text>
        )}
      </div>

      <Space wrap style={{ marginBottom: 12, width: '100%' }} size="middle">
        <Input.Search
          allowClear
          placeholder="搜索标签名或 id"
          style={{ width: 240 }}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Text type="secondary">
          库内合计 {catalog.length}
          {search.trim() ? `（筛选 ${filtered.length}）` : ''}
        </Text>
        <Button size="small" onClick={selectFiltered}>
          全选当前筛选
        </Button>
        <Button size="small" onClick={disableAll}>
          全部禁用
        </Button>
        <Button size="small" icon={<UndoOutlined />} onClick={restorePreset}>
          恢复预置
        </Button>
        <Button
          size="small"
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => openAddForDimension('hook')}
        >
          新增标签
        </Button>
      </Space>

      <Collapse
        size="small"
        defaultActiveKey={[
          'hook',
          'interaction',
          'conversion',
          'cta',
          'market',
          'audience',
          'channel',
          'language',
          'theme',
          'core_genre',
        ]}
        items={collapseItems}
      />

      <Modal
        title={`新增自定义标签 · ${TAG_DIMENSION_LABELS[newDimension]}`}
        open={addOpen}
        onOk={submitAdd}
        onCancel={() => setAddOpen(false)}
        okText="添加"
        destroyOnClose
      >
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <div>
            <Text type="secondary">名称</Text>
            <Input
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="2–5 字简称为佳"
              maxLength={24}
              style={{ marginTop: 4 }}
            />
          </div>
          <div>
            <Text type="secondary">所属维度</Text>
            <Select
              style={{ width: '100%', marginTop: 4 }}
              value={newDimension}
              onChange={setNewDimension}
              options={TAG_DIMENSION_ORDER.map((d) => ({
                value: d,
                label: TAG_DIMENSION_LABELS[d],
              }))}
            />
          </div>
        </Space>
      </Modal>

      <Modal
        title="编辑自定义标签"
        open={!!editTag}
        onOk={submitEdit}
        onCancel={() => setEditTag(null)}
        okText="保存"
        destroyOnClose
      >
        <Input
          value={editLabel}
          onChange={(e) => setEditLabel(e.target.value)}
          maxLength={24}
        />
      </Modal>
    </div>
  );
};

function TagChip(props: {
  tag: TagPoolItem;
  checked: boolean;
  onToggle: (on: boolean) => void;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const { tag, checked, onToggle, onEdit, onDelete } = props;
  return (
    <span
      className={`tag-pool-chip${checked ? ' is-on' : ''}`}
      title={tag.description || tag.id}
    >
      <button
        type="button"
        className="tag-pool-chip-main"
        onClick={() => onToggle(!checked)}
        aria-pressed={checked}
      >
        <span className="tag-pool-chip-dot" aria-hidden />
        <span className="tag-pool-chip-label">{tag.label}</span>
        {!tag.builtin && <span className="tag-pool-chip-custom">自</span>}
      </button>
      {onEdit && (
        <button
          type="button"
          className="tag-pool-chip-action"
          aria-label="编辑"
          onClick={onEdit}
        >
          <EditOutlined />
        </button>
      )}
      {onDelete && (
        <button
          type="button"
          className="tag-pool-chip-action is-danger"
          aria-label="删除"
          onClick={onDelete}
        >
          <DeleteOutlined />
        </button>
      )}
    </span>
  );
}
