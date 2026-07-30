/** 拖拽/导入文件约束（与 UI、IPC 共用） */
export const IMPORT_MAX_BYTES = 20 * 1024 * 1024; // 20MB
export const IMPORT_ALLOWED_EXTENSIONS = ['.xlsx', '.xls', '.csv'] as const;

export function getFileExtension(filename: string): string {
  const i = filename.lastIndexOf('.');
  return i >= 0 ? filename.slice(i).toLowerCase() : '';
}

export function assertImportFileAllowed(filename: string, byteLength: number): void {
  const ext = getFileExtension(filename);
  if (!(IMPORT_ALLOWED_EXTENSIONS as readonly string[]).includes(ext)) {
    throw new Error('仅支持导入 .xlsx / .xls / .csv 文件');
  }
  if (byteLength <= 0) {
    throw new Error('文件为空，无法导入');
  }
  if (byteLength > IMPORT_MAX_BYTES) {
    throw new Error('文件过大：单文件不得超过 20MB');
  }
}
