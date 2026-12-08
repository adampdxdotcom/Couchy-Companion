import { useMemo, useState } from 'react';
import { Camera, Layers, PackageCheck } from 'lucide-react';
import { BucketControls } from './components/BucketControls';
import { CostEstimateBox } from './components/CostEstimateBox';
import { DatasetModeSwitcher } from './components/DatasetModeSwitcher';
import { GalleryCard } from './components/GalleryCard';
import { GalleryToolbar } from './components/GalleryToolbar';
import { LightboxModal } from './components/LightboxModal';
import { ModelSettingsPanel } from './components/ModelSettingsPanel';
import { OpenSetModal } from './components/OpenSetModal';
import { PromptLibraryDrawer } from './components/PromptLibraryDrawer';
import { ReferenceUploader } from './components/ReferenceUploader';
import { SaveSetNameModal } from './components/SaveSetNameModal';
import { TopBar } from './components/TopBar';
import { DATASET_MODE_META } from './config/datasetModes';
import { getStarterBuckets } from './data/starterPrompts';
import { useDatasetStudio } from './hooks/useDatasetStudio';
import { exportToFizgig, openLocalSet, saveLocalSet } from './lib/setsClient';
import { exportDatasetZip } from './lib/zipExporter';
import type { DatasetMode } from './types/dataset';

