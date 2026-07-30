import React, { useCallback, useMemo, useRef, useState } from 'react';
import type { ColumnsType, ColumnType } from 'antd/es/table';

type ResizeState = {
  key: string;
  startX: number;
  startWidth: number;
};

type ResizableTitleProps = React.ThHTMLAttributes<HTMLTableCellElement> & {
  width?: number;
  onResizeStart?: (e: React.MouseEvent) => void;
};

const ResizableTitle = React.forwardRef<HTMLTableCellElement, ResizableTitleProps>(
  ({ width, onResizeStart, children, ...rest }, ref) => {
    if (width == null) {
      return (
        <th {...rest} ref={ref}>
          {children}
        </th>
      );
    }
    return (
      <th {...rest} ref={ref} style={{ ...rest.style, position: 'relative' }}>
        {children}
        <span
          className="table-col-resizer"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={onResizeStart}
        />
      </th>
    );
  },
);
ResizableTitle.displayName = 'ResizableTitle';

export function useResizableColumns<T>(baseColumns: ColumnsType<T>): {
  columns: ColumnsType<T>;
  scrollX: number;
} {
  const [widths, setWidths] = useState<Record<string, number>>({});
  const dragRef = useRef<ResizeState | null>(null);

  const onMouseMove = useCallback((e: MouseEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const next = Math.max(60, drag.startWidth + (e.clientX - drag.startX));
    setWidths((prev) => ({ ...prev, [drag.key]: next }));
  }, []);

  const onMouseUp = useCallback(() => {
    dragRef.current = null;
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('mouseup', onMouseUp);
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
  }, [onMouseMove]);

  const columns = useMemo(
    () =>
      baseColumns.map((col) => {
        const key = String(col.key ?? '');
        const typed = col as ColumnType<T>;
        const width = widths[key] ?? (typeof typed.width === 'number' ? typed.width : undefined);
        return {
          ...col,
          width,
          onHeaderCell: () => ({
            width,
            onResizeStart: (e: React.MouseEvent) => {
              if (width == null) return;
              e.preventDefault();
              e.stopPropagation();
              dragRef.current = { key, startX: e.clientX, startWidth: width };
              document.addEventListener('mousemove', onMouseMove);
              document.addEventListener('mouseup', onMouseUp);
              document.body.style.cursor = 'col-resize';
              document.body.style.userSelect = 'none';
            },
          }),
        };
      }),
    [baseColumns, widths, onMouseMove, onMouseUp],
  );

  const scrollX = useMemo(() => {
    const sum = columns.reduce((acc, col) => {
      const w = typeof col.width === 'number' ? col.width : 120;
      return acc + w;
    }, 0);
    // 展开列约 48px + 余量，确保总宽大于容器以出现横向滚动
    return Math.max(sum + 64, 1400);
  }, [columns]);

  return { columns, scrollX };
}

export const resizableTableComponents = {
  header: {
    cell: ResizableTitle,
  },
};
