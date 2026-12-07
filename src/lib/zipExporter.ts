import JSZip from 'jszip';
import type {
  ExportSettings,
  GalleryItem,
  GenerationSettings,
} from '../types/dataset';
import { formatExportCaption } from './captionBuilder';

function dataUrlToBlob(dataUrl: string): { blob: Blob; ext: string } {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+);base64/);
  const mimeType = mimeMatch?.[1] || 'image/png';
  const ext = mimeType.includes('jpeg') || mimeType.includes('jpg')
    ? 'jpg'
    : mimeType.includes('webp')
      ? 'webp'
      : 'png';

  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { blob: new Blob([bytes], { type: mimeType }), ext };
}

/**
 * Bundles approved gallery items into a sequentially named training-ready .zip
 * (001.png, 001.txt, 002.png, 002.txt, ...) plus an optional manifest.json.
 */
export async function exportDatasetZip(
  items: GalleryItem[],
  exportSettings: ExportSettings,
  generationSettings: GenerationSettings
): Promise<number> {
  const approved = items.filter(
    (item) => item.status === 'done' && item.included && Boolean(item.imageDataUrl)
  );
  if (approved.length === 0) {
    throw new Error('Select at least one completed image before downloading.');
  }

  const zip = new JSZip();
  const manifestEntries: Array<Record<string, unknown>> = [];

  approved.forEach((item, idx) => {
    const seq = String(idx + 1).padStart(3, '0');
    const { blob, ext } = dataUrlToBlob(item.imageDataUrl!);
    const imageFileName = `${seq}.${ext}`;
    zip.file(imageFileName, blob);

    const finalCaption = formatExportCaption(
      item.captionText,
      exportSettings.triggerWord
    );

    if (exportSettings.includeCaptions) {
      zip.file(`${seq}.txt`, finalCaption);
    }

    manifestEntries.push({
      file: imageFileName,
      captionFile: exportSettings.includeCaptions ? `${seq}.txt` : null,
      bucket: item.bucketName,
      promptTitle: item.promptTitle,
      promptText: item.promptText,
      caption: finalCaption,
      modelId: item.modelId,
      imageSize: item.imageSize,
      aspectRatio: item.aspectRatio,
    });
  });

  if (exportSettings.includeManifest) {
    const manifest = {
      generator: 'Couchy Companion',
      exportedAt: new Date().toISOString(),
      imageCount: approved.length,
      triggerWord: exportSettings.triggerWord.trim() || null,
      settings: generationSettings,
      items: manifestEntries,
    };
    zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const triggerSlug = exportSettings.triggerWord
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const zipFileName = triggerSlug
    ? `${triggerSlug}-dataset.zip`
    : 'couchy-companion-dataset.zip';

  const url = URL.createObjectURL(zipBlob);
  const link = document.createElement('a');
  link.href = url;
  link.download = zipFileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return approved.length;
}
