import type { ReferenceImage } from '../types/dataset';

const MAX_REFERENCE_EDGE = 1536;
const ACCEPTED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

/**
 * Reads an uploaded reference image file and gently scales down huge uploads
 * (> 1536px) so API payloads stay fast while preserving crisp facial detail.
 */
export async function readReferenceFile(file: File): Promise<ReferenceImage> {
  if (!ACCEPTED_MIME_TYPES.has(file.type)) {
    throw new Error('Please upload a PNG, JPG, or WebP image.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode the selected image.'));
    el.src = rawDataUrl;
  });

  let targetWidth = img.naturalWidth;
  let targetHeight = img.naturalHeight;
  let finalDataUrl = rawDataUrl;
  let finalMime = file.type;

  const maxEdge = Math.max(targetWidth, targetHeight);
  if (maxEdge > MAX_REFERENCE_EDGE) {
    const scale = MAX_REFERENCE_EDGE / maxEdge;
    targetWidth = Math.round(targetWidth * scale);
    targetHeight = Math.round(targetHeight * scale);

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
      finalMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      finalDataUrl = canvas.toDataURL(finalMime, 0.92);
    }
  }

  const base64 = finalDataUrl.split(',')[1] || '';

  return {
    dataUrl: finalDataUrl,
    base64,
    mimeType: finalMime,
    fileName: file.name,
    width: targetWidth,
    height: targetHeight,
  };
}

/**
 * Downscales (if needed) and persists the reference image to server UPLOAD_DIR.
 */
export async function uploadReferenceImage(file: File): Promise<ReferenceImage> {
  const local = await readReferenceFile(file);

  const response = await fetch('/api/uploads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      base64: local.base64,
      mimeType: local.mimeType,
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    uploadId?: string;
    url?: string;
    mimeType?: string;
    error?: string;
  };

  if (!response.ok || !payload.uploadId || !payload.url) {
    throw new Error(
      payload.error || 'Failed to save uploaded image to server storage.'
    );
  }

  return {
    uploadId: payload.uploadId,
    dataUrl: payload.url,
    mimeType: payload.mimeType || local.mimeType,
    fileName: local.fileName,
    width: local.width,
    height: local.height,
  };
}

/**
 * Deletes a previously stored reference image from server UPLOAD_DIR.
 */
export async function deleteUploadedReference(
  uploadId: string | undefined
): Promise<void> {
  if (!uploadId) return;
  try {
    await fetch(`/api/uploads/${encodeURIComponent(uploadId)}`, {
      method: 'DELETE',
    });
  } catch {
    // Ignore cleanup failures if server is unreachable.
  }
}
