import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // 12 MB binary cap
const SAFE_FILENAME_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$/;

const MIME_TO_EXT: Record<string, 'png' | 'jpg' | 'webp'> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

const EXT_TO_MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
};

export function getUploadDir(): string {
  const configured = process.env.UPLOAD_DIR?.trim();
  return path.resolve(configured || path.join(process.cwd(), 'uploads'));
}

export async function ensureUploadDir(): Promise<string> {
  const dir = getUploadDir();
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

// Verify upload directory exists and is writable by the running UID/GID.
export async function isUploadDirWritable(): Promise<boolean> {
  try {
    const dir = await ensureUploadDir();
    await fs.access(dir, fs.constants.W_OK | fs.constants.R_OK);
    return true;
  } catch {
    return false;
  }
}

// Check binary header signatures so non-image payloads cannot spoof image MIME types.
function matchesMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 12) return false;
  if (mimeType === 'image/png') {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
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

// Strict filename and directory confinement guard to prevent path traversal.
export function resolveSafeUploadPath(fileName: string): {
  fullPath: string;
  mimeType: string;
} | null {
  if (!SAFE_FILENAME_RE.test(fileName)) return null;
  const baseDir = getUploadDir();
  const resolved = path.resolve(baseDir, fileName);
  if (!resolved.startsWith(baseDir + path.sep)) return null;
  const ext = path.extname(fileName).toLowerCase();
  const mimeType = EXT_TO_MIME[ext];
  if (!mimeType) return null;
  return { fullPath: resolved, mimeType };
}

export async function saveUploadedImage(
  base64Data: string,
  mimeType: string
): Promise<{ fileName: string; mimeType: string; sizeBytes: number }> {
  const ext = MIME_TO_EXT[mimeType];
  if (!ext) {
    throw new Error('Only PNG, JPEG, and WebP images are supported.');
  }

  const cleanBase64 = base64Data.replace(/^data:[^;]+;base64,/, '').trim();
  const buffer = Buffer.from(cleanBase64, 'base64');

  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('Image size must be between 1 byte and 12 MB.');
  }

  if (!matchesMagicBytes(buffer, mimeType)) {
    throw new Error('Uploaded file bytes do not match the declared image format.');
  }

  const dir = await ensureUploadDir();
  const fileName = `${crypto.randomUUID()}.${ext}`;
  const fullPath = path.resolve(dir, fileName);

  if (!fullPath.startsWith(dir + path.sep)) {
    throw new Error('Invalid upload destination path.');
  }

  await fs.writeFile(fullPath, buffer);
  return { fileName, mimeType, sizeBytes: buffer.length };
}

export async function readUploadedImage(
  fileName: string
): Promise<{ base64: string; buffer: Buffer; mimeType: string } | null> {
  const target = resolveSafeUploadPath(fileName);
  if (!target) return null;
  try {
    const buffer = await fs.readFile(target.fullPath);
    return {
      buffer,
      base64: buffer.toString('base64'),
      mimeType: target.mimeType,
    };
  } catch {
    return null;
  }
}

export async function deleteUploadedImage(fileName: string): Promise<boolean> {
  const target = resolveSafeUploadPath(fileName);
  if (!target) return false;
  try {
    await fs.unlink(target.fullPath);
    return true;
  } catch {
    return false;
  }
}
