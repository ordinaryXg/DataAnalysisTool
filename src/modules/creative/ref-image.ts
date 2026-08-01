/** 资产参考图：存库值为 `refimg:{relPath}`，便于与旧文本占位区分 */

export const REF_IMAGE_TOKEN_PREFIX = 'refimg:';
export const REF_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const REF_IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'gif'] as const;

export function isRefImageToken(value: string): boolean {
  return typeof value === 'string' && value.startsWith(REF_IMAGE_TOKEN_PREFIX);
}

export function refImageRelPath(value: string): string | null {
  if (!isRefImageToken(value)) return null;
  return value.slice(REF_IMAGE_TOKEN_PREFIX.length);
}

export function toRefImageToken(relPath: string): string {
  return `${REF_IMAGE_TOKEN_PREFIX}${relPath}`;
}

/** Markdown / 表格展示用文件名 */
export function displayRefImageLabel(value: string): string {
  if (!value?.trim()) return '';
  if (!isRefImageToken(value)) return value;
  const base = value.split(/[/\\]/).pop() ?? value;
  return base.replace(/^[a-f0-9]{12}_/i, '') || base;
}

export function isAllowedRefImageExt(ext: string): boolean {
  return (REF_IMAGE_EXTENSIONS as readonly string[]).includes(ext.toLowerCase());
}
