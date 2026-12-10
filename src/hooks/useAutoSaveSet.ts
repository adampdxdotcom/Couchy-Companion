import { useCallback, useEffect, useRef, useState } from 'react';
import {
  SetExistsClientError,
  saveLocalSet,
  type SaveLocalSetResult,
} from '../lib/setsClient';
import type {
  ExportSettings,
  GalleryItem,
  GenerationSettings,
  ReferenceImage,
} from '../types/dataset';

export function sanitizeClientSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 64);
}

export function makeUntitledSlug(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  return `untitled-${stamp}`;
}

function normalizeUrlForSig(url: string): string {
  if (url.startsWith('data:')) {
    // Include length + tail slice so regenerated base64 frames always register as changed.
    return `data:${url.length}:${url.slice(-24)}`;
  }
  return url.split('?')[0];
}

function buildSyncSignature(
  gallery: GalleryItem[],
  settings: GenerationSettings,
  exportSettings: ExportSettings,
  failedPromptIds: string[]
): string {
  const doneItems = gallery
    .filter((item) => item.status === 'done' && Boolean(item.imageDataUrl))
    .map((item) => ({
      id: item.id,
      src: normalizeUrlForSig(item.imageDataUrl!),
      caption: item.captionText,
      included: item.included,
      prompt: item.promptText,
    }));

  if (doneItems.length === 0) return '';

  return JSON.stringify({
    items: doneItems,
    settings,
    triggerWord: exportSettings.triggerWord.trim(),
    includeCaptions: exportSettings.includeCaptions,
    includeManifest: exportSettings.includeManifest,
    failedPromptIds,
  });
}

interface UseAutoSaveSetParams {
  hydrated: boolean;
  activeSetSlug: string | null;
  setActiveSetSlug: (slug: string | null) => void;
  faceRef: ReferenceImage | null;
  setFaceRef: React.Dispatch<React.SetStateAction<ReferenceImage | null>>;
  bodyRef: ReferenceImage | null;
  setBodyRef: React.Dispatch<React.SetStateAction<ReferenceImage | null>>;
  settings: GenerationSettings;
  exportSettings: ExportSettings;
  gallery: GalleryItem[];
  setGallery: React.Dispatch<React.SetStateAction<GalleryItem[]>>;
  failedPromptIds: string[];
}

/**
 * Automatically persists completed gallery frames, captions, and references to
 * data/sets/<slug>/ using a single-flight debounced saver, swapping base64 frames
 * to lightweight disk URLs as soon as they are saved.
 */
