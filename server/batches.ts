import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import type { BatchJob } from '@google/genai';
import type {
  BatchJobState,
  BatchJobSummary,
  SubmitBatchRequest,
} from '../src/types/batches.ts';
import {
  buildGenerationPrompt,
  extractImageFromParts,
  getGeminiClient,
  type GenerateRequestBody,
  type ReferencePayload,
} from './gemini.ts';
import {
  extForMime,
  readAllBatchJobs,
  readBatchRefFile,
  removeBatchJobFiles,
  resolveBatchPath,
  upsertBatchJob,
  writeAllBatchJobs,
  type StoredBatchJob,
  type StoredBatchRefMeta,
} from './batchStore.ts';
import {
  findAvailableSetSlug,
  loadSavedSet,
  sanitizeSetSlug,
  saveSetToDisk,
} from './sets.ts';
import { saveUploadedImage } from './uploads.ts';

const ACTIVE_STATES = new Set<BatchJobState>([
  'JOB_STATE_UNSPECIFIED',
  'JOB_STATE_QUEUED',
  'JOB_STATE_PENDING',
  'JOB_STATE_RUNNING',
  'JOB_STATE_CANCELLING',
]);

const SAFE_REMOTE_NAME_RE = /^[a-zA-Z0-9/_-]+$/;

function normalizeBatchState(raw?: string): BatchJobState | undefined {
  if (!raw) return undefined;
  const map: Record<string, BatchJobState> = {
    BATCH_STATE_UNSPECIFIED: 'JOB_STATE_UNSPECIFIED',
    BATCH_STATE_PENDING: 'JOB_STATE_PENDING',
    BATCH_STATE_RUNNING: 'JOB_STATE_RUNNING',
    BATCH_STATE_SUCCEEDED: 'JOB_STATE_SUCCEEDED',
    BATCH_STATE_FAILED: 'JOB_STATE_FAILED',
    BATCH_STATE_CANCELLED: 'JOB_STATE_CANCELLED',
    BATCH_STATE_EXPIRED: 'JOB_STATE_EXPIRED',
  };
  return (map[raw] ?? raw) as BatchJobState;
}

function parseOptionalCount(value: unknown): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? num : undefined;
}

function toSummary(job: StoredBatchJob): BatchJobSummary {
  return {
    id: job.id,
    remoteName: job.remoteName,
    displayName: job.displayName,
    triggerWord: job.triggerWord,
    datasetMode: job.datasetMode,
    modelId: job.modelId,
    imageSize: job.imageSize,
    aspectRatio: job.aspectRatio,
    slotCount: job.slotCount,
    batchUnitCost: job.batchUnitCost,
    estimatedCost: job.estimatedCost,
    state: job.state,
    totalRequestCount: job.totalRequestCount,
    succeededCount: job.succeededCount,
    failedCount: job.failedCount,
    pendingCount: job.pendingCount,
    errorMessage: job.errorMessage,
    faceThumbUrl: job.faceRef?.fileName
      ? `/api/batches/${job.id}/files/${job.faceRef.fileName}`
      : null,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    importedAt: job.importedAt,
    savedSetSlug: job.savedSetSlug,
    targetSetSlug: job.targetSetSlug,
    promptIds: job.slots.map((s) => s.promptId),
  };
}

interface RawRestBatchOperation {
  name?: string;
  error?: { message?: string };
  metadata?: {
    state?: string;
    batchStats?: {
      requestCount?: string | number;
      successfulRequestCount?: string | number;
      failedRequestCount?: string | number;
      pendingRequestCount?: string | number;
    };
    output?: {
      responsesFile?: string;
    };
  };
}

