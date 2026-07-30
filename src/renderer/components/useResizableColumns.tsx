import React, { useCallback, useRef, useState } from 'react';
import type { ColumnsType, ColumnType } from 'antd/es/table';

type ResizeState = {
  key: string;
  startX: number;
  startWidth: number;
};

function ResizableTitle({
  width,
  onResizeStart,
  children,
  ...rest
}: React.ThHTMLAttributes<HTMLTableCellElement> & {
  width?: number;
  onResizeStart?: (e: React.MouseEvent) => void;
}) {
  if (!width) {
    return <th {...rest}>{children}</th>;
  }
  return (
    <th {...rest} style={{ ...rest.style, position: 'relative' }}>
      {children}
      <span
        className="table-col-resizer"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={onResizeStart}
      />
    </th>
  );
}

export function useResizableColumns<T>(
  baseColumns: ColumnsType<T>,
): ColumnsType<T> {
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

  return baseColumns.map((col) => {
    const key = String(col.key ?? '');
    const typed = col as ColumnType<T>;
    const width = widths[key] ?? (typeof typed.width === 'number' ? typed.width : undefined);
    return {
      ...col,
      width,
      onHeaderCell: () => ({
        width,
        onResizeStart: (e: React.MouseEvent) => {
          if (!width) return;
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
  });
}

export const resizableTableComponents = {
  header: {
    cell: ResizableTitle,
  },
};
