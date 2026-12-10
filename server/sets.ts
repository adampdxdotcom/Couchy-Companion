import fs from 'fs/promises';
import path from 'path';
import { readUploadedImage } from './uploads.ts';

const MAX_SET_IMAGE_BYTES = 20 * 1024 * 1024; // 20 MB cap for up to 4K PNGs
const SAFE_SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const SAFE_FILE_RE = /^[a-zA-Z0-9._-]+\.(png|jpg|webp)$/;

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

export interface SetReferenceMeta {
  fileName: string;
  originalFileName: string;
  mimeType: string;
  width: number;
  height: number;
}

export interface SavedGalleryRecord {
  id: string;
  slotNumber: number;
  bucketId: string;
  bucketName: string;
  promptId: string;
  promptTitle: string;
  promptText: string;
  captionText: string;
  included: boolean;
  modelId: string;
  imageSize: string;
  aspectRatio: string;
  estimatedCost: number;
  createdAt: number;
  imageFile: string;
}

export interface SavedSetManifest {
  version: 1;
  slug: string;
  triggerWord: string;
  savedAt: string;
  settings: Record<string, unknown>;
  exportSettings: Record<string, unknown>;
  faceRef: SetReferenceMeta | null;
  bodyRef: SetReferenceMeta | null;
  gallery: SavedGalleryRecord[];
  failedPromptIds?: string[];
}

export interface SaveSetInput {
  setName: string;
  triggerWord: string;
  previousDraftSlug?: string;
  allowOverwrite?: boolean;
  failedPromptIds?: string[];
  settings: Record<string, unknown>;
  exportSettings: Record<string, unknown>;
  faceRef: {
    uploadId?: string;
    setRef?: { slug: string; fileName: string };
    dataUrl?: string;
    base64?: string;
    mimeType: string;
    fileName: string;
    width: number;
    height: number;
  } | null;
  bodyRef: {
    uploadId?: string;
    setRef?: { slug: string; fileName: string };
    dataUrl?: string;
    base64?: string;
    mimeType: string;
    fileName: string;
    width: number;
    height: number;
  } | null;
  gallery: Array<{
    id: string;
    slotNumber: number;
    bucketId: string;
    bucketName: string;
    promptId: string;
    promptTitle: string;
    promptText: string;
    captionText: string;
    included: boolean;
    modelId: string;
    imageSize: string;
    aspectRatio: string;
    estimatedCost: number;
    createdAt: number;
    imageDataUrl?: string;
  }>;
}

export function getSetsDir(): string {
  const configured = process.env.SETS_DIR?.trim();
  return path.resolve(configured || path.join(process.cwd(), 'data', 'sets'));
}

export async function ensureSetsDir(): Promise<string> {
  const dir = getSetsDir();
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export async function isSetsDirWritable(): Promise<boolean> {
  try {
    const dir = await ensureSetsDir();
    await fs.access(dir, fs.constants.W_OK | fs.constants.R_OK);
    return true;
  } catch {
    return false;
  }
}

export function sanitizeSetSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 64);
}

export class SetExistsError extends Error {
  readonly code = 'SET_EXISTS';
  readonly slug: string;
  readonly suggestedSlug: string;

  constructor(slug: string, suggestedSlug: string) {
    super(`A saved set folder named "${slug}" already exists.`);
    this.name = 'SetExistsError';
    this.slug = slug;
    this.suggestedSlug = suggestedSlug;
  }
}

export async function setFolderExists(slug: string): Promise<boolean> {
  if (!SAFE_SLUG_RE.test(slug)) return false;
  const setDir = resolveConfinedPath(getSetsDir(), slug);
  if (!setDir) return false;
  try {
    await fs.access(setDir);
    return true;
  } catch {
    return false;
  }
}

/** Permanently removes a saved set folder under SETS_DIR with strict path confinement. */
export async function deleteSavedSetFolder(slug: string): Promise<boolean> {
  if (!SAFE_SLUG_RE.test(slug)) return false;
  const setDir = resolveConfinedPath(getSetsDir(), slug);
  if (!setDir) return false;
  await fs.rm(setDir, { recursive: true, force: true });
  return true;
}