export function useAutoSaveSet({
  hydrated,
  activeSetSlug,
  setActiveSetSlug,
  faceRef,
  setFaceRef,
  bodyRef,
  setBodyRef,
  settings,
  exportSettings,
  gallery,
  setGallery,
  failedPromptIds,
}: UseAutoSaveSetParams) {
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [autoSaveError, setAutoSaveError] = useState<string | null>(null);

  const inFlightRef = useRef(false);
  const lastSavedSigRef = useRef<string>('');
  const suppressNextRef = useRef(false);
  const activeSlugRef = useRef<string | null>(activeSetSlug);
  activeSlugRef.current = activeSetSlug;

  const latestRef = useRef({
    faceRef,
    bodyRef,
    settings,
    exportSettings,
    gallery,
    failedPromptIds,
  });
  latestRef.current = {
    faceRef,
    bodyRef,
    settings,
    exportSettings,
    gallery,
    failedPromptIds,
  };

  const applySavedAssets = useCallback(
    (saved: SaveLocalSetResult) => {
      setActiveSetSlug(saved.slug);
      activeSlugRef.current = saved.slug;

      setGallery((prev) =>
        prev.map((item) => {
          const nextUrl = saved.imageUrls[item.id];
          if (!nextUrl || item.status !== 'done') return item;
          const current = item.imageDataUrl ?? '';
          // Swap base64 or stale-slug URLs to the persisted disk URL.
          if (
            current.startsWith('data:') ||
            !current.startsWith(`/api/sets/${saved.slug}/`)
          ) {
            return { ...item, imageDataUrl: nextUrl };
          }
          return item;
        })
      );

      if (saved.faceRef) {
        setFaceRef((prev) =>
          prev
            ? {
                ...prev,
                setRef: saved.faceRef!.setRef,
                dataUrl: saved.faceRef!.dataUrl,
                base64: undefined,
              }
            : prev
        );
      }
      if (saved.bodyRef) {
        setBodyRef((prev) =>
          prev
            ? {
                ...prev,
                setRef: saved.bodyRef!.setRef,
                dataUrl: saved.bodyRef!.dataUrl,
                base64: undefined,
              }
            : prev
        );
      }
    },
    [setActiveSetSlug, setGallery, setFaceRef, setBodyRef]
  );

  // Mark the next hydrated/loaded gallery state as already synced on disk.
  const markExternalLoadSynced = useCallback(
    (
      loadedSlug: string | null,
      loadedGallery: GalleryItem[],
      loadedSettings: GenerationSettings,
      loadedExport: ExportSettings,
      loadedFailedPromptIds: string[] = []
    ) => {
      activeSlugRef.current = loadedSlug;
      lastSavedSigRef.current = buildSyncSignature(
        loadedGallery,
        loadedSettings,
        loadedExport,
        loadedFailedPromptIds
      );
      suppressNextRef.current = true;
      setAutoSaveStatus(loadedSlug ? 'saved' : 'idle');
      setAutoSaveError(null);
    },
    []
  );

  const runSingleFlightSave = useCallback(async () => {
    if (inFlightRef.current) return;

    const snap = latestRef.current;
    const sigBefore = buildSyncSignature(
      snap.gallery,
      snap.settings,
      snap.exportSettings,
      snap.failedPromptIds
    );
    if (!sigBefore || sigBefore === lastSavedSigRef.current) return;

    inFlightRef.current = true;
    setAutoSaveStatus('saving');
    setAutoSaveError(null);

    try {
      const ownsActiveFolder = Boolean(activeSlugRef.current);
      const targetSlug =
        activeSlugRef.current ||
        sanitizeClientSlug(snap.exportSettings.triggerWord) ||
        makeUntitledSlug();

      const payload = {
        triggerWord: snap.exportSettings.triggerWord.trim(),
        settings: snap.settings,
        exportSettings: snap.exportSettings,
        faceRef: snap.faceRef,
        bodyRef: snap.bodyRef,
        gallery: snap.gallery,
        failedPromptIds: snap.failedPromptIds,
      };

      let saved: SaveLocalSetResult;
      try {
        saved = await saveLocalSet({
          ...payload,
          setName: targetSlug,
          allowOverwrite: ownsActiveFolder,
        });
      } catch (err) {
        // Never overwrite an unrelated existing folder during background auto-save:
        // safely park new frames in an untitled draft folder instead.
        if (!ownsActiveFolder && err instanceof SetExistsClientError) {
          saved = await saveLocalSet({
            ...payload,
            setName: makeUntitledSlug(),
            allowOverwrite: false,
          });
        } else {
          throw err;
        }
      }

      // Compute expected post-swap signature so replacing base64 -> disk URL doesn't re-trigger.
      const swappedGallery = snap.gallery.map((item) =>
        saved.imageUrls[item.id] && item.status === 'done'
          ? { ...item, imageDataUrl: saved.imageUrls[item.id] }
          : item
      );
      lastSavedSigRef.current = buildSyncSignature(
        swappedGallery,
        snap.settings,
        snap.exportSettings,
        snap.failedPromptIds
      );

      applySavedAssets(saved);
      setAutoSaveStatus('saved');
    } catch (err) {
      setAutoSaveStatus('error');
      setAutoSaveError(
        err instanceof Error ? err.message : 'Auto-save to disk failed.'
      );
    } finally {
      inFlightRef.current = false;
      // If newer images/edits arrived while saving, flush one follow-up pass.
      const currentSnap = latestRef.current;
      const currentSig = buildSyncSignature(
        currentSnap.gallery,
        currentSnap.settings,
        currentSnap.exportSettings,
        currentSnap.failedPromptIds
      );
      if (currentSig && currentSig !== lastSavedSigRef.current) {
        window.setTimeout(() => {
          void runSingleFlightSave();
        }, 350);
      }
    }
  }, [applySavedAssets]);

  const currentSignature = buildSyncSignature(
    gallery,
    settings,
    exportSettings,
    failedPromptIds
  );

  useEffect(() => {
    if (!hydrated) return;
    if (!currentSignature) {
      lastSavedSigRef.current = '';
      setAutoSaveStatus('idle');
      return;
    }
    if (suppressNextRef.current) {
      suppressNextRef.current = false;
      lastSavedSigRef.current = currentSignature;
      return;
    }
    // On initial browser reload where frames are already disk URLs, treat as synced until edited.
    if (
      !lastSavedSigRef.current &&
      activeSetSlug &&
      gallery.every(
        (g) => g.status !== 'done' || !g.imageDataUrl?.startsWith('data:')
      )
    ) {
      lastSavedSigRef.current = currentSignature;
      setAutoSaveStatus('saved');
      return;
    }
    if (currentSignature === lastSavedSigRef.current) return;

    const timer = window.setTimeout(() => {
      void runSingleFlightSave();
    }, 450);
    return () => window.clearTimeout(timer);
  }, [hydrated, currentSignature, activeSetSlug, gallery, runSingleFlightSave]);

  return {
    autoSaveStatus,
    autoSaveError,
    applySavedAssets,
    markExternalLoadSynced,
  };
}
