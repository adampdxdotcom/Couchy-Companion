import { useRef, useState } from 'react';
import {
  Check,
  Download,
  Pin,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { DATASET_MODE_META } from '../config/datasetModes';
import { getStarterBuckets } from '../data/starterPrompts';
import {
  exportPromptLibraryJson,
  parsePromptLibraryJson,
} from '../lib/promptLibraryIO';
import type {
  DatasetMode,
  PromptBucket,
  PromptItem,
  SamplingMode,
} from '../types/dataset';

interface PromptLibraryDrawerProps {
  open: boolean;
  datasetMode: DatasetMode;
  activeBucketId: string;
  buckets: PromptBucket[];
  samplingMode: SamplingMode;
  onClose: () => void;
  onSelectBucket: (bucketId: string) => void;
  onUpdateBuckets: (buckets: PromptBucket[]) => void;
}

/**
 * Slide-over Prompt Library drawer for viewing, editing, toggling, pinning,
 * adding prompts, and importing/exporting modular JSON libraries.
 */
export function PromptLibraryDrawer({
  open,
  datasetMode,
  activeBucketId,
  buckets,
  samplingMode,
  onClose,
  onSelectBucket,
  onUpdateBuckets,
}: PromptLibraryDrawerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newText, setNewText] = useState('');
  const [importFeedback, setImportFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  if (!open) return null;

  const modeMeta = DATASET_MODE_META[datasetMode];
  const currentBucket =
    buckets.find((b) => b.id === activeBucketId) ?? buckets[0];

  const mutatePrompts = (updater: (prompts: PromptItem[]) => PromptItem[]) => {
    onUpdateBuckets(
      buckets.map((bucket) =>
        bucket.id === currentBucket.id
          ? { ...bucket, prompts: updater(bucket.prompts) }
          : bucket
      )
    );
  };

  const handleAddPrompt = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    const text = newText.trim();
    if (!title || !text) return;

    mutatePrompts((prev) => [
      {
        id: `custom-${Date.now()}`,
        title,
        text,
        enabled: true,
        pinned: samplingMode === 'manual',
      },
      ...prev,
    ]);
    setNewTitle('');
    setNewText('');
  };

  const handleExportJson = () => exportPromptLibraryJson(buckets);

  const handleImportJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const raw = await file.text();
      const { buckets: imported, totalPrompts } = parsePromptLibraryJson(raw);
      onUpdateBuckets(imported);
      onSelectBucket(imported[0].id);
      setImportFeedback({
        type: 'ok',
        text: `Imported ${totalPrompts} prompts across ${imported.length} buckets.`,
      });
    } catch (err) {
      setImportFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Invalid JSON file.',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-2xl h-full bg-zinc-950/98 backdrop-blur-2xl border-l border-zinc-800 shadow-2xl flex flex-col">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-zinc-800/80 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-sm font-display font-semibold text-zinc-100">
              {modeMeta.label} Prompt Library
            </h2>
            <p className="text-xs text-zinc-400">
              Edit, toggle, pin specific prompts, or import/export JSON libraries.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                void handleImportJson(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 border border-zinc-800 text-zinc-200 hover:border-zinc-700 cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Import JSON
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 border border-zinc-800 text-zinc-200 hover:border-zinc-700 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => {
                const defaults = getStarterBuckets(datasetMode);
                const count = defaults.reduce(
                  (sum, b) => sum + b.prompts.length,
                  0
                );
                onUpdateBuckets(defaults);
                onSelectBucket(defaults[0].id);
                setImportFeedback({
                  type: 'ok',
                  text: `Restored default ${count}-prompt ${modeMeta.label} starter library.`,
                });
              }}
              title={`Reset to ${modeMeta.label.toLowerCase()} starter prompts`}
              className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Prompt Library"
              className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {importFeedback && (
          <div
            className={`px-6 py-2 text-xs border-b border-zinc-800/80 ${
              importFeedback.type === 'ok'
                ? 'bg-emerald-950/60 text-emerald-200'
                : 'bg-rose-950/60 text-rose-200'
            }`}
          >
            {importFeedback.text}
          </div>
        )}

        {/* Bucket Tabs */}
        <div className="px-6 py-3 border-b border-zinc-800/80 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {buckets.map((bucket) => {
            const active = bucket.id === currentBucket.id;
            const enabledCount = bucket.prompts.filter((p) => p.enabled).length;
            return (
              <button
                key={bucket.id}
                type="button"
                onClick={() => onSelectBucket(bucket.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-amber-500 text-zinc-950 font-semibold'
                    : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200 hover:border-zinc-700'
                }`}
              >
                {bucket.name}{' '}
                <span className="font-mono tabular-nums opacity-75">
                  ({enabledCount})
                </span>
              </button>
            );
          })}
        </div>

        {/* Add Prompt Form */}
        <form
          onSubmit={handleAddPrompt}
          className="px-6 py-3 bg-zinc-900/60 border-b border-zinc-800/80 space-y-2 shrink-0"
        >
          <div className="flex gap-2">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="New prompt title (e.g., Sunset Rooftop Portrait)"
              className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500/60"
            />
            <button
              type="submit"
              disabled={!newTitle.trim() || !newText.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-zinc-950 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Prompt
            </button>
          </div>
          <input
            type="text"
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder="Describe framing, pose, expression, wardrobe, and lighting..."
            className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500/60"
          />
        </form>

        {/* Prompt Items */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
          {currentBucket.prompts.map((prompt) => (
            <div
              key={prompt.id}
              className={`p-3 rounded-xl border transition-colors ${
                prompt.enabled
                  ? 'border-zinc-800 bg-zinc-900'
                  : 'border-zinc-800/60 bg-zinc-900/40 opacity-55'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() =>
                      mutatePrompts((prev) =>
                        prev.map((p) =>
                          p.id === prompt.id
                            ? { ...p, enabled: !p.enabled }
                            : p
                        )
                      )
                    }
                    title={prompt.enabled ? 'Disable prompt' : 'Enable prompt'}
                    className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                      prompt.enabled
                        ? 'bg-amber-500 border-amber-500 text-zinc-950'
                        : 'border-zinc-600 bg-transparent'
                    }`}
                  >
                    {prompt.enabled && <Check className="w-3 h-3 stroke-[3]" />}
                  </button>
                  <input
                    type="text"
                    value={prompt.title}
                    onChange={(e) =>
                      mutatePrompts((prev) =>
                        prev.map((p) =>
                          p.id === prompt.id
                            ? { ...p, title: e.target.value }
                            : p
                        )
                      )
                    }
                    className="text-xs font-semibold text-zinc-100 bg-transparent border-b border-transparent focus:border-amber-500/60 focus:outline-none flex-1 min-w-0"
                  />
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      mutatePrompts((prev) =>
                        prev.map((p) =>
                          p.id === prompt.id ? { ...p, pinned: !p.pinned } : p
                        )
                      )
                    }
                    title={
                      prompt.pinned
                        ? 'Unpin from manual/priority selection'
                        : 'Pin for manual or priority selection'
                    }
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] transition-colors cursor-pointer ${
                      prompt.pinned
                        ? 'bg-amber-500/10 border-amber-500/40 text-amber-200'
                        : 'border-transparent text-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    <Pin className="w-3 h-3" />
                    <span>{prompt.pinned ? 'Picked' : 'Pick'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      mutatePrompts((prev) =>
                        prev.filter((p) => p.id !== prompt.id)
                      )
                    }
                    title="Delete prompt"
                    className="p-1 text-zinc-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <textarea
                rows={2}
                value={prompt.text}
                onChange={(e) =>
                  mutatePrompts((prev) =>
                    prev.map((p) =>
                      p.id === prompt.id ? { ...p, text: e.target.value } : p
                    )
                  )
                }
                className="w-full text-xs text-zinc-300 bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 leading-relaxed focus:outline-none focus:border-amber-500/60 resize-none"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