/**
 * Returns baseSlug if unused, otherwise baseSlug-2, baseSlug-3, etc.
 */
export async function findAvailableSetSlug(baseSlug: string): Promise<string> {
  const clean = sanitizeSetSlug(baseSlug) || 'dataset';
  if (!(await setFolderExists(clean))) return clean;
  for (let i = 2; i < 1000; i++) {
    const suffix = `-${i}`;
    const candidate = `${clean.slice(0, 64 - suffix.length)}${suffix}`;
    if (!(await setFolderExists(candidate))) return candidate;
  }
  return `${clean.slice(0, 50)}-${Date.now().toString(36)}`;
}

function resolveConfinedPath(baseDir: string, ...segments: string[]): string | null {
  const resolvedBase = path.resolve(baseDir);
  const resolved = path.resolve(resolvedBase, ...segments);
  if (!resolved.startsWith(resolvedBase + path.sep)) return null;
  return resolved;
}

// Validate image magic bytes and return the true MIME type + extension.
function detectImageFormat(
  buf: Buffer
): { mimeType: string; ext: 'png' | 'jpg' | 'webp' } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { mimeType: 'image/png', ext: 'png' };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: 'jpg' };
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', ext: 'webp' };
  }
  return null;
}

function decodeDataUrl(dataUrl: string): { buffer: Buffer; mimeType: string; ext: 'png' | 'jpg' | 'webp' } {
  const match = dataUrl.match(/^data:image\/(?:png|jpeg|jpg|webp);base64,([\s\S]+)$/i);
  if (!match) {
    throw new Error('Unsupported or malformed image data URL.');
  }
  const buffer = Buffer.from(match[1], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_SET_IMAGE_BYTES) {
    throw new Error('Image exceeds maximum allowed size (20 MB).');
  }
  const detected = detectImageFormat(buffer);
  if (!detected) {
    throw new Error('Image bytes are not a valid PNG, JPEG, or WebP file.');
  }
  return { buffer, mimeType: detected.mimeType, ext: detected.ext };
}

