import React from 'react';
import { Button, Card, Input, Space, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { DeleteOutlined, LeftOutlined, PlusOutlined, RightOutlined } from '@ant-design/icons';
import { ResizableTable } from '../ResizableTable';
import type { CreativeScriptDoc, SpecAssetRow } from '../../../modules/creative';

const { Text } = Typography;
const { TextArea } = Input;

export function patchRow<T extends object>(list: T[], index: number, patch: Partial<T>): T[] {
  return list.map((r, i) => (i === index ? { ...r, ...patch } : r));
}

export function CellInput(props: { value: string; onChange: (v: string) => void }) {
  return (
    <Input
      size="small"
      value={props.value}
      onChange={(e) => props.onChange(e.target.value)}
    />
  );
}

export function assetDeleteCol<T>(onDelete: (index: number) => void): ColumnsType<T>[number] {
  return {
    title: '',
    key: '__delete',
    width: 48,
    fixed: 'right',
    render: (_v, _r, i) => (
      <Button
        type="text"
        size="small"
        danger
        icon={<DeleteOutlined />}
        aria-label="删除行"
        onClick={() => onDelete(i)}
      />
    ),
  };
}

export function specColumns(
  key: 'ui' | 'vfx',
  updateScript: (u: (d: CreativeScriptDoc) => CreativeScriptDoc) => void,
): ColumnsType<SpecAssetRow> {
  const patch = (i: number, p: Partial<SpecAssetRow>) =>
    updateScript((d) => ({
      ...d,
      assetSkeleton: {
        ...d.assetSkeleton,
        [key]: patchRow(d.assetSkeleton[key], i, p),
      },
    }));
  return [
    { title: '序号', width: 56, render: (_v, _r, i) => i + 1 },
    {
      title: '名称',
      dataIndex: 'name',
      width: 160,
      render: (v: string, _r, i) => (
        <CellInput value={v} onChange={(val) => patch(i, { name: val })} />
      ),
    },
    {
      title: '格式',
      dataIndex: 'format',
      width: 90,
      render: (v: string, _r, i) => (
        <CellInput value={v} onChange={(val) => patch(i, { format: val })} />
      ),
    },
    {
      title: '分辨率',
      dataIndex: 'resolution',
      width: 100,
      render: (v: string, _r, i) => (
        <CellInput value={v} onChange={(val) => patch(i, { resolution: val })} />
      ),
    },
    {
      title: '备注',
      dataIndex: 'note',
      width: 140,
      render: (v: string, _r, i) => (
        <CellInput value={v} onChange={(val) => patch(i, { note: val })} />
      ),
    },
    assetDeleteCol<SpecAssetRow>((i) =>
      updateScript((d) => ({
        ...d,
        assetSkeleton: {
          ...d.assetSkeleton,
          [key]: d.assetSkeleton[key].filter((_, idx) => idx !== i),
        },
      })),
    ),
  ];
}

export function AssetTableCard<T extends object>(props: {
  title: string;
  columns: ColumnsType<T>;
  dataSource: T[];
  onAdd?: () => void;
}) {
  return (
    <Card
      size="small"
      type="inner"
      className="cg-asset-card"
      title={props.title}
      extra={
        props.onAdd ? (
          <Button size="small" type="link" icon={<PlusOutlined />} onClick={props.onAdd}>
            添加行
          </Button>
        ) : null
      }
    >
      <ResizableTable
        size="small"
        pagination={false}
        rowKey={(_, i) => String(i)}
        scroll={{ x: true }}
        dataSource={props.dataSource}
        columns={props.columns}
      />
    </Card>
  );
}

export function Field(props: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Text type="secondary">{props.label}</Text>
      <div style={{ marginTop: 4 }}>{props.children}</div>
    </div>
  );
}

export function StepCard(props: {
  title: string;
  children: React.ReactNode;
  onPrev?: () => void;
  onNext?: () => void;
  nextLabel?: string;
  extraActions?: React.ReactNode;
}) {
  return (
    <Card size="small" className="cg-card" bordered={false} title={props.title}>
      {props.children}
      <Space style={{ marginTop: 16 }} wrap>
        {props.onPrev && (
          <Button icon={<LeftOutlined />} onClick={props.onPrev}>
            上一步
          </Button>
        )}
        {props.extraActions}
        {props.onNext && (
          <Button type="primary" icon={<RightOutlined />} onClick={() => void props.onNext?.()}>
            {props.nextLabel ?? '下一步'}
          </Button>
        )}
      </Space>
    </Card>
  );
}

export const SelectChip = React.memo(function SelectChip(props: {
  id: string;
  label: string;
  on: boolean;
  onToggle: (id: string) => void;
}) {
  return (
    <button
      type="button"
      className={`tag-pool-chip${props.on ? ' is-on' : ''}`}
      onClick={() => props.onToggle(props.id)}
      aria-pressed={props.on}
      title={props.label}
    >
      <span className="tag-pool-chip-main">
        <span className="tag-pool-chip-dot" aria-hidden />
        <span className="tag-pool-chip-label">{props.label}</span>
      </span>
    </button>
  );
});

export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}
