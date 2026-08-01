import React, { useEffect, useRef, useState } from 'react';
import { Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';

/** 可拖拽调整列宽的 Table（表头右侧拖动手柄） */
export function ResizableTable<T extends object>(
  props: React.ComponentProps<typeof Table<T>>,
) {
  const { columns: rawColumns, ...rest } = props;
  const cols = (rawColumns ?? []) as ColumnsType<T>;
  const [widths, setWidths] = useState<Record<number, number>>(() => {
    const init: Record<number, number> = {};
    cols.forEach((c, i) => {
      if (typeof c.width === 'number') init[i] = c.width;
    });
    return init;
  });

  const dragging = useRef<{ index: number; startX: number; startW: number } | null>(
    null,
  );

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const d = dragging.current;
      if (!d) return;
      const next = Math.max(64, d.startW + (e.clientX - d.startX));
      setWidths((prev) => ({ ...prev, [d.index]: next }));
    };
    const onUp = () => {
      dragging.current = null;
      document.body.classList.remove('cg-col-resizing');
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  const columns = cols.map((col, index) => {
    const width = widths[index] ?? (typeof col.width === 'number' ? col.width : undefined);
    const title = (
      <div className="cg-th-resize">
        <span className="cg-th-resize-label">{col.title as React.ReactNode}</span>
        <span
          className="cg-th-resize-handle"
          onMouseDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            document.body.classList.add('cg-col-resizing');
            dragging.current = {
              index,
              startX: e.clientX,
              startW: width ?? 120,
            };
          }}
        />
      </div>
    );
    return {
      ...col,
      width,
      title,
      onHeaderCell: () => ({ style: { position: 'relative' as const } }),
    };
  });

  return <Table<T> {...rest} columns={columns} />;
}