// Parse an existing /api/sets/:slug/files/:bucket/:fileName(?v=...) URL into safe components.
function parseSetFileUrl(
  url: string
): { slug: string; bucket: 'references' | 'images'; fileName: string } | null {
  const match = url.match(
    /^\/api\/sets\/([a-z0-9][a-z0-9_-]{0,63})\/files\/(references|images)\/([a-zA-Z0-9._-]+\.(?:png|jpg|webp))(?:\?[^#]*)?$/
  );
  if (!match) return null;
  return {
    slug: match[1],
    bucket: match[2] as 'references' | 'images',
    fileName: match[3],
  };
}

/**
 * Reads an image from a saved set's references/ or images/ folder with strict confinement.
 */
export async function readSetImageFile(
  slug: string,
  bucket: 'references' | 'images',
  fileName: string
): Promise<{ buffer: Buffer; base64: string; mimeType: string } | null> {
  if (!SAFE_SLUG_RE.test(slug) || !SAFE_FILE_RE.test(fileName)) return null;
  const fullPath = resolveConfinedPath(getSetsDir(), slug, bucket, fileName);
  if (!fullPath) return null;

  const mimeType = EXT_TO_MIME[path.extname(fileName).toLowerCase()];
  if (!mimeType) return null;

  try {
    const buffer = await fs.readFile(fullPath);
    return { buffer, base64: buffer.toString('base64'), mimeType };
  } catch {
    return null;
  }
}

async function resolveReferenceBytes(
  ref: NonNullable<SaveSetInput['faceRef']>
): Promise<{ buffer: Buffer; mimeType: string; ext: 'png' | 'jpg' | 'webp' } | null> {
  if (ref.setRef) {
    const existing = await readSetImageFile(
      ref.setRef.slug,
      'references',
      ref.setRef.fileName
    );
    if (existing) {
      return {
        buffer: existing.buffer,
        mimeType: existing.mimeType,
        ext: MIME_TO_EXT[existing.mimeType] || 'png',
      };
    }
  }
  if (ref.uploadId) {
    const uploaded = await readUploadedImage(ref.uploadId);
    if (uploaded) {
      return {
        buffer: uploaded.buffer,
        mimeType: uploaded.mimeType,
        ext: MIME_TO_EXT[uploaded.mimeType] || 'png',
      };
    }
  }
  if (ref.dataUrl?.startsWith('data:image/')) {
    return decodeDataUrl(ref.dataUrl);
  }
  if (ref.dataUrl) {
    const parsed = parseSetFileUrl(ref.dataUrl);
    if (parsed) {
      const existing = await readSetImageFile(
        parsed.slug,
        parsed.bucket,
        parsed.fileName
      );
      if (existing) {
        return {
          buffer: existing.buffer,
          mimeType: existing.mimeType,
          ext: MIME_TO_EXT[existing.mimeType] || 'png',
        };
      }
    }
  }
  if (ref.base64 && ref.mimeType) {
    return decodeDataUrl(`data:${ref.mimeType};base64,${ref.base64}`);
  }
  return null;
}

function formatCaptionLine(captionText: string, triggerWord: string): string {
  const cleanCaption = captionText.trim();
  const cleanTrigger = triggerWord.trim();
  if (!cleanTrigger) return cleanCaption;
  if (cleanCaption.toLowerCase().startsWith(cleanTrigger.toLowerCase())) {
    return cleanCaption;
  }
  return cleanCaption ? `${cleanTrigger}, ${cleanCaption}` : cleanTrigger;
}

/**
 * Persists references, generated frames, .txt captions, and set.json to SETS_DIR/<slug>/.
 */
export async function saveSetToDisk(input: SaveSetInput): Promise<{
  slug: string;
  savedCount: number;
  savedAt: string;
  relativePath: string;
  absolutePath: string;
  imageUrls: Record<string, string>;
  faceRef: { setRef: { slug: string; fileName: string }; dataUrl: string } | null;
  bodyRef: { setRef: { slug: string; fileName: string }; dataUrl: string } | null;
}> {
  const slug = sanitizeSetSlug(input.setName || input.triggerWord || '');
  if (!slug || !SAFE_SLUG_RE.test(slug)) {
    throw new Error(
      'Enter a trigger word or set name using letters or numbers before saving.'
    );
  }

  const setsDir = await ensureSetsDir();
  const setDir = resolveConfinedPath(setsDir, slug);
  if (!setDir) throw new Error('Invalid set directory path.');

  if (input.allowOverwrite === false && (await setFolderExists(slug))) {
    const suggested = await findAvailableSetSlug(slug);
    throw new SetExistsError(slug, suggested);
  }

  const refsDir = path.join(setDir, 'references');
  const imagesDir = path.join(setDir, 'images');
  await fs.mkdir(refsDir, { recursive: true });
  await fs.mkdir(imagesDir, { recursive: true });

  // Buffer existing image files before rewriting so overwriting the same folder never clobbers source bytes.
  const preparedImages: Array<{
    item: SaveSetInput['gallery'][number];
    buffer: Buffer;
    ext: 'png' | 'jpg' | 'webp';
  }> = [];

  for (const item of input.gallery) {
    if (!item.imageDataUrl) continue;
    if (item.imageDataUrl.startsWith('data:image/')) {
      const decoded = decodeDataUrl(item.imageDataUrl);
      preparedImages.push({ item, buffer: decoded.buffer, ext: decoded.ext });
    } else {
      const parsed = parseSetFileUrl(item.imageDataUrl);
      if (parsed) {
        const existing = await readSetImageFile(
          parsed.slug,
          parsed.bucket,
          parsed.fileName
        );
        if (existing) {
          preparedImages.push({
            item,
            buffer: existing.buffer,
            ext: MIME_TO_EXT[existing.mimeType] || 'png',
          });
        }
      }
    }
  }

  const faceData = input.faceRef ? await resolveReferenceBytes(input.faceRef) : null;
  const bodyData = input.bodyRef ? await resolveReferenceBytes(input.bodyRef) : null;

  let savedFaceMeta: SetReferenceMeta | null = null;
  if (faceData && input.faceRef) {
    const faceFileName = `face.${faceData.ext}`;
    await fs.writeFile(path.join(refsDir, faceFileName), faceData.buffer);
    savedFaceMeta = {
      fileName: faceFileName,
      originalFileName: input.faceRef.fileName,
      mimeType: faceData.mimeType,
      width: input.faceRef.width,
      height: input.faceRef.height,
    };
  }

  let savedBodyMeta: SetReferenceMeta | null = null;
  if (bodyData && input.bodyRef) {
    const bodyFileName = `body.${bodyData.ext}`;
    await fs.writeFile(path.join(refsDir, bodyFileName), bodyData.buffer);
    savedBodyMeta = {
      fileName: bodyFileName,
      originalFileName: input.bodyRef.fileName,
      mimeType: bodyData.mimeType,
      width: input.bodyRef.width,
      height: input.bodyRef.height,
    };
  }

  // Write sequential image + caption pairs into images/ and remove stale leftovers.
  const keepFiles = new Set<string>();
  const savedGallery: SavedGalleryRecord[] = [];
  const imageUrls: Record<string, string> = {};
  const triggerWord = (input.triggerWord || '').trim();
  const cacheTag = Date.now().toString(36);

  for (let i = 0; i < preparedImages.length; i++) {
    const seq = String(i + 1).padStart(3, '0');
    const { item, buffer, ext } = preparedImages[i];
    const imageFile = `${seq}.${ext}`;
    const captionFile = `${seq}.txt`;

    await fs.writeFile(path.join(imagesDir, imageFile), buffer);
    await fs.writeFile(
      path.join(imagesDir, captionFile),
      formatCaptionLine(item.captionText, triggerWord),
      'utf8'
    );

    keepFiles.add(imageFile);
    keepFiles.add(captionFile);
    imageUrls[item.id] = `/api/sets/${slug}/files/images/${imageFile}?v=${cacheTag}`;

    savedGallery.push({
      id: item.id,
      slotNumber: i + 1,
      bucketId: item.bucketId,
      bucketName: item.bucketName,
      promptId: item.promptId,
      promptTitle: item.promptTitle,
      promptText: item.promptText,
      captionText: item.captionText,
      included: item.included,
      modelId: item.modelId,
      imageSize: item.imageSize,
      aspectRatio: item.aspectRatio,
      estimatedCost: item.estimatedCost,
      createdAt: item.createdAt,
      imageFile,
    });
  }

  const existingFiles = await fs.readdir(imagesDir).catch(() => []);
  await Promise.all(
    existingFiles
      .filter((f) => !keepFiles.has(f))
      .map((f) => fs.unlink(path.join(imagesDir, f)).catch(() => undefined))
  );

  const savedAt = new Date().toISOString();
  const cleanFailedIds = Array.isArray(input.failedPromptIds)
    ? Array.from(
        new Set(
          input.failedPromptIds.filter(
            (id): id is string => typeof id === 'string' && id.trim().length > 0
          )
        )
      )
    : [];

  const manifest: SavedSetManifest = {
    version: 1,
    slug,
    triggerWord,
    savedAt,
    settings: input.settings,
    exportSettings: input.exportSettings,
    faceRef: savedFaceMeta,
    bodyRef: savedBodyMeta,
    gallery: savedGallery,
    failedPromptIds: cleanFailedIds.length > 0 ? cleanFailedIds : undefined,
  };

  await fs.writeFile(
    path.join(setDir, 'set.json'),
    JSON.stringify(manifest, null, 2),
    'utf8'
  );

  // If renaming an auto-saved untitled draft into a named set, remove the old draft folder.
  const prevDraft = input.previousDraftSlug?.trim();
  if (
    prevDraft &&
    prevDraft.startsWith('untitled-') &&
    prevDraft !== slug &&
    SAFE_SLUG_RE.test(prevDraft)
  ) {
    const oldDraftDir = resolveConfinedPath(setsDir, prevDraft);
    if (oldDraftDir) {
      await fs.rm(oldDraftDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }

  return {
    slug,
    savedCount: savedGallery.length,
    savedAt,
    relativePath: `data/sets/${slug}`,
    absolutePath: setDir,
    imageUrls,
    faceRef: savedFaceMeta
      ? {
          setRef: { slug, fileName: savedFaceMeta.fileName },
          dataUrl: `/api/sets/${slug}/files/references/${savedFaceMeta.fileName}`,
        }
      : null,
    bodyRef: savedBodyMeta
      ? {
          setRef: { slug, fileName: savedBodyMeta.fileName },
          dataUrl: `/api/sets/${slug}/files/references/${savedBodyMeta.fileName}`,
        }
      : null,
  };
}

/**
 * Scans SETS_DIR and returns summaries for all valid saved sets sorted newest first.
 */
export async function listSavedSets() {
  const setsDir = await ensureSetsDir();
  const entries = await fs.readdir(setsDir, { withFileTypes: true }).catch(() => []);

  const summaries: Array<{
    slug: string;
    triggerWord: string;
    datasetMode: 'character' | 'outfit' | 'object';
    imageCount: number;
    savedAt: string;
    faceThumbUrl: string | null;
  }> = [];

  for (const entry of entries) {
    if (!entry.isDirectory() || !SAFE_SLUG_RE.test(entry.name)) continue;
    const manifestPath = resolveConfinedPath(setsDir, entry.name, 'set.json');
    if (!manifestPath) continue;

    try {
      const raw = await fs.readFile(manifestPath, 'utf8');
      const manifest = JSON.parse(raw) as SavedSetManifest;
      const rawMode = manifest.settings?.datasetMode;
      const datasetMode =
        rawMode === 'outfit' || rawMode === 'object' ? rawMode : 'character';
      summaries.push({
        slug: entry.name,
        triggerWord: manifest.triggerWord || entry.name,
        datasetMode,
        imageCount: Array.isArray(manifest.gallery) ? manifest.gallery.length : 0,
        savedAt: manifest.savedAt || '',
        faceThumbUrl: manifest.faceRef?.fileName
          ? `/api/sets/${entry.name}/files/references/${manifest.faceRef.fileName}`
          : null,
      });
    } catch {
      // Skip folders without a readable set.json manifest.
    }
  }

  return summaries.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

/**
 * Loads a saved set manifest with client-ready URLs for references and gallery frames.
 */
export async function loadSavedSet(slug: string) {
  if (!SAFE_SLUG_RE.test(slug)) return null;
  const manifestPath = resolveConfinedPath(getSetsDir(), slug, 'set.json');
  if (!manifestPath) return null;

  try {
    const raw = await fs.readFile(manifestPath, 'utf8');
    const manifest = JSON.parse(raw) as SavedSetManifest;
    return {
      slug,
      triggerWord: manifest.triggerWord || '',
      savedAt: manifest.savedAt,
      settings: manifest.settings,
      exportSettings: manifest.exportSettings,
      faceRef: manifest.faceRef
        ? {
            setRef: { slug, fileName: manifest.faceRef.fileName },
            dataUrl: `/api/sets/${slug}/files/references/${manifest.faceRef.fileName}`,
            mimeType: manifest.faceRef.mimeType,
            fileName: manifest.faceRef.originalFileName || manifest.faceRef.fileName,
            width: manifest.faceRef.width,
            height: manifest.faceRef.height,
          }
        : null,
      bodyRef: manifest.bodyRef
        ? {
            setRef: { slug, fileName: manifest.bodyRef.fileName },
            dataUrl: `/api/sets/${slug}/files/references/${manifest.bodyRef.fileName}`,
            mimeType: manifest.bodyRef.mimeType,
            fileName: manifest.bodyRef.originalFileName || manifest.bodyRef.fileName,
            width: manifest.bodyRef.width,
            height: manifest.bodyRef.height,
          }
        : null,
      gallery: (manifest.gallery || []).map((item) => ({
        ...item,
        status: 'done' as const,
        imageDataUrl: `/api/sets/${slug}/files/images/${item.imageFile}`,
      })),
      failedPromptIds: Array.isArray(manifest.failedPromptIds)
        ? manifest.failedPromptIds
        : [],
    };
  } catch {
    return null;
  }
}
