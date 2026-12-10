import { useEffect, useMemo, useState } from 'react';
import {
  FolderOpen,
  GitMerge,
  Image as ImageIcon,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import { listLocalSets } from '../lib/setsClient';
import type { SavedSetSummary } from '../types/dataset';

interface OpenSetModalProps {
  open: boolean;
  isLoadingSet: boolean;
  activeSetSlug: string | null;
  mergingSlug: string | null;
  disableMerge?: boolean;
  onClose: () => void;
  onSelectSet: (slug: string) => void;
  onMergeSet: (sourceSlug: string) => void;
}

function formatSavedDate(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Darkroom modal listing saved character sets discovered on disk under data/sets/.
 */
export function OpenSetModal({
  open,
  isLoadingSet,
  activeSetSlug,
  mergingSlug,
  disableMerge = false,
  onClose,
  onSelectSet,
  onMergeSet,
}: OpenSetModalProps) {
  const [sets, setSets] = useState<SavedSetSummary[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoadingList(true);
    setError('');
    setQuery('');

    listLocalSets()
      .then((rows) => {
        if (active) setSets(rows);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to scan local sets.'
          );
        }
      })
      .finally(() => {
        if (active) setLoadingList(false);
      });

    return () => {
      active = false;
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sets;
    return sets.filter(
      (s) =>
        s.triggerWord.toLowerCase().includes(q) || s.slug.toLowerCase().includes(q)
    );
  }, [sets, query]);

  if (!open) return null;

  const isBusy = isLoadingSet || Boolean(mergingSlug);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl max-h-[82vh] bg-zinc-950/98 backdrop-blur-2xl border border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-800/80 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-display font-semibold text-zinc-100">
              Saved Sets
            </h2>
            <p className="text-xs text-zinc-400 truncate">
              {activeSetSlug
                ? `Open a set, or merge another set's images into "${activeSetSlug}".`
                : 'Pick a saved dataset folder from disk to inspect or add more frames.'}
            </p>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={onClose}
            aria-label="Close saved sets"
            className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search */}
        {sets.length > 3 && (
          <div className="px-5 py-3 border-b border-zinc-800/80 bg-zinc-900/50 shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter by trigger word or folder..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500/60"
              />
            </div>
          </div>
        )}

        {/* List Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {loadingList ? (
            <div className="py-12 flex flex-col items-center gap-2 text-xs text-zinc-400">
              <Loader2 className="w-5 h-5 text-amber-400 animate-spin" />
              <span>Scanning saved sets...</span>
            </div>
          ) : error ? (
            <div className="py-8 text-center text-xs text-rose-300">{error}</div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <FolderOpen className="w-6 h-6 text-zinc-600 mx-auto" />
              <div className="text-xs font-medium text-zinc-200">
                {sets.length === 0
                  ? 'No saved sets found on disk yet'
                  : 'No matching sets'}
              </div>
              <p className="text-[11px] text-zinc-500">
                Use Save Local in the gallery toolbar to store a dataset.
              </p>
            </div>
          ) : (
            filtered.map((item) => {
              const isCurrent = item.slug === activeSetSlug;
              const isThisMerging = mergingSlug === item.slug;
              const canMergeIntoCurrent =
                Boolean(activeSetSlug) && !isCurrent && item.imageCount > 0;

              return (
                <div
                  key={item.slug}
                  className={`p-2 rounded-xl border transition-colors flex items-center gap-2 ${
                    isCurrent
                      ? 'border-amber-500/40 bg-zinc-900'
                      : 'border-zinc-800 bg-zinc-900 hover:border-zinc-700'
                  }`}
                >
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onSelectSet(item.slug)}
                    className="flex-1 min-w-0 p-0.5 flex items-center gap-3 text-left disabled:opacity-50 cursor-pointer group"
                  >
                    <div className="w-12 h-12 rounded-lg overflow-hidden bg-zinc-950 border border-zinc-800 shrink-0 flex items-center justify-center">
                      {item.faceThumbUrl ? (
                        <img
                          src={item.faceThumbUrl}
                          alt={item.triggerWord}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="w-4 h-4 text-zinc-600" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-zinc-100 group-hover:text-amber-300 transition-colors truncate">
                          {item.triggerWord}
                        </span>
                        {isCurrent && (
                          <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400 shrink-0">
                            Current
                          </span>
                        )}
                        <span className="text-[11px] text-zinc-500 capitalize shrink-0 ml-auto">
                          {item.datasetMode || 'character'}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5 flex items-center gap-1.5 truncate">
                        <span className="font-mono truncate">{item.slug}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums shrink-0">
                          {item.imageCount} {item.imageCount === 1 ? 'image' : 'images'}
                        </span>
                        {item.savedAt && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate text-zinc-500">
                              {formatSavedDate(item.savedAt)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>

                  {canMergeIntoCurrent && (
                    <button
                      type="button"
                      disabled={isBusy || disableMerge}
                      onClick={() => onMergeSet(item.slug)}
                      title={
                        disableMerge
                          ? 'Wait for the active live generation to finish before merging'
                          : `Merge ${item.imageCount} ${item.imageCount === 1 ? 'image' : 'images'} from "${item.slug}" into "${activeSetSlug}" (keeps "${item.slug}" intact)`
                      }
                      className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-amber-500/12 border border-amber-500/35 text-amber-200 hover:bg-amber-500/20 disabled:opacity-45 cursor-pointer"
                    >
                      {isThisMerging ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <GitMerge className="w-3.5 h-3.5" />
                      )}
                      <span className="font-mono tabular-nums">
                        {isThisMerging ? 'Merging…' : `Merge +${item.imageCount}`}
                      </span>
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