// Query the Gemini Developer REST endpoint directly so metadata.batchStats isn't stripped by the SDK.
async function fetchRemoteBatchStatus(
  job: StoredBatchJob
): Promise<StoredBatchJob> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !SAFE_REMOTE_NAME_RE.test(job.remoteName)) {
    const ai = getGeminiClient();
    const remote = await ai.batches.get({ name: job.remoteName });
    return applyRemoteJobStatus(job, remote);
  }

  const normalizedName = job.remoteName.replace(/^\/+/, '');
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/${normalizedName}`,
    {
      method: 'GET',
      headers: {
        'x-goog-api-key': apiKey,
        'User-Agent': 'aistudio-build',
      },
    }
  );

  if (!res.ok) {
    // Fall back to the SDK client so standard error formatting applies.
    const ai = getGeminiClient();
    const remote = await ai.batches.get({ name: job.remoteName });
    return applyRemoteJobStatus(job, remote);
  }

  const op = (await res.json()) as RawRestBatchOperation;
  const stats = op.metadata?.batchStats;
  const nextState = normalizeBatchState(op.metadata?.state) || job.state;
  const totalRequestCount =
    parseOptionalCount(stats?.requestCount) ?? job.totalRequestCount;
  const succeededCount =
    parseOptionalCount(stats?.successfulRequestCount) ?? job.succeededCount;
  const failedCount =
    parseOptionalCount(stats?.failedRequestCount) ?? job.failedCount;
  const pendingCount =
    parseOptionalCount(stats?.pendingRequestCount) ?? job.pendingCount;

  return {
    ...job,
    state: nextState,
    totalRequestCount,
    succeededCount,
    failedCount,
    pendingCount,
    errorMessage: op.error?.message || job.errorMessage,
    outputFileName: op.metadata?.output?.responsesFile || job.outputFileName,
    updatedAt: new Date().toISOString(),
  };
}

function applyRemoteJobStatus(job: StoredBatchJob, remote: BatchJob): StoredBatchJob {
  const nextState = normalizeBatchState(remote.state) || job.state;
  const succeeded =
    parseOptionalCount(remote.completionStats?.successfulCount) ??
    job.succeededCount;
  const failed =
    parseOptionalCount(remote.completionStats?.failedCount) ?? job.failedCount;

  return {
    ...job,
    state: nextState,
    succeededCount: succeeded,
    failedCount: failed,
    errorMessage: remote.error?.message || job.errorMessage,
    outputFileName: remote.dest?.fileName || job.outputFileName,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Uploads reference image(s) once, generates a JSONL request file, and submits a
 * 50%-off Gemini Batch API job exclusively for Nano Banana 3.
 */
export async function submitNanoBanana3Batch(
  body: SubmitBatchRequest,
  facePayload: ReferencePayload,
  bodyPayload: ReferencePayload | null
): Promise<BatchJobSummary> {
  if (body.settings?.modelId !== 'gemini-nano-banana-3') {
    throw new Error('Batch mode is only supported for Nano Banana 3.');
  }
  if (!Array.isArray(body.slots) || body.slots.length === 0) {
    throw new Error('At least one prompt slot is required to queue a batch.');
  }

  const localId = `nb3-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
  const jobDir = resolveBatchPath(localId);
  if (!jobDir) throw new Error('Failed to initialize batch directory.');
  await fs.mkdir(jobDir, { recursive: true });

  const ai = getGeminiClient();

  // Persist local reference copies so importing later restores full session context.
  const faceExt = extForMime(facePayload.mimeType);
  const faceFileName = `face.${faceExt}`;
  const faceLocalPath = path.join(jobDir, faceFileName);
  await fs.writeFile(faceLocalPath, Buffer.from(facePayload.base64, 'base64'));

  const faceUploaded = await ai.files.upload({
    file: faceLocalPath,
    config: { mimeType: facePayload.mimeType, displayName: `${localId}-face` },
  });
  if (!faceUploaded.uri) {
    throw new Error('Failed to upload primary reference image to Gemini Files API.');
  }

  let bodyFileName: string | null = null;
  let bodyUploadedUri: string | null = null;
  if (bodyPayload && body.bodyRef) {
    const bodyExt = extForMime(bodyPayload.mimeType);
    bodyFileName = `body.${bodyExt}`;
    const bodyLocalPath = path.join(jobDir, bodyFileName);
    await fs.writeFile(bodyLocalPath, Buffer.from(bodyPayload.base64, 'base64'));

    const bodyUploaded = await ai.files.upload({
      file: bodyLocalPath,
      config: { mimeType: bodyPayload.mimeType, displayName: `${localId}-body` },
    });
    if (!bodyUploaded.uri) {
      throw new Error('Failed to upload secondary reference image to Gemini Files API.');
    }
    bodyUploadedUri = bodyUploaded.uri;
  }

  // Build JSONL with one standalone generateContent request per sampled slot.
  const imageSize = body.settings.imageSize || '1K';
  const aspectRatio = body.settings.aspectRatio || '1:1';
  const lines = body.slots.map((slot) => {
    const promptBody: GenerateRequestBody = {
      datasetMode: body.settings.datasetMode,
      modelId: 'gemini-nano-banana-3',
      imageSize,
      aspectRatio,
      promptText: slot.promptText,
      subjectMode: body.settings.subjectMode,
      customSubject: body.settings.customSubject,
      outfitKeepSameModel: body.settings.outfitKeepSameModel,
      styleMode: body.settings.styleMode,
      forceNeutralBackground: body.settings.forceNeutralBackground,
      promptModifier: body.settings.promptModifier,
    };

    const parts: Array<Record<string, unknown>> = [
      {
        fileData: {
          fileUri: faceUploaded.uri,
          mimeType: facePayload.mimeType,
        },
      },
    ];
    if (bodyUploadedUri && bodyPayload) {
      parts.push({
        fileData: {
          fileUri: bodyUploadedUri,
          mimeType: bodyPayload.mimeType,
        },
      });
    }
    parts.push({ text: buildGenerationPrompt(promptBody, Boolean(bodyPayload)) });

    return JSON.stringify({
      key: slot.id,
      request: {
        contents: [{ role: 'user', parts }],
        generationConfig: {
          responseModalities: ['TEXT', 'IMAGE'],
          imageConfig: { aspectRatio, imageSize },
        },
      },
    });
  });

  const jsonlPath = path.join(jobDir, 'input.jsonl');
  await fs.writeFile(jsonlPath, lines.join('\n') + '\n', 'utf8');

  const uploadedJsonl = await ai.files.upload({
    file: jsonlPath,
    config: { mimeType: 'text/plain', displayName: `${localId}-input.jsonl` },
  });
  if (!uploadedJsonl.name) {
    throw new Error('Failed to upload batch JSONL file to Gemini Files API.');
  }

  const triggerWord = (body.exportSettings?.triggerWord || '').trim();
  const targetSetSlug = body.targetSetSlug
    ? sanitizeSetSlug(body.targetSetSlug) || undefined
    : undefined;
  const displayName =
    body.displayName?.trim() ||
    (targetSetSlug
      ? `${triggerWord || targetSetSlug} (+${body.slots.length} imgs)`
      : triggerWord
        ? `${triggerWord} (${body.slots.length} imgs)`
        : `NB3 Batch (${body.slots.length} imgs)`);

  const created = await ai.batches.create({
    model: 'gemini-nano-banana-3',
    src: { fileName: uploadedJsonl.name },
    config: { displayName },
  });
  if (!created.name) {
    throw new Error('Gemini Batch API did not return a job resource name.');
  }

  const faceRefMeta: StoredBatchRefMeta = {
    fileName: faceFileName,
    originalFileName: body.faceRef.fileName || faceFileName,
    mimeType: facePayload.mimeType,
    width: body.faceRef.width || 0,
    height: body.faceRef.height || 0,
  };
  const bodyRefMeta: StoredBatchRefMeta | null =
    bodyFileName && bodyPayload && body.bodyRef
      ? {
          fileName: bodyFileName,
          originalFileName: body.bodyRef.fileName || bodyFileName,
          mimeType: bodyPayload.mimeType,
          width: body.bodyRef.width || 0,
          height: body.bodyRef.height || 0,
        }
      : null;

  const now = new Date().toISOString();
  const unitCost = Number(body.batchUnitCost) || 0.02;
  const stored: StoredBatchJob = {
    id: localId,
    remoteName: created.name,
    displayName,
    triggerWord,
    datasetMode: body.settings.datasetMode || 'character',
    modelId: 'gemini-nano-banana-3',
    imageSize,
    aspectRatio,
    slotCount: body.slots.length,
    batchUnitCost: unitCost,
    estimatedCost: unitCost * body.slots.length,
    state: (created.state as BatchJobState) || 'JOB_STATE_PENDING',
    outputFileName: created.dest?.fileName,
    createdAt: now,
    updatedAt: now,
    targetSetSlug,
    settings: body.settings as unknown as Record<string, unknown>,
    exportSettings: body.exportSettings as unknown as Record<string, unknown>,
    faceRef: faceRefMeta,
    bodyRef: bodyRefMeta,
    slots: body.slots,
  };

  await upsertBatchJob(stored);
  return toSummary(stored);
}

