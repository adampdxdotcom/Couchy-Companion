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
  deleteUploadedImage,
  ensureUploadDir,
  isUploadDirWritable,
  readUploadedImage,
  saveUploadedImage,
} from './server/uploads.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Resolve a reference payload preferring server-stored uploadId over inline base64.
async function resolveReferencePayload(
  uploadId?: string | null,
  inlineRef?: ReferencePayload | null
): Promise<ReferencePayload | null> {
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

  // Ensure configured UPLOAD_DIR exists on startup (soft-fail so health reports permission issues).
  await ensureUploadDir().catch(() => undefined);

  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', async (_req, res) => {
    const uploadDirWritable = await isUploadDirWritable();
    res.status(uploadDirWritable ? 200 : 503).json({
      ok: uploadDirWritable,
      hasApiKey: Boolean(process.env.GEMINI_API_KEY),
      uploadDirWritable,
    });
  });

  // Save uploaded Face or Body reference image into UPLOAD_DIR.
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
      const status =
        message.includes('EACCES') || message.includes('EPERM') ? 500 : 400;
      return res.status(status).json({ error: message });
    }
  });

  // Stream a saved reference image from UPLOAD_DIR with strict path confinement.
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

  // Remove a previously uploaded reference image from UPLOAD_DIR.
  app.delete('/api/uploads/:fileName', async (req, res) => {
    const removed = await deleteUploadedImage(req.params.fileName);
    return res.json({ deleted: removed });
  });

  // Generate one image anchored directly to the original uploaded reference(s).
  app.post('/api/generate-image', async (req, res) => {
    try {
      const body = (req.body || {}) as GenerateRequestBody;
      const facePayload = await resolveReferencePayload(
        body.faceRefId,
        body.faceRef
      );
      if (!facePayload) {
        return res
          .status(400)
          .json({ error: 'A Face Reference image is required.' });
      }
      if (!body.promptText?.trim()) {
        return res.status(400).json({ error: 'Prompt text is required.' });
      }

      const bodyPayload = await resolveReferencePayload(
        body.bodyRefId,
        body.bodyRef
      );
      const result = await generateCharacterImage(body, facePayload, bodyPayload);

      if ('error' in result) {
        return res.status(result.status).json({ error: result.error });
      }
      return res.json(result);
    } catch (err) {
      const formatted = formatGeminiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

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
  });
}

startServer();
