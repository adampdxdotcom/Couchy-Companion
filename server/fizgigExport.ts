import fs from 'fs/promises';
import path from 'path';
import { readSetImageFile } from './sets.ts';

const MAX_EXPORT_IMAGE_BYTES = 20 * 1024 * 1024;
const SAFE_SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const SEQ_FILE_RE = /^(\d+)\.(png|jpg|webp|txt)$/i;

const MIME_TO_EXT: Record<string, 'png' | 'jpg' | 'webp'> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

export interface FizgigExportInput {
  triggerWord: string;
  includeCaptions: boolean;
  items: Array<{
    imageDataUrl?: string;
    captionText: string;
  }>;
}

export function getFizgigDir(): string {
  // Prefer explicit container target FIZGIG_EXPORT_DIR; fall back to FIZGIG_TRAIN_DIR or local dev folder.
  const configured =
    process.env.FIZGIG_EXPORT_DIR?.trim() || process.env.FIZGIG_TRAIN_DIR?.trim();
  return path.resolve(
    configured || path.join(process.cwd(), 'data', 'fizgig_training')
  );
}

// Convert trigger word into a CLI-friendly folder name (spaces -> underscores).
export function sanitizeFizgigSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '')
    .slice(0, 64);
}

function matchesMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 12) return false;
  if (mimeType === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mimeType === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function decodeDataUrl(dataUrl: string): { buffer: Buffer; ext: 'png' | 'jpg' | 'webp' } {
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/);
  if (!match) {
    throw new Error('Unsupported or malformed image data URL.');
  }
  const mimeType = match[1];
  const ext = MIME_TO_EXT[mimeType];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_EXPORT_IMAGE_BYTES) {
    throw new Error('Image exceeds maximum allowed size (20 MB).');
  }
  if (!matchesMagicBytes(buffer, mimeType)) {
    throw new Error('Image bytes do not match declared MIME type.');
  }
  return { buffer, ext };
}

async function resolveImageBytes(
  src: string
): Promise<{ buffer: Buffer; ext: 'png' | 'jpg' | 'webp' } | null> {
  if (src.startsWith('data:image/')) {
    return decodeDataUrl(src);
  }
  const match = src.match(
    /^\/api\/sets\/([a-z0-9][a-z0-9_-]{0,63})\/files\/(references|images)\/([a-zA-Z0-9._-]+\.(?:png|jpg|webp))$/
  );
  if (!match) return null;
  const existing = await readSetImageFile(
    match[1],
    match[2] as 'references' | 'images',
    match[3]
  );
  if (!existing) return null;
  return {
    buffer: existing.buffer,
    ext: MIME_TO_EXT[existing.mimeType] || 'png',
  };
}

function formatCaption(captionText: string, triggerWord: string): string {
  const cleanCaption = captionText.trim();
  const cleanTrigger = triggerWord.trim();
  if (!cleanTrigger) return cleanCaption;
  if (cleanCaption.toLowerCase().startsWith(cleanTrigger.toLowerCase())) {
    return cleanCaption;
  }
  return cleanCaption ? `${cleanTrigger}, ${cleanCaption}` : cleanTrigger;
}

// Find the next available sequential index so repeated exports append safely.
async function findNextSequenceIndex(targetDir: string): Promise<number> {
  const files = await fs.readdir(targetDir).catch(() => []);
  let maxSeq = 0;
  for (const name of files) {
    const match = name.match(SEQ_FILE_RE);
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (Number.isFinite(num) && num > maxSeq) {
        maxSeq = num;
      }
    }
  }
  return maxSeq + 1;
}

/**
 * Additively exports approved images and optional .txt captions to
 * <FIZGIG_DIR>/<trigger_word>/ using sequential numbering (001, 002, ...).
 */
export async function exportApprovedToFizgig(input: FizgigExportInput): Promise<{
  slug: string;
  exportedCount: number;
  startIndex: number;
  endIndex: number;
}> {
  const triggerWord = (input.triggerWord || '').trim();
  const slug = sanitizeFizgigSlug(triggerWord);
  if (!slug || !SAFE_SLUG_RE.test(slug)) {
    throw new Error('Enter a valid trigger word before exporting to Fizgig.');
  }

  const items = Array.isArray(input.items) ? input.items : [];
  if (items.length === 0) {
    throw new Error('Select at least one approved image before exporting.');
  }

  const baseDir = getFizgigDir();
  const targetDir = path.resolve(baseDir, slug);
  if (!targetDir.startsWith(baseDir + path.sep)) {
    throw new Error('Invalid Fizgig export path.');
  }

  await fs.mkdir(targetDir, { recursive: true });
  const startIndex = await findNextSequenceIndex(targetDir);
  let seq = startIndex;
  let exportedCount = 0;

  for (const item of items) {
    if (!item.imageDataUrl) continue;
    const resolved = await resolveImageBytes(item.imageDataUrl);
    if (!resolved) continue;

    const padded = String(seq).padStart(3, '0');
    await fs.writeFile(
      path.join(targetDir, `${padded}.${resolved.ext}`),
      resolved.buffer
    );

    if (input.includeCaptions) {
      await fs.writeFile(
        path.join(targetDir, `${padded}.txt`),
        formatCaption(item.captionText, triggerWord),
        'utf8'
      );
    }

    seq += 1;
    exportedCount += 1;
  }

  if (exportedCount === 0) {
    throw new Error('No valid approved images were available to export.');
  }

  return {
    slug,
    exportedCount,
    startIndex,
    endIndex: seq - 1,
  };
}
