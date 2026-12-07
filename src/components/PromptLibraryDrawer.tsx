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
    <div className="fixed inset-0 z-40 flex justify-end bg-black/65 backdrop-blur-[2px]">
      <div className="w-full max-w-2xl h-full bg-[#15171C] border-l border-[#262932] flex flex-col">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-[#262932] flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-base font-semibold text-[#F3F4F6]">
              {modeMeta.label} Prompt Library
            </h2>
            <p className="text-xs text-[#8B92A2]">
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#1C1F26] border border-[#2D313D] text-[#E5E7EB] hover:border-[#495062] cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Import JSON
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#1C1F26] border border-[#2D313D] text-[#E5E7EB] hover:border-[#495062] cursor-pointer whitespace-nowrap"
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
              className="p-1.5 rounded-md text-[#8B92A2] hover:text-[#F3F4F6] hover:bg-[#1E2129] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Prompt Library"
              className="p-1.5 rounded-md text-[#8B92A2] hover:text-[#F3F4F6] hover:bg-[#1E2129] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {importFeedback && (
          <div
            className={`px-6 py-2 text-xs border-b border-[#262932] ${
              importFeedback.type === 'ok'
                ? 'bg-[#14231B] text-[#86EFAC]'
                : 'bg-[#281619] text-[#FCA5A5]'
            }`}
          >
            {importFeedback.text}
          </div>
        )}

        {/* Bucket Tabs */}
        <div className="px-6 py-3 border-b border-[#262932] flex items-center gap-2 overflow-x-auto shrink-0">
          {buckets.map((bucket) => {
            const active = bucket.id === currentBucket.id;
            const enabledCount = bucket.prompts.filter((p) => p.enabled).length;
            return (
              <button
                key={bucket.id}
                type="button"
                onClick={() => onSelectBucket(bucket.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#E5A93B] text-[#0D0E11] font-semibold'
                    : 'bg-[#0D0E11] text-[#9CA3B2] border border-[#262932] hover:text-[#F3F4F6]'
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
          className="px-6 py-3 bg-[#101217] border-b border-[#262932] space-y-2 shrink-0"
        >
          <div className="flex gap-2">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="New prompt title (e.g., Sunset Rooftop Portrait)"
              className="flex-1 px-3 py-1.5 text-xs rounded-md bg-[#0D0E11] border border-[#2B2F3A] text-[#F3F4F6] placeholder-[#636A79] focus:outline-none focus:border-[#E5A93B]"
            />
            <button
              type="submit"
              disabled={!newTitle.trim() || !newText.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#252934] text-[#F3F4F6] hover:bg-[#323746] disabled:opacity-40 cursor-pointer whitespace-nowrap"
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
            className="w-full px-3 py-1.5 text-xs rounded-md bg-[#0D0E11] border border-[#2B2F3A] text-[#F3F4F6] placeholder-[#636A79] focus:outline-none focus:border-[#E5A93B]"
          />
        </form>

        {/* Prompt Items */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
          {currentBucket.prompts.map((prompt) => (
            <div
              key={prompt.id}
              className={`p-3 rounded-lg border transition-colors ${
                prompt.enabled
                  ? 'border-[#262932] bg-[#0D0E11]/80'
                  : 'border-[#1E2129] bg-[#0D0E11]/30 opacity-55'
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
                        ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0D0E11]'
                        : 'border-[#464D5E] bg-transparent'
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
                    className="text-xs font-semibold text-[#E5E7EB] bg-transparent border-b border-transparent focus:border-[#E5A93B] focus:outline-none flex-1 min-w-0"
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
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] transition-colors cursor-pointer ${
                      prompt.pinned
                        ? 'bg-[#E5A93B]/20 text-[#F6D38B]'
                        : 'text-[#7D8494] hover:text-[#D5D9E2]'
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
                    className="p-1 text-[#7D8494] hover:text-[#F87171] cursor-pointer"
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
                className="w-full text-xs text-[#B6BCC9] bg-[#14171D] border border-[#232732] rounded-md px-2.5 py-1.5 leading-relaxed focus:outline-none focus:border-[#E5A93B] resize-none"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