/**
 * Lists all saved batches, optionally polling Google's API for any non-terminal jobs.
 */
export async function listBatches(refreshActive = false): Promise<BatchJobSummary[]> {
  const jobs = await readAllBatchJobs();
  if (!refreshActive || jobs.length === 0) {
    return jobs.map(toSummary);
  }

  let changed = false;
  const updated = await Promise.all(
    jobs.map(async (job) => {
      if (!ACTIVE_STATES.has(job.state)) return job;
      try {
        changed = true;
        return await fetchRemoteBatchStatus(job);
      } catch {
        return job;
      }
    })
  );

  if (changed) {
    await writeAllBatchJobs(updated);
  }
  return updated.map(toSummary);
}

export async function refreshSingleBatch(localId: string): Promise<BatchJobSummary | null> {
  const jobs = await readAllBatchJobs();
  const job = jobs.find((j) => j.id === localId);
  if (!job) return null;

  const next = await fetchRemoteBatchStatus(job);
  await upsertBatchJob(next);
  return toSummary(next);
}

export async function cancelSingleBatch(localId: string): Promise<BatchJobSummary | null> {
  const jobs = await readAllBatchJobs();
  const job = jobs.find((j) => j.id === localId);
  if (!job) return null;

  const ai = getGeminiClient();
  await ai.batches.cancel({ name: job.remoteName });
  const next: StoredBatchJob = {
    ...job,
    state: 'JOB_STATE_CANCELLED',
    updatedAt: new Date().toISOString(),
  };
  await upsertBatchJob(next);
  return toSummary(next);
}