export default function App() {
  const studio = useDatasetStudio();
  const modeMeta = DATASET_MODE_META[studio.settings.datasetMode];

  const [libraryOpen, setLibraryOpen] = useState(false);
  const [activeLibraryBucketId, setActiveLibraryBucketId] = useState(
    'headshots-expressions'
  );
  const [activeBucketFilter, setActiveBucketFilter] = useState('all');
  const [lightboxItemId, setLightboxItemId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isSavingLocal, setIsSavingLocal] = useState(false);
  const [isExportingFizgig, setIsExportingFizgig] = useState(false);
  const [openModalOpen, setOpenModalOpen] = useState(false);
  const [isLoadingSet, setIsLoadingSet] = useState(false);
  const [nameModalMode, setNameModalMode] = useState<'save' | 'fizgig' | null>(
    null
  );
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(
      () => {
        setToast((prev) => (prev?.text === text ? null : prev));
      },
      type === 'err' ? 8000 : 4000
    );
  };

  const approvedCount = useMemo(
    () =>
      studio.gallery.filter((item) => item.status === 'done' && item.included)
        .length,
    [studio.gallery]
  );

  const filteredGallery = useMemo(() => {
    if (activeBucketFilter === 'all') return studio.gallery;
    return studio.gallery.filter((item) => item.bucketId === activeBucketFilter);
  }, [studio.gallery, activeBucketFilter]);

  const lightboxIndex = useMemo(
    () => filteredGallery.findIndex((item) => item.id === lightboxItemId),
    [filteredGallery, lightboxItemId]
  );

  const activeLightboxItem =
    lightboxIndex >= 0 ? filteredGallery[lightboxIndex] : null;

  const handleBucketCountChange = (bucketId: string, nextCount: number) => {
    studio.setBuckets((prev) =>
      prev.map((bucket) =>
        bucket.id === bucketId ? { ...bucket, count: nextCount } : bucket
      )
    );
  };

  const handleModeChange = (nextMode: DatasetMode) => {
    if (nextMode === studio.settings.datasetMode) return;
    studio.updateSettings({ datasetMode: nextMode });
    setActiveBucketFilter('all');
    const firstBucket = getStarterBuckets(nextMode)[0];
    if (firstBucket) setActiveLibraryBucketId(firstBucket.id);
  };

  const handleOpenBucketEditor = (bucketId: string) => {
    setActiveLibraryBucketId(bucketId);
    setLibraryOpen(true);
  };

  const handleExportZip = async () => {
    try {
      setIsExporting(true);
      const count = await exportDatasetZip(
        studio.gallery,
        studio.exportSettings,
        studio.settings
      );
      showToast(
        'ok',
        `Downloaded ZIP with ${count} approved ${count === 1 ? 'image' : 'images'}.`
      );
    } catch (err) {
      showToast(
        'err',
        err instanceof Error ? err.message : 'Failed to create ZIP archive.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleConfirmReset = async () => {
    await studio.resetSession();
    setActiveBucketFilter('all');
    setLightboxItemId(null);
    setConfirmResetOpen(false);
    showToast('ok', 'Started a fresh session.');
  };

  const executeSaveLocal = async (setName: string) => {
    try {
      setIsSavingLocal(true);
      const trimmedName = setName.trim();
      const nextExportSettings = {
        ...studio.exportSettings,
        triggerWord: trimmedName,
      };
      if (trimmedName && trimmedName !== studio.exportSettings.triggerWord) {
        studio.setExportSettings(nextExportSettings);
      }

      const saved = await saveLocalSet({
        setName: trimmedName,
        triggerWord: trimmedName,
        settings: studio.settings,
        exportSettings: nextExportSettings,
        faceRef: studio.faceRef,
        bodyRef: studio.bodyRef,
        gallery: studio.gallery,
      });

      setNameModalMode(null);
      showToast(
        'ok',
        `Saved ${saved.savedCount} ${saved.savedCount === 1 ? 'image' : 'images'} to ${saved.relativePath}/`
      );
    } catch (err) {
      showToast(
        'err',
        err instanceof Error ? err.message : 'Failed to save set to disk.'
      );
    } finally {
      setIsSavingLocal(false);
    }
  };

  const handleSaveLocalClick = () => {
    const existingTrigger = studio.exportSettings.triggerWord.trim();
    if (!existingTrigger) {
      setNameModalMode('save');
      return;
    }
    void executeSaveLocal(existingTrigger);
  };

  const executeExportFizgig = async (triggerWord: string) => {
    try {
      setIsExportingFizgig(true);
      const trimmed = triggerWord.trim();
      if (trimmed && trimmed !== studio.exportSettings.triggerWord) {
        studio.setExportSettings((prev) => ({ ...prev, triggerWord: trimmed }));
      }
      const res = await exportToFizgig({
        triggerWord: trimmed,
        includeCaptions: studio.exportSettings.includeCaptions,
        gallery: studio.gallery,
      });
      setNameModalMode(null);
      const startPad = String(res.startIndex).padStart(3, '0');
      const endPad = String(res.endIndex).padStart(3, '0');
      const range =
        res.startIndex === res.endIndex ? startPad : `${startPad}–${endPad}`;
      showToast(
        'ok',
        `Exported ${res.exportedCount} ${res.exportedCount === 1 ? 'image' : 'images'} (${range}) to training_data/${res.slug}/`
      );
    } catch (err) {
      showToast(
        'err',
        err instanceof Error ? err.message : 'Failed to export to Fizgig.'
      );
    } finally {
      setIsExportingFizgig(false);
    }
  };

  const handleExportFizgigClick = () => {
    const existingTrigger = studio.exportSettings.triggerWord.trim();
    if (!existingTrigger) {
      setNameModalMode('fizgig');
      return;
    }
    void executeExportFizgig(existingTrigger);
  };

  const handleOpenSavedSet = async (slug: string) => {
    try {
      setIsLoadingSet(true);
      const loaded = await openLocalSet(slug);
      studio.applySavedSet(loaded);
      const loadedMode = loaded.settings?.datasetMode ?? 'character';
      const firstBucket = getStarterBuckets(loadedMode)[0];
      if (firstBucket) setActiveLibraryBucketId(firstBucket.id);
      setActiveBucketFilter('all');
      setLightboxItemId(null);
      setOpenModalOpen(false);
      showToast(
        'ok',
        `Opened "${loaded.triggerWord || loaded.slug}" (${loaded.gallery.length} images).`
      );
    } catch (err) {
      showToast(
        'err',
        err instanceof Error ? err.message : 'Failed to open saved set.'
      );
    } finally {
      setIsLoadingSet(false);
    }
  };

  const canSaveLocal =
    Boolean(studio.faceRef) ||
    studio.gallery.some((item) => item.status === 'done');

  return (
    <div className="min-h-screen lg:h-screen bg-zinc-950 text-zinc-100 flex flex-col lg:overflow-hidden">
      <TopBar
        approvedCount={approvedCount}
        isExporting={isExporting}
        onOpenSavedSets={() => setOpenModalOpen(true)}
        onOpenLibrary={() => setLibraryOpen(true)}
        onResetSession={() => {
          if (studio.gallery.length > 0 || studio.faceRef) {
            setConfirmResetOpen(true);
          } else {
            void studio.resetSession();
          }
        }}
        onExportZip={() => void handleExportZip()}
      />

      {/* Main Split Darkroom Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Left Setup Rail */}
        <aside className="w-full lg:w-[360px] xl:w-[388px] bg-zinc-900 border-b lg:border-b-0 lg:border-r border-zinc-800/80 flex flex-col shrink-0 lg:min-h-0">
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            <DatasetModeSwitcher
              mode={studio.settings.datasetMode}
              disabled={studio.isGeneratingBatch}
              onChange={handleModeChange}
            />

            <ReferenceUploader
              datasetMode={studio.settings.datasetMode}
              faceRef={studio.faceRef}
              bodyRef={studio.bodyRef}
              onFaceChange={studio.setFaceRef}
              onBodyChange={studio.setBodyRef}
            />

            <ModelSettingsPanel
              settings={studio.settings}
              onChange={studio.updateSettings}
            />

            <BucketControls
              buckets={studio.buckets}
              samplingMode={studio.samplingMode}
              totalTargetCount={studio.totalTargetCount}
              plannedCount={studio.plannedCount}
              onSamplingModeChange={studio.setSamplingMode}
              onTotalTargetChange={studio.setTotalTargetCount}
              onBucketCountChange={handleBucketCountChange}
              onOpenBucketEditor={handleOpenBucketEditor}
            />
          </div>

          <CostEstimateBox
            settings={studio.settings}
            plannedCount={studio.plannedCount}
            unitCost={studio.unitCost}
            estimatedTotalCost={studio.estimatedTotalCost}
            hasFaceRef={Boolean(studio.faceRef)}
            isGenerating={studio.isGeneratingBatch}
            hasExistingGallery={studio.gallery.length > 0}
            onGenerate={(append) => {
              setActiveBucketFilter('all');
              void studio.generateDataset(append);
            }}
            onCancel={studio.cancelRemaining}
          />
        </aside>

        {/* Right Live Preview Gallery & Export Bar */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 bg-zinc-950">
          <GalleryToolbar
            gallery={studio.gallery}
            buckets={studio.buckets}
            activeBucketFilter={activeBucketFilter}
            isGenerating={studio.isGeneratingBatch}
            canSaveLocal={canSaveLocal}
            isSavingLocal={isSavingLocal}
            isExportingFizgig={isExportingFizgig}
            exportSettings={studio.exportSettings}
            onBucketFilterChange={setActiveBucketFilter}
            onSelectAll={() => studio.setAllIncluded(true, activeBucketFilter)}
            onDeselectAll={() =>
              studio.setAllIncluded(false, activeBucketFilter)
            }
            onCancelRemaining={studio.cancelRemaining}
            onClearGallery={studio.clearGalleryOnly}
            onExportSettingsChange={(patch) =>
              studio.setExportSettings((prev) => ({ ...prev, ...patch }))
            }
            onSaveLocal={handleSaveLocalClick}
            onExportFizgig={handleExportFizgigClick}
          />

          <div className="flex-1 overflow-y-auto p-5">
            {studio.gallery.length === 0 ? (
              <div className="h-full min-h-[420px] flex items-center justify-center">
                <div className="max-w-lg w-full text-center space-y-6">
                  <div className="space-y-2">
                    <h1 className="text-lg font-display font-semibold tracking-tight text-zinc-100 text-balance">
                      {modeMeta.emptyHeading}
                    </h1>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      {modeMeta.emptySubtitle}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
                    <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1.5">
                      <Camera className="w-4 h-4 text-amber-400" />
                      <div className="text-xs font-display font-semibold text-zinc-100">
                        1. Anchor Reference
                      </div>
                      <p className="text-[11px] text-zinc-400 leading-relaxed">
                        {modeMeta.anchorCardDesc}
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1.5">
                      <Layers className="w-4 h-4 text-amber-400" />
                      <div className="text-xs font-display font-semibold text-zinc-100">
                        2. Balanced Buckets
                      </div>
                      <p className="text-[11px] text-zinc-400 leading-relaxed">
                        {studio.buckets.reduce(
                          (sum, b) => sum + b.prompts.length,
                          0
                        )}{' '}
                        starter prompts across {studio.buckets.length} tailored{' '}
                        {modeMeta.label.toLowerCase()} buckets.
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1.5">
                      <PackageCheck className="w-4 h-4 text-amber-400" />
                      <div className="text-xs font-display font-semibold text-zinc-100">
                        3. LoRA-Ready ZIP
                      </div>
                      <p className="text-[11px] text-zinc-400 leading-relaxed">
                        Approve keepers, edit captions or trigger words, and
                        export numbered PNG + TXT pairs.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
                {filteredGallery.map((item) => (
                  <GalleryCard
                    key={item.id}
                    item={item}
                    currentUnitCost={studio.unitCost}
                    hasFaceRef={Boolean(studio.faceRef)}
                    onToggleInclude={studio.toggleInclude}
                    onOpenLightbox={setLightboxItemId}
                    onRegenerate={(id) => void studio.regenerateCard(id)}
                    onSwapPrompt={(id) => void studio.swapAndRetryCard(id)}
                  />
                ))}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Prompt Library Slide-Over */}
      <PromptLibraryDrawer
        open={libraryOpen}
        datasetMode={studio.settings.datasetMode}
        activeBucketId={activeLibraryBucketId}
        buckets={studio.buckets}
        samplingMode={studio.samplingMode}
        onClose={() => setLibraryOpen(false)}
        onSelectBucket={setActiveLibraryBucketId}
        onUpdateBuckets={studio.setBuckets}
      />

      {/* Fullscreen Lightbox Modal */}
      <LightboxModal
        item={activeLightboxItem}
        hasPrev={lightboxIndex > 0}
        hasNext={
          lightboxIndex >= 0 && lightboxIndex < filteredGallery.length - 1
        }
        triggerWord={studio.exportSettings.triggerWord}
        currentUnitCost={studio.unitCost}
        hasFaceRef={Boolean(studio.faceRef)}
        onClose={() => setLightboxItemId(null)}
        onPrev={() => {
          if (lightboxIndex > 0) {
            setLightboxItemId(filteredGallery[lightboxIndex - 1].id);
          }
        }}
        onNext={() => {
          if (lightboxIndex >= 0 && lightboxIndex < filteredGallery.length - 1) {
            setLightboxItemId(filteredGallery[lightboxIndex + 1].id);
          }
        }}
        onToggleInclude={studio.toggleInclude}
        onCaptionChange={studio.updateCardCaption}
        onRegenerateWithPrompt={(id, promptText) =>
          void studio.regenerateCard(id, promptText)
        }
      />

      {/* Open Saved Set Modal */}
      <OpenSetModal
        open={openModalOpen}
        isLoadingSet={isLoadingSet}
        onClose={() => setOpenModalOpen(false)}
        onSelectSet={(slug) => void handleOpenSavedSet(slug)}
      />

      {/* Name Set / Trigger Word Prompt Modal (when Trigger Word is blank) */}
      <SaveSetNameModal
        open={nameModalMode !== null}
        mode={nameModalMode ?? 'save'}
        initialName={studio.exportSettings.triggerWord}
        isBusy={nameModalMode === 'fizgig' ? isExportingFizgig : isSavingLocal}
        onClose={() => setNameModalMode(null)}
        onConfirm={(value) => {
          if (nameModalMode === 'fizgig') {
            void executeExportFizgig(value);
          } else {
            void executeSaveLocal(value);
          }
        }}
      />

      {/* Custom In-App Session Reset Confirmation (avoids window.confirm) */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-zinc-950/98 backdrop-blur-2xl border border-zinc-800 rounded-2xl shadow-2xl p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-display font-semibold text-zinc-100">
                Start a new session?
              </h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                This clears your uploaded reference photos and current gallery
                images. Your custom prompt library and model settings will stay
                saved.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 border border-zinc-800 text-zinc-200 hover:border-zinc-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmReset()}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-500/15 border border-rose-500/40 text-rose-200 hover:bg-rose-500/25 cursor-pointer"
              >
                Clear Session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Minimal Status Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 max-w-md px-4 py-2.5 rounded-xl border text-xs font-medium shadow-2xl backdrop-blur-xl flex items-center gap-3 ${
            toast.type === 'ok'
              ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/90 border-rose-500/40 text-rose-200'
          }`}
        >
          <span className="leading-snug">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss message"
            className="opacity-70 hover:opacity-100 shrink-0 cursor-pointer"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
