import { app } from 'electron';
import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import type { CompetitorAttachment } from '../modules/creative';
import {
  REF_IMAGE_EXTENSIONS,
  REF_IMAGE_MAX_BYTES,
} from '../modules/creative/ref-image';

const MAX_ATTACHMENT_BYTES = 200 * 1024 * 1024;

export type CreativeRefImage = {
  id: string;
  name: string;
  relPath: string;
  size: number;
  addedAt: string;
};

export function creativeAttachmentsDir(sessionId: string): string {
  return path.join(app.getPath('userData'), 'creative-attachments', sessionId);
}

export function creativeRefImagesDir(sessionId: string): string {
  return path.join(creativeAttachmentsDir(sessionId), 'ref-images');
}

function safeBaseName(name: string): string {
  return path
    .basename(name)
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    .slice(0, 180);
}

/** 将选中文件复制到会话附件目录，返回元数据列表 */
export function importCreativeAttachments(
  sessionId: string,
  filePaths: string[],
): CompetitorAttachment[] {
  if (!sessionId?.trim()) throw new Error('无效的创意会话');
  const dir = creativeAttachmentsDir(sessionId);
  fs.mkdirSync(dir, { recursive: true });
  const out: CompetitorAttachment[] = [];
  for (const src of filePaths) {
    if (!src || !fs.existsSync(src)) continue;
    const stat = fs.statSync(src);
    if (!stat.isFile()) continue;
    if (stat.size > MAX_ATTACHMENT_BYTES) {
      throw new Error(`文件过大（上限 200MB）：${path.basename(src)}`);
    }
    const id = randomUUID().replace(/-/g, '').slice(0, 12);
    const base = safeBaseName(src);
    const relPath = `${id}_${base}`;
    const dest = path.join(dir, relPath);
    fs.copyFileSync(src, dest);
    out.push({
      id,
      name: base,
      relPath,
      size: stat.size,
      addedAt: new Date().toISOString(),
    });
  }
  return out;
}

export function resolveCreativeAttachmentPath(
  sessionId: string,
  relPath: string,
): string {
  const dir = creativeAttachmentsDir(sessionId);
  const resolved = path.resolve(dir, relPath);
  if (!resolved.startsWith(path.resolve(dir))) {
    throw new Error('非法附件路径');
  }
  if (!fs.existsSync(resolved)) {
    throw new Error('附件不存在或已被删除');
  }
  return resolved;
}

export function deleteCreativeAttachmentFile(
  sessionId: string,
  relPath: string,
): void {
  try {
    const p = resolveCreativeAttachmentPath(sessionId, relPath);
    fs.unlinkSync(p);
  } catch {
    // 文件已不在则忽略
  }
}

function assertRefImageFile(src: string): { base: string; size: number; ext: string } {
  const base = safeBaseName(src);
  const ext = path.extname(base).replace(/^\./, '').toLowerCase();
  if (!(REF_IMAGE_EXTENSIONS as readonly string[]).includes(ext)) {
    throw new Error(
      `参考图仅支持 ${REF_IMAGE_EXTENSIONS.join('/').toUpperCase()}，当前：${base}`,
    );
  }
  const stat = fs.statSync(src);
  if (!stat.isFile()) throw new Error(`不是有效文件：${base}`);
  if (stat.size > REF_IMAGE_MAX_BYTES) {
    throw new Error(`参考图过大（上限 5MB）：${base}`);
  }
  return { base, size: stat.size, ext };
}

/** 复制参考图到会话目录（assets/ref-images） */
export function importCreativeRefImages(
  sessionId: string,
  filePaths: string[],
): CreativeRefImage[] {
  if (!sessionId?.trim()) throw new Error('无效的创意会话');
  const dir = creativeRefImagesDir(sessionId);
  fs.mkdirSync(dir, { recursive: true });
  const out: CreativeRefImage[] = [];
  for (const src of filePaths) {
    if (!src || !fs.existsSync(src)) continue;
    const { base, size } = assertRefImageFile(src);
    const id = randomUUID().replace(/-/g, '').slice(0, 12);
    const relPath = path.join('ref-images', `${id}_${base}`).replace(/\\/g, '/');
    const dest = path.join(creativeAttachmentsDir(sessionId), relPath);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
    out.push({
      id,
      name: base,
      relPath,
      size,
      addedAt: new Date().toISOString(),
    });
  }
  return out;
}

export function resolveCreativeRefImagePath(
  sessionId: string,
  relPath: string,
): string {
  const dir = creativeAttachmentsDir(sessionId);
  const resolved = path.resolve(dir, relPath);
  if (!resolved.startsWith(path.resolve(dir))) {
    throw new Error('非法参考图路径');
  }
  if (!fs.existsSync(resolved)) {
    throw new Error('参考图不存在或已被删除');
  }
  return resolved;
}

export function readCreativeAssetDataUrl(
  sessionId: string,
  relPath: string,
): string {
  const abs = resolveCreativeRefImagePath(sessionId, relPath);
  const buf = fs.readFileSync(abs);
  const ext = path.extname(abs).replace(/^\./, '').toLowerCase();
  const mime =
    ext === 'jpg' || ext === 'jpeg'
      ? 'image/jpeg'
      : ext === 'png'
        ? 'image/png'
        : ext === 'webp'
          ? 'image/webp'
          : ext === 'gif'
            ? 'image/gif'
            : 'application/octet-stream';
  return `data:${mime};base64,${buf.toString('base64')}`;
}

export function deleteCreativeRefImageFile(
  sessionId: string,
  relPath: string,
): void {
  try {
    const p = resolveCreativeRefImagePath(sessionId, relPath);
    fs.unlinkSync(p);
  } catch {
    // ignore
  }
}