export async function deleteSingleBatch(localId: string): Promise<boolean> {
  const jobs = await readAllBatchJobs();
  const filtered = jobs.filter((j) => j.id !== localId);
  if (filtered.length === jobs.length) return false;
  await writeAllBatchJobs(filtered);
  await removeBatchJobFiles(localId);
  return true;
}

interface RawBatchLine {
  key?: string;
  response?: {
    candidates?: Array<{
      finishReason?: string;
      content?: {
        parts?: Array<{
          thought?: boolean;
          inlineData?: { data?: string; mimeType?: string };
          text?: string;
        }>;
      };
    }>;
  };
  error?: { message?: string };
}

/**
 * Downloads finished batch output JSONL, skips interim thought parts, and either
 * hydrates gallery items or writes them straight into data/sets/<slug>/.
 */
export async function importBatchResults(
  localId: string,
  options: { saveAsSet?: boolean; setName?: string } = {}
) {
  const jobs = await readAllBatchJobs();
  const job = jobs.find((j) => j.id === localId);
  if (!job) throw new Error('Batch job not found.');

  const ai = getGeminiClient();
  const remote = await ai.batches.get({ name: job.remoteName });
  const refreshed = applyRemoteJobStatus(job, remote);

  if (refreshed.state !== 'JOB_STATE_SUCCEEDED') {
    await upsertBatchJob(refreshed);
    throw new Error(`Batch is not ready yet (status: ${refreshed.state}).`);
  }

  // Parse responses by slot key (supports both output JSONL file and inlinedResponses).
  const byKey = new Map<string, RawBatchLine>();
  const orderedLines: RawBatchLine[] = [];

  if (remote.dest?.fileName) {
    const outPath = resolveBatchPath(localId, 'output.jsonl');
    if (!outPath) throw new Error('Invalid batch output path.');
    try {
      await fs.access(outPath);
    } catch {
      await ai.files.download({ file: remote.dest.fileName, downloadPath: outPath });
    }
    const raw = await fs.readFile(outPath, 'utf8');
    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const parsed = JSON.parse(trimmed) as RawBatchLine;
      orderedLines.push(parsed);
      if (parsed.key) byKey.set(parsed.key, parsed);
    }
  } else if (Array.isArray(remote.dest?.inlinedResponses)) {
    for (const item of remote.dest.inlinedResponses) {
      orderedLines.push({
        response: item.response as RawBatchLine['response'],
        error: item.error ? { message: item.error.message } : undefined,
      });
    }
  } else {
    throw new Error('Completed batch did not include an output file or responses.');
  }

  let succeededCount = 0;
  let failedCount = 0;
  const nowMs = Date.now();

  const gallery = refreshed.slots.map((slot, index) => {
    const match = byKey.get(slot.id) ?? orderedLines[index];
    if (!match || match.error) {
      failedCount += 1;
      return {
        id: slot.id,
        slotNumber: slot.slotNumber,
        bucketId: slot.bucketId,
        bucketName: slot.bucketName,
        promptId: slot.promptId,
        promptTitle: slot.promptTitle,
        promptText: slot.promptText,
        captionText: slot.captionText,
        status: 'error' as const,
        errorMessage: match?.error?.message || 'Slot failed in batch job.',
        included: false,
        modelId: refreshed.modelId,
        imageSize: refreshed.imageSize,
        aspectRatio: refreshed.aspectRatio,
        estimatedCost: refreshed.batchUnitCost,
        createdAt: nowMs,
      };
    }

    const candidate = match.response?.candidates?.[0];
    const parts = candidate?.content?.parts ?? [];
    const { imageDataUrl, textFeedback } = extractImageFromParts(parts);

    if (!imageDataUrl) {
      failedCount += 1;
      const reason =
        candidate?.finishReason && candidate.finishReason !== 'STOP'
          ? `Blocked (${candidate.finishReason}).`
          : textFeedback.trim() || 'No image returned for this slot.';
      return {
        id: slot.id,
        slotNumber: slot.slotNumber,
        bucketId: slot.bucketId,
        bucketName: slot.bucketName,
        promptId: slot.promptId,
        promptTitle: slot.promptTitle,
        promptText: slot.promptText,
        captionText: slot.captionText,
        status: 'error' as const,
        errorMessage: reason,
        included: false,
        modelId: refreshed.modelId,
        imageSize: refreshed.imageSize,
        aspectRatio: refreshed.aspectRatio,
        estimatedCost: refreshed.batchUnitCost,
        createdAt: nowMs,
      };
    }

    succeededCount += 1;
    return {
      id: slot.id,
      slotNumber: slot.slotNumber,
      bucketId: slot.bucketId,
      bucketName: slot.bucketName,
      promptId: slot.promptId,
      promptTitle: slot.promptTitle,
      promptText: slot.promptText,
      captionText: slot.captionText,
      status: 'done' as const,
      imageDataUrl,
      included: true,
      modelId: refreshed.modelId,
      imageSize: refreshed.imageSize,
      aspectRatio: refreshed.aspectRatio,
      estimatedCost: refreshed.batchUnitCost,
      createdAt: nowMs,
    };
  });

  // Re-register references in UPLOAD_DIR so live Regenerate & Save Local work immediately.
  let restoredFace = null;
  if (refreshed.faceRef) {
    const file = await readBatchRefFile(localId, refreshed.faceRef.fileName);
    if (file) {
      const uploaded = await saveUploadedImage(file.base64, file.mimeType);
      restoredFace = {
        uploadId: uploaded.fileName,
        dataUrl: `/api/uploads/${uploaded.fileName}`,
        mimeType: uploaded.mimeType,
        fileName: refreshed.faceRef.originalFileName,
        width: refreshed.faceRef.width,
        height: refreshed.faceRef.height,
      };
    }
  }

  let restoredBody = null;
  if (refreshed.bodyRef) {
    const file = await readBatchRefFile(localId, refreshed.bodyRef.fileName);
    if (file) {
      const uploaded = await saveUploadedImage(file.base64, file.mimeType);
      restoredBody = {
        uploadId: uploaded.fileName,
        dataUrl: `/api/uploads/${uploaded.fileName}`,
        mimeType: uploaded.mimeType,
        fileName: refreshed.bodyRef.originalFileName,
        width: refreshed.bodyRef.width,
        height: refreshed.bodyRef.height,
      };
    }
  }

  const completedGallery = gallery.filter((g) => g.status === 'done');
  const failedSlots = gallery.filter((g) => g.status === 'error');
  const failedPromptIds = Array.from(
    new Set(failedSlots.map((g) => g.promptId))
  );

  // If this batch targeted an established set on disk, merge results additively into it.
  const existingTargetSet = refreshed.targetSetSlug
    ? await loadSavedSet(refreshed.targetSetSlug)
    : null;

  if (existingTargetSet) {
    const existingIds = new Set(existingTargetSet.gallery.map((g) => g.id));
    const newCompleted = completedGallery.filter((g) => !existingIds.has(g.id));
    const mergedCompleted = [...existingTargetSet.gallery, ...newCompleted].map(
      (item, idx) => ({ ...item, slotNumber: idx + 1 })
    );
    const mergedFailedIds = Array.from(
      new Set([
        ...(existingTargetSet.failedPromptIds ?? []),
        ...failedPromptIds,
      ])
    );

    const saved = await saveSetToDisk({
      setName: existingTargetSet.slug,
      triggerWord: existingTargetSet.triggerWord || refreshed.triggerWord || '',
      allowOverwrite: true,
      settings: existingTargetSet.settings || refreshed.settings,
      exportSettings: existingTargetSet.exportSettings || refreshed.exportSettings,
      faceRef: existingTargetSet.faceRef || restoredFace,
      bodyRef: existingTargetSet.bodyRef || restoredBody,
      gallery: mergedCompleted,
      failedPromptIds: mergedFailedIds,
    });

    const savedSetInfo = {
      slug: saved.slug,
      savedCount: saved.savedCount,
      relativePath: saved.relativePath,
    };

    const hydratedCompleted = mergedCompleted.map((item) =>
      saved.imageUrls[item.id]
        ? { ...item, status: 'done' as const, imageDataUrl: saved.imageUrls[item.id] }
        : { ...item, status: 'done' as const }
    );
    const hydratedFailed = failedSlots.map((slot, idx) => ({
      ...slot,
      slotNumber: hydratedCompleted.length + idx + 1,
    }));

    const mergedFaceRef =
      saved.faceRef && (existingTargetSet.faceRef || restoredFace)
        ? {
            ...(existingTargetSet.faceRef || restoredFace)!,
            setRef: saved.faceRef.setRef,
            dataUrl: saved.faceRef.dataUrl,
          }
        : existingTargetSet.faceRef || restoredFace;
    const mergedBodyRef =
      saved.bodyRef && (existingTargetSet.bodyRef || restoredBody)
        ? {
            ...(existingTargetSet.bodyRef || restoredBody)!,
            setRef: saved.bodyRef.setRef,
            dataUrl: saved.bodyRef.dataUrl,
          }
        : existingTargetSet.bodyRef || restoredBody;

    await upsertBatchJob({
      ...refreshed,
      succeededCount,
      failedCount,
      importedAt: new Date().toISOString(),
      savedSetSlug: saved.slug,
    });

    return {
      loaded: {
        slug: saved.slug,
        triggerWord: existingTargetSet.triggerWord || refreshed.triggerWord,
        savedAt: saved.savedAt,
        settings: existingTargetSet.settings || refreshed.settings,
        exportSettings:
          existingTargetSet.exportSettings || refreshed.exportSettings,
        faceRef: mergedFaceRef,
        bodyRef: mergedBodyRef,
        gallery: [...hydratedCompleted, ...hydratedFailed],
        failedPromptIds: mergedFailedIds,
      },
      savedSet: savedSetInfo,
      succeededCount,
      failedCount,
    };
  }

  const pad = (n: number) => String(n).padStart(2, '0');
  const nowDate = new Date();
  const draftStamp = `${nowDate.getFullYear()}${pad(nowDate.getMonth() + 1)}${pad(nowDate.getDate())}-${pad(nowDate.getHours())}${pad(nowDate.getMinutes())}${pad(nowDate.getSeconds())}`;
  const rawSetName =
    options.setName?.trim() ||
    refreshed.triggerWord ||
    refreshed.savedSetSlug ||
    `untitled-${draftStamp}`;
  const candidateSlug = sanitizeSetSlug(rawSetName) || `untitled-${draftStamp}`;
  const targetSetName =
    refreshed.savedSetSlug && candidateSlug === refreshed.savedSetSlug
      ? candidateSlug
      : await findAvailableSetSlug(candidateSlug);

  let savedSetInfo:
    | { slug: string; savedCount: number; relativePath: string }
    | undefined;
  let diskImageUrls: Record<string, string> = {};
  type RestoredBatchRef = {
    uploadId: string;
    setRef?: { slug: string; fileName: string };
    dataUrl: string;
    mimeType: string;
    fileName: string;
    width: number;
    height: number;
  };
  let diskFaceRef: RestoredBatchRef | null = restoredFace;
  let diskBodyRef: RestoredBatchRef | null = restoredBody;

  // Auto-save completed batch frames to data/sets/<slug>/ so browser memory stays light.
  if (completedGallery.length > 0) {
    const saved = await saveSetToDisk({
      setName: targetSetName,
      triggerWord: refreshed.triggerWord || '',
      allowOverwrite: targetSetName === refreshed.savedSetSlug,
      settings: refreshed.settings,
      exportSettings: {
        ...refreshed.exportSettings,
        triggerWord: refreshed.triggerWord || '',
      },
      faceRef: restoredFace,
      bodyRef: restoredBody,
      gallery: completedGallery,
      failedPromptIds,
    });
    savedSetInfo = {
      slug: saved.slug,
      savedCount: saved.savedCount,
      relativePath: saved.relativePath,
    };
    diskImageUrls = saved.imageUrls;
    if (saved.faceRef && restoredFace) {
      diskFaceRef = {
        ...restoredFace,
        setRef: saved.faceRef.setRef,
        dataUrl: saved.faceRef.dataUrl,
      };
    }
    if (saved.bodyRef && restoredBody) {
      diskBodyRef = {
        ...restoredBody,
        setRef: saved.bodyRef.setRef,
        dataUrl: saved.bodyRef.dataUrl,
      };
    }
  }

  const hydratedGallery = gallery.map((item) =>
    item.status === 'done' && diskImageUrls[item.id]
      ? { ...item, imageDataUrl: diskImageUrls[item.id] }
      : item
  );

  await upsertBatchJob({
    ...refreshed,
    succeededCount,
    failedCount,
    importedAt: new Date().toISOString(),
    savedSetSlug: savedSetInfo?.slug || refreshed.savedSetSlug,
  });

  return {
    loaded: {
      slug: savedSetInfo?.slug || refreshed.id,
      triggerWord: refreshed.triggerWord,
      savedAt: refreshed.updatedAt,
      settings: refreshed.settings,
      exportSettings: refreshed.exportSettings,
      faceRef: diskFaceRef,
      bodyRef: diskBodyRef,
      gallery: hydratedGallery,
      failedPromptIds,
    },
    savedSet: savedSetInfo,
    succeededCount,
    failedCount,
  };
}
