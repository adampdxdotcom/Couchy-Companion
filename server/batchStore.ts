import fs from 'fs/promises';
import path from 'path';
import type { BatchJobState, BatchSlotPlan } from '../src/types/batches.ts';

const SAFE_ID_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const SAFE_FILE_RE = /^[a-zA-Z0-9._-]+\.(png|jpg|webp|jsonl)$/;

const EXT_TO_MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
};

const MIME_TO_EXT: Record<string, 'png' | 'jpg' | 'webp'> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

export interface StoredBatchRefMeta {
  fileName: string;
  originalFileName: string;
  mimeType: string;
  width: number;
  height: number;
}

export interface StoredBatchJob {
  id: string;
  remoteName: string;
  displayName: string;
  triggerWord: string;
  datasetMode: 'character' | 'outfit' | 'object';
  modelId: 'gemini-nano-banana-3';
  imageSize: '1K' | '2K' | '4K';
  aspectRatio: '1:1' | '3:4' | '4:3' | '9:16' | '16:9';
  slotCount: number;
  batchUnitCost: number;
  estimatedCost: number;
  state: BatchJobState;
  totalRequestCount?: number;
  succeededCount?: number;
  failedCount?: number;
  pendingCount?: number;
  errorMessage?: string;
  outputFileName?: string;
  createdAt: string;
  updatedAt: string;
  importedAt?: string;
  savedSetSlug?: string;
  targetSetSlug?: string;
  settings: Record<string, unknown>;
  exportSettings: Record<string, unknown>;
  faceRef: StoredBatchRefMeta | null;
  bodyRef: StoredBatchRefMeta | null;
  slots: BatchSlotPlan[];
}

export function getBatchesDir(): string {
  const configured = process.env.BATCHES_DIR?.trim();
  return path.resolve(configured || path.join(process.cwd(), 'data', 'batches'));
}

export async function ensureBatchesDir(): Promise<string> {
  const dir = getBatchesDir();
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export async function isBatchesDirWritable(): Promise<boolean> {
  try {
    const dir = await ensureBatchesDir();
    await fs.access(dir, fs.constants.W_OK | fs.constants.R_OK);
    return true;
  } catch {
    return false;
  }
}

export function resolveBatchPath(localId: string, ...segments: string[]): string | null {
  if (!SAFE_ID_RE.test(localId)) return null;
  const base = path.resolve(getBatchesDir());
  const target = path.resolve(base, localId, ...segments);
  if (!target.startsWith(base + path.sep)) return null;
  return target;
}

export function extForMime(mimeType: string): 'png' | 'jpg' | 'webp' {
  return MIME_TO_EXT[mimeType.toLowerCase()] || 'png';
}

function getJobsIndexPath(): string {
  return path.join(getBatchesDir(), 'jobs.json');
}

export async function readAllBatchJobs(): Promise<StoredBatchJob[]> {
  await ensureBatchesDir();
  try {
    const raw = await fs.readFile(getJobsIndexPath(), 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredBatchJob[]) : [];
  } catch {
    return [];
  }
}

export async function writeAllBatchJobs(jobs: StoredBatchJob[]): Promise<void> {
  await ensureBatchesDir();
  await fs.writeFile(getJobsIndexPath(), JSON.stringify(jobs, null, 2), 'utf8');
}

export async function upsertBatchJob(job: StoredBatchJob): Promise<void> {
  const jobs = await readAllBatchJobs();
  const idx = jobs.findIndex((j) => j.id === job.id);
  if (idx >= 0) {
    jobs[idx] = job;
  } else {
    jobs.unshift(job);
  }
  await writeAllBatchJobs(jobs);
}

export async function removeBatchJobFiles(localId: string): Promise<void> {
  const dir = resolveBatchPath(localId);
  if (!dir) return;
  await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
}

export async function readBatchRefFile(
  localId: string,
  fileName: string
): Promise<{ buffer: Buffer; base64: string; mimeType: string } | null> {
  if (!SAFE_FILE_RE.test(fileName)) return null;
  const mimeType = EXT_TO_MIME[path.extname(fileName).toLowerCase()];
  if (!mimeType) return null;
  const fullPath = resolveBatchPath(localId, fileName);
  if (!fullPath) return null;

  try {
    const buffer = await fs.readFile(fullPath);
    return { buffer, base64: buffer.toString('base64'), mimeType };
  } catch {
    return null;
  }
}
