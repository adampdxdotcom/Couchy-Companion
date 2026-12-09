import { useEffect } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  HardDrive,
  Loader2,
  RefreshCw,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { DATASET_MODE_META } from '../config/datasetModes';
import { formatUsd } from '../config/models';
import type { BatchJobState, BatchJobSummary } from '../types/batches';

interface BatchesModalProps {
  open: boolean;
  batches: BatchJobSummary[];
  isRefreshing: boolean;
  busyJobId: string | null;
  onClose: () => void;
  onRefresh: () => void;
  onImportToGallery: (job: BatchJobSummary) => void;
  onSaveAsSet: (job: BatchJobSummary) => void;
  onCancelJob: (job: BatchJobSummary) => void;
  onDeleteJob: (job: BatchJobSummary) => void;
}

const ACTIVE_STATES = new Set<BatchJobState>([
  'JOB_STATE_UNSPECIFIED',
  'JOB_STATE_QUEUED',
  'JOB_STATE_PENDING',
  'JOB_STATE_RUNNING',
  'JOB_STATE_CANCELLING',
]);

function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  const diffMin = Math.max(0, Math.round((Date.now() - ts) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.round(diffHr / 24)}d ago`;
}

function renderStatusBadge(state: BatchJobState) {
  if (state === 'JOB_STATE_SUCCEEDED') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
        <CheckCircle2 className="w-3 h-3" />
        Ready
      </span>
    );
  }
  if (
    state === 'JOB_STATE_FAILED' ||
    state === 'JOB_STATE_CANCELLED' ||
    state === 'JOB_STATE_EXPIRED'
  ) {
    const label =
      state === 'JOB_STATE_CANCELLED'
        ? 'Cancelled'
        : state === 'JOB_STATE_EXPIRED'
          ? 'Expired'
          : 'Failed';
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-rose-500/10 border border-rose-500/30 text-rose-300">
        <XCircle className="w-3 h-3" />
        {label}
      </span>
    );
  }
  const label =
    state === 'JOB_STATE_RUNNING'
      ? 'Running'
      : state === 'JOB_STATE_CANCELLING'
        ? 'Cancelling'
        : 'Queued';
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-500/10 border border-amber-500/30 text-amber-200">
      <Loader2 className="w-3 h-3 animate-spin" />
      {label}
    </span>
  );
}

/**
 * Modal for tracking, refreshing, cancelling, and importing async Nano Banana 3 Batch API jobs.
 */
export function BatchesModal({
  open,
  batches,
  isRefreshing,
  busyJobId,
  onClose,
  onRefresh,
  onImportToGallery,
  onSaveAsSet,
  onCancelJob,
  onDeleteJob,
}: BatchesModalProps) {
  const hasActive = batches.some((b) => ACTIVE_STATES.has(b.state));

  // Poll every 20s while the modal is open and any job is still running.
  useEffect(() => {
    if (!open || !hasActive) return;
    const id = window.setInterval(() => {
      onRefresh();
    }, 20000);
    return () => window.clearInterval(id);
  }, [open, hasActive, onRefresh]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] bg-zinc-950/98 backdrop-blur-2xl border border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-800/80 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-sm font-display font-semibold text-zinc-100">
              Nano Banana 3 Batches
            </h2>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              50% off asynchronous Gemini Batch API runs (persisted in{' '}
              <span className="font-mono text-zinc-300">data/batches/</span>).
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 border border-zinc-800 text-zinc-200 hover:border-zinc-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close batches modal"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {batches.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Clock className="w-7 h-7 text-zinc-600 mx-auto" />
              <div className="text-xs font-medium text-zinc-200">
                No batch jobs queued yet
              </div>
              <p className="text-[11px] text-zinc-500 max-w-sm mx-auto leading-relaxed">
                Select <span className="text-zinc-300">Nano Banana 3</span> in
                the left panel and click{' '}
                <span className="text-amber-300">Queue Batch (50% off)</span> to
                submit a background dataset run.
              </p>
            </div>
          ) : (
            batches.map((job) => {
              const isActive = ACTIVE_STATES.has(job.state);
              const isReady = job.state === 'JOB_STATE_SUCCEEDED';
              const isBusy = busyJobId === job.id;
              const modeLabel = DATASET_MODE_META[job.datasetMode]?.label ?? 'Character';

              return (
                <div
                  key={job.id}
                  className="p-3.5 rounded-xl bg-zinc-900 border border-zinc-800 flex flex-col sm:flex-row sm:items-center gap-3.5"
                >
                  {/* Thumbnail + Metadata */}
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-12 h-12 rounded-lg bg-zinc-950 border border-zinc-800 overflow-hidden shrink-0 flex items-center justify-center">
                      {job.faceThumbUrl ? (
                        <img
                          src={job.faceThumbUrl}
                          alt={job.displayName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Clock className="w-4 h-4 text-zinc-600" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center flex-wrap gap-2">
                        <span className="text-xs font-semibold text-zinc-100 truncate">
                          {job.triggerWord || job.displayName}
                        </span>
                        {renderStatusBadge(job.state)}
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-zinc-400">
                          {modeLabel}
                        </span>
                      </div>

                      <div className="flex items-center flex-wrap gap-x-3 gap-y-0.5 text-[11px] font-mono tabular-nums text-zinc-400">
                        <span>{job.slotCount} imgs</span>
                        <span>
                          {job.imageSize} · {job.aspectRatio}
                        </span>
                        <span className="text-amber-300/90">
                          ~{formatUsd(job.estimatedCost)}
                        </span>
                        {!isActive && typeof job.succeededCount === 'number' && (
                          <span className="text-emerald-400/90">
                            {job.succeededCount}/{job.slotCount} ok
                          </span>
                        )}
                        <span className="text-zinc-500 font-sans">
                          {formatRelativeTime(job.createdAt)}
                        </span>
                      </div>

                      {/* Live batchStats progress bar when running/queued */}
                      {isActive && (() => {
                        const total = job.totalRequestCount || job.slotCount;
                        const completed =
                          (job.succeededCount ?? 0) + (job.failedCount ?? 0);
                        const hasProgress = completed > 0 && total > 0;
                        const pct = hasProgress
                          ? Math.min(100, Math.round((completed / total) * 100))
                          : 0;

                        return (
                          <div className="pt-1 space-y-1 max-w-sm">
                            <div className="flex items-center justify-between text-[11px] text-zinc-400">
                              <span>
                                {hasProgress
                                  ? `${completed} / ${total} processed${
                                      job.failedCount
                                        ? ` (${job.failedCount} failed)`
                                        : ''
                                    }`
                                  : job.state === 'JOB_STATE_RUNNING'
                                    ? 'Processing on Google batch workers...'
                                    : 'Waiting in Google batch queue...'}
                              </span>
                              {hasProgress && (
                                <span className="font-mono tabular-nums text-amber-300">
                                  {pct}%
                                </span>
                              )}
                            </div>
                            <div className="h-1.5 rounded-full bg-zinc-950 border border-zinc-800 overflow-hidden">
                              {hasProgress ? (
                                <div
                                  className="h-full bg-amber-500 rounded-full transition-all duration-500"
                                  style={{ width: `${pct}%` }}
                                />
                              ) : (
                                <div className="h-full w-1/3 bg-amber-500/45 rounded-full animate-pulse" />
                              )}
                            </div>
                          </div>
                        );
                      })()}

                      {job.errorMessage && (
                        <p className="text-[11px] text-rose-300 leading-snug line-clamp-2">
                          {job.errorMessage}
                        </p>
                      )}
                      {job.savedSetSlug ? (
                        <p className="text-[11px] text-emerald-400/80">
                          {job.targetSetSlug === job.savedSetSlug
                            ? `Merged into data/sets/${job.savedSetSlug}/`
                            : `Saved to data/sets/${job.savedSetSlug}/`}
                        </p>
                      ) : job.targetSetSlug ? (
                        <p className="text-[11px] text-amber-300/80">
                          Adds to data/sets/{job.targetSetSlug}/
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {/* Per-job Actions */}
                  <div className="flex items-center gap-1.5 shrink-0 justify-end">
                    {isReady && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onImportToGallery(job)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-zinc-950 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Download className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {job.targetSetSlug ? 'Merge & Open' : 'Load Gallery'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onSaveAsSet(job)}
                          title={
                            job.targetSetSlug
                              ? `Merge results into data/sets/${job.targetSetSlug}/ without opening`
                              : 'Download results and save straight to data/sets/'
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-950 border border-zinc-800 text-zinc-200 hover:border-zinc-700 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <HardDrive className="w-3.5 h-3.5" />
                          <span>{job.targetSetSlug ? 'Merge Set' : 'Save Set'}</span>
                        </button>
                      </>
                    )}

                    {isActive && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onCancelJob(job)}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-rose-500/10 border border-rose-500/30 text-rose-200 hover:bg-rose-500/20 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}

                    {!isActive && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onDeleteJob(job)}
                        title="Remove batch record"
                        aria-label="Remove batch record"
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-300 hover:bg-rose-500/10 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
