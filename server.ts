import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  formatGeminiError,
  generateCharacterImage,
  type GenerateRequestBody,
  type ReferencePayload,
} from './server/gemini.ts';
import {
  exportApprovedToFizgig,
  type FizgigExportInput,
} from './server/fizgigExport.ts';
import { mergeSavedSets } from './server/mergeSets.ts';
import {
  SetExistsError,
  ensureSetsDir,
  isSetsDirWritable,
  listSavedSets,
  loadSavedSet,
  readSetImageFile,
  saveSetToDisk,
  type SaveSetInput,
} from './server/sets.ts';
import {
  deleteUploadedImage,
  ensureUploadDir,
  isUploadDirWritable,
  readUploadedImage,
  saveUploadedImage,
} from './server/uploads.ts';
import {
  ensureBatchesDir,
  isBatchesDirWritable,
  readBatchRefFile,
} from './server/batchStore.ts';
import {
  cancelSingleBatch,
  deleteSingleBatch,
  importBatchResults,
  listBatches,
  refreshSingleBatch,
  submitNanoBanana3Batch,
} from './server/batches.ts';
import type { SubmitBatchRequest } from './src/types/batches.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Resolve a reference image from disk (uploadId or saved set reference) with base64 fallback.
async function resolveReferencePayload(
  uploadId?: string | null,
  setRef?: { slug: string; fileName: string } | null,
  inlineRef?: ReferencePayload | null
): Promise<ReferencePayload | null> {
  if (setRef?.slug && setRef?.fileName) {
    const storedSetRef = await readSetImageFile(
      setRef.slug,
      'references',
      setRef.fileName
    );
    if (storedSetRef) {
      return { base64: storedSetRef.base64, mimeType: storedSetRef.mimeType };
    }
  }
  if (uploadId) {
    const stored = await readUploadedImage(uploadId);
    if (stored) {
      return { base64: stored.base64, mimeType: stored.mimeType };
    }
  }
  if (inlineRef?.base64 && inlineRef?.mimeType) {
    return inlineRef;
  }
  return null;
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  await ensureUploadDir().catch(() => undefined);
  await ensureSetsDir().catch(() => undefined);
  await ensureBatchesDir().catch(() => undefined);

  // Larger limit supports saving full multi-image 2K/4K datasets to disk in one request.
  app.use(express.json({ limit: '500mb' }));

  app.get('/api/health', async (_req, res) => {
    const [uploadDirWritable, setsDirWritable, batchesDirWritable] =
      await Promise.all([
        isUploadDirWritable(),
        isSetsDirWritable(),
        isBatchesDirWritable(),
      ]);
    const ok = uploadDirWritable && setsDirWritable && batchesDirWritable;
    res.status(ok ? 200 : 503).json({
      ok,
      hasApiKey: Boolean(process.env.GEMINI_API_KEY),
      uploadDirWritable,
      setsDirWritable,
      batchesDirWritable,
    });
  });

  // Upload & stream temporary Face/Body reference images (UPLOAD_DIR)
  app.post('/api/uploads', async (req, res) => {
    try {
      const { base64, mimeType } = (req.body || {}) as {
        base64?: string;
        mimeType?: string;
      };
      if (!base64 || !mimeType) {
        return res
          .status(400)
          .json({ error: 'Image data and MIME type are required.' });
      }
      const saved = await saveUploadedImage(base64, mimeType);
      return res.status(201).json({
        uploadId: saved.fileName,
        url: `/api/uploads/${saved.fileName}`,
        mimeType: saved.mimeType,
        sizeBytes: saved.sizeBytes,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to store uploaded image.';
      console.error('[uploads] POST /api/uploads failed:', message);
      const status =
        message.includes('EACCES') || message.includes('EPERM') ? 500 : 400;
      return res.status(status).json({ error: message });
    }
  });

  app.get('/api/uploads/:fileName', async (req, res) => {
    const file = await readUploadedImage(req.params.fileName);
    if (!file) {
      return res.status(404).json({ error: 'Uploaded image not found.' });
    }
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=86400');
    return res.send(file.buffer);
  });

  app.delete('/api/uploads/:fileName', async (req, res) => {
    const removed = await deleteUploadedImage(req.params.fileName);
    return res.json({ deleted: removed });
  });

  // Saved character sets on disk (SETS_DIR/<trigger-word>/)
  app.get('/api/sets', async (_req, res) => {
    try {
      const sets = await listSavedSets();
      return res.json({ sets });
    } catch (err) {
      console.error('[sets] GET /api/sets failed:', err);
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to list saved sets.',
      });
    }
  });

  app.post('/api/sets', async (req, res) => {
    try {
      const payload = (req.body || {}) as SaveSetInput;
      const saved = await saveSetToDisk(payload);
      console.log(
        `[sets] Saved "${saved.slug}" (${saved.savedCount} images) to ${saved.absolutePath}`
      );
      return res.status(201).json(saved);
    } catch (err) {
      if (err instanceof SetExistsError) {
        return res.status(409).json({
          error: err.message,
          code: err.code,
          slug: err.slug,
          suggestedSlug: err.suggestedSlug,
        });
      }
      const message =
        err instanceof Error ? err.message : 'Failed to save set to disk.';
      console.error('[sets] POST /api/sets failed:', err);
      const isPerm = message.includes('EACCES') || message.includes('EPERM');
      const status = isPerm ? 500 : 400;
      const friendly = isPerm
        ? `${message} — Ensure the sets directory is writable by UID 1000.`
        : message;
      return res.status(status).json({ error: friendly });
    }
  });

  app.get('/api/sets/:slug', async (req, res) => {
    const loaded = await loadSavedSet(req.params.slug);
    if (!loaded) {
      return res.status(404).json({ error: 'Saved set not found.' });
    }
    return res.json(loaded);
  });

  // Merge images + captions from sourceSlug into an existing target set folder
  app.post('/api/sets/:slug/merge', async (req, res) => {
    try {
      const targetSlug = req.params.slug;
      const sourceSlug =
        typeof req.body?.sourceSlug === 'string' ? req.body.sourceSlug.trim() : '';
      const result = await mergeSavedSets(targetSlug, sourceSlug);
      console.log(
        `[sets] Merged "${sourceSlug}" -> "${targetSlug}" (+${result.addedCount}, skipped ${result.skippedCount}, total ${result.totalCount})`
      );
      return res.json(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to merge saved sets.';
      console.error('[sets] POST /api/sets/:slug/merge failed:', err);
      const isNotFound = message.includes('was not found');
      const isPerm = message.includes('EACCES') || message.includes('EPERM');
      const status = isNotFound ? 404 : isPerm ? 500 : 400;
      return res.status(status).json({ error: message });
    }
  });

  app.get('/api/sets/:slug/files/:bucket/:fileName', async (req, res) => {
    const bucket = req.params.bucket;
    if (bucket !== 'references' && bucket !== 'images') {
      return res.status(404).json({ error: 'File not found.' });
    }
    const file = await readSetImageFile(
      req.params.slug,
      bucket,
      req.params.fileName
    );
    if (!file) {
      return res.status(404).json({ error: 'File not found.' });
    }
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-cache');
    return res.send(file.buffer);
  });

  // Additive export of approved images + captions into Fizgig training_data/<trigger>/
  app.post('/api/export/fizgig', async (req, res) => {
    try {
      const payload = (req.body || {}) as FizgigExportInput;
      const result = await exportApprovedToFizgig(payload);
      console.log(
        `[fizgig] Exported ${result.exportedCount} images (${result.startIndex}-${result.endIndex}) to "${result.slug}"`
      );
      return res.status(201).json(result);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to export images to Fizgig training directory.';
      console.error('[fizgig] POST /api/export/fizgig failed:', err);
      const isPerm = message.includes('EACCES') || message.includes('EPERM');
      const status = isPerm ? 500 : 400;
      const friendly = isPerm
        ? `${message} — Ensure the Fizgig training directory is writable by UID 1000.`
        : message;
      return res.status(status).json({ error: friendly });
    }
  });

  // Generate one image anchored directly to the original reference(s)
  app.post('/api/generate-image', async (req, res) => {
    try {
      const body = (req.body || {}) as GenerateRequestBody;
      const facePayload = await resolveReferencePayload(
        body.faceRefId,
        body.faceSetRef,
        body.faceRef
      );
      if (!facePayload) {
        return res
          .status(400)
          .json({ error: 'A primary reference image is required.' });
      }
      if (!body.promptText?.trim()) {
        return res.status(400).json({ error: 'Prompt text is required.' });
      }

      const bodyPayload = await resolveReferencePayload(
        body.bodyRefId,
        body.bodySetRef,
        body.bodyRef
      );
      const result = await generateCharacterImage(body, facePayload, bodyPayload);

      if ('error' in result) {
        return res.status(result.status).json({ error: result.error });
      }
      return res.json(result);
    } catch (err) {
      const formatted = formatGeminiError(err);
      console.error('[generate] POST /api/generate-image failed:', formatted.message);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Nano Banana 3 asynchronous Batch API jobs (50% off standard rates)
  app.get('/api/batches', async (req, res) => {
    try {
      const refresh = req.query.refresh === '1' || req.query.refresh === 'true';
      const batches = await listBatches(refresh);
      return res.json({ batches });
    } catch (err) {
      const formatted = formatGeminiError(err);
      console.error('[batches] GET /api/batches failed:', formatted.message);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/batches', async (req, res) => {
    try {
      const body = (req.body || {}) as SubmitBatchRequest;
      const facePayload = await resolveReferencePayload(
        body.faceRef?.uploadId,
        body.faceRef?.setRef,
        body.faceRef?.base64
          ? { base64: body.faceRef.base64, mimeType: body.faceRef.mimeType }
          : null
      );
      if (!facePayload) {
        return res
          .status(400)
          .json({ error: 'A primary reference image is required.' });
      }
      const bodyPayload = body.bodyRef
        ? await resolveReferencePayload(
            body.bodyRef.uploadId,
            body.bodyRef.setRef,
            body.bodyRef.base64
              ? { base64: body.bodyRef.base64, mimeType: body.bodyRef.mimeType }
              : null
          )
        : null;

      const batch = await submitNanoBanana3Batch(body, facePayload, bodyPayload);
      console.log(
        `[batches] Submitted "${batch.id}" (${batch.slotCount} slots, ${batch.imageSize}) -> ${batch.remoteName}`
      );
      return res.status(201).json({ batch });
    } catch (err) {
      const formatted = formatGeminiError(err);
      console.error('[batches] POST /api/batches failed:', formatted.message);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/batches/:id/refresh', async (req, res) => {
    try {
      const batch = await refreshSingleBatch(req.params.id);
      if (!batch) return res.status(404).json({ error: 'Batch job not found.' });
      return res.json({ batch });
    } catch (err) {
      const formatted = formatGeminiError(err);
      console.error('[batches] refresh failed:', formatted.message);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/batches/:id/cancel', async (req, res) => {
    try {
      const batch = await cancelSingleBatch(req.params.id);
      if (!batch) return res.status(404).json({ error: 'Batch job not found.' });
      return res.json({ batch });
    } catch (err) {
      const formatted = formatGeminiError(err);
      console.error('[batches] cancel failed:', formatted.message);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/batches/:id/import', async (req, res) => {
    try {
      const { saveAsSet, setName } = (req.body || {}) as {
        saveAsSet?: boolean;
        setName?: string;
      };
      const result = await importBatchResults(req.params.id, {
        saveAsSet: Boolean(saveAsSet),
        setName,
      });
      console.log(
        `[batches] Imported "${req.params.id}" (${result.succeededCount} ok, ${result.failedCount} failed)`
      );
      return res.json(result);
    } catch (err) {
      const formatted = formatGeminiError(err);
      console.error('[batches] import failed:', formatted.message);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.delete('/api/batches/:id', async (req, res) => {
    const removed = await deleteSingleBatch(req.params.id);
    if (!removed) return res.status(404).json({ error: 'Batch job not found.' });
    return res.json({ deleted: true });
  });

  app.get('/api/batches/:id/files/:fileName', async (req, res) => {
    const file = await readBatchRefFile(req.params.id, req.params.fileName);
    if (!file) return res.status(404).json({ error: 'Batch file not found.' });
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return res.send(file.buffer);
  });

  // Return clean JSON and log parser errors (e.g. 413 Payload Too Large) even in production.
  app.use(
    (
      err: { status?: number; type?: string; message?: string },
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (!err) return next();
      const status = err.status || 500;
      console.error(
        `[server] ${req.method} ${req.originalUrl} failed (${status}):`,
        err.type || err.message || err
      );
      if (err.type === 'entity.too.large' || status === 413) {
        return res.status(413).json({
          error:
            'Dataset payload exceeded server size limit. Try saving smaller batches or lowering image resolution.',
        });
      }
      return res.status(status).json({
        error: err.message || 'Server request error.',
      });
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir =
      path.basename(__dirname) === 'dist'
        ? __dirname
        : path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Couchy Companion server running on http://localhost:${port}`);
    console.log(
      `[paths] uploads=${process.env.UPLOAD_DIR || './uploads'} sets=${process.env.SETS_DIR || './data/sets'} batches=${process.env.BATCHES_DIR || './data/batches'} fizgig=${process.env.FIZGIG_EXPORT_DIR || process.env.FIZGIG_TRAIN_DIR || './data/fizgig_training'}`
    );
  });
}

startServer();
