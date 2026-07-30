import React, { useCallback, useState } from 'react';
import { InboxOutlined } from '@ant-design/icons';
import { Typography } from 'antd';
import { IMPORT_MAX_BYTES } from '../../shared/import-limits';

const { Text } = Typography;

type Props = {
  disabled?: boolean;
  onDropFile: (file: File) => void;
  onBrowse: () => void;
};

export const ImportDropZone: React.FC<Props> = ({ disabled, onDropFile, onBrowse }) => {
  const [dragging, setDragging] = useState(false);

  const onDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!disabled) setDragging(true);
    },
    [disabled],
  );

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDragging(false);
      if (disabled) return;
      const file = e.dataTransfer.files?.[0];
      if (file) onDropFile(file);
    },
    [disabled, onDropFile],
  );

  return (
    <div
      role="button"
      tabIndex={0}
      className={`import-drop-zone${dragging ? ' is-dragging' : ''}${disabled ? ' is-disabled' : ''}`}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onClick={() => {
        if (!disabled) onBrowse();
      }}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !disabled) {
          e.preventDefault();
          onBrowse();
        }
      }}
    >
      <InboxOutlined style={{ fontSize: 28, color: '#1677ff' }} />
      <div>
        <Text strong>拖入表格文件到此处</Text>
        <Text type="secondary">，或点击选择文件</Text>
      </div>
      <Text type="secondary" style={{ fontSize: 12 }}>
        支持 xlsx / xls / csv，单文件不超过 {Math.round(IMPORT_MAX_BYTES / (1024 * 1024))}MB
      </Text>
    </div>
  );
};
