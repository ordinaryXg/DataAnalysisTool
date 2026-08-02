import React, { useMemo } from 'react';
import { Input } from 'antd';
import type { CreativeScriptDoc, StoryboardBeat } from '../../../modules/creative';
import { ResizableTable } from '../ResizableTable';

const { TextArea } = Input;

export type StoryboardTableEditorProps = {
  storyboard: StoryboardBeat[];
  locked: boolean;
  updateScript: (updater: (doc: CreativeScriptDoc) => CreativeScriptDoc) => void;
};

export const StoryboardTableEditor = React.memo(function StoryboardTableEditor({
  storyboard,
  locked,
  updateScript,
}: StoryboardTableEditorProps) {
  const columns = useMemo(
    () => [
      { title: '时段', dataIndex: 'timeRange', width: 90, ellipsis: true },
      {
        title: '引导动作',
        dataIndex: 'action',
        width: 120,
        render: (v: string, row: StoryboardBeat) => (
          <Input
            size="small"
            disabled={locked}
            value={v}
            onChange={(e) =>
              updateScript((d) => ({
                ...d,
                storyboard: d.storyboard.map((b) =>
                  b.index === row.index ? { ...b, action: e.target.value } : b,
                ),
              }))
            }
          />
        ),
      },
      {
        title: '描述',
        dataIndex: 'description',
        width: 320,
        render: (v: string, row: StoryboardBeat) => (
          <TextArea
            size="small"
            disabled={locked}
            className="cg-storyboard-desc"
            autoSize={{ minRows: 2, maxRows: 12 }}
            value={v}
            onChange={(e) =>
              updateScript((d) => ({
                ...d,
                storyboard: d.storyboard.map((b) =>
                  b.index === row.index ? { ...b, description: e.target.value } : b,
                ),
              }))
            }
          />
        ),
      },
      {
        title: '备注',
        dataIndex: 'note',
        width: 160,
        render: (v: string, row: StoryboardBeat) => (
          <Input
            size="small"
            disabled={locked}
            value={v}
            onChange={(e) =>
              updateScript((d) => ({
                ...d,
                storyboard: d.storyboard.map((b) =>
                  b.index === row.index ? { ...b, note: e.target.value } : b,
                ),
              }))
            }
          />
        ),
      },
    ],
    [locked, updateScript],
  );

  return (
    <ResizableTable
      size="small"
      pagination={false}
      rowKey="index"
      scroll={{ x: 720 }}
      dataSource={storyboard}
      columns={columns}
    />
  );
});
