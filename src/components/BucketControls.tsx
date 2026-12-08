import { Minus, Plus, SlidersHorizontal } from 'lucide-react';
import type { PromptBucket, SamplingMode } from '../types/dataset';

interface BucketControlsProps {
  buckets: PromptBucket[];
  samplingMode: SamplingMode;
  totalTargetCount: number;
  plannedCount: number;
  onSamplingModeChange: (mode: SamplingMode) => void;
  onTotalTargetChange: (count: number) => void;
  onBucketCountChange: (bucketId: string, nextCount: number) => void;
  onOpenBucketEditor: (bucketId: string) => void;
}

/**
 * Step 3: Prompt Buckets & Count Selection (Per-Bucket, Total Auto-Split, or Manual Pick).
 */
export function BucketControls({
  buckets,
  samplingMode,
  totalTargetCount,
  plannedCount,
  onSamplingModeChange,
  onTotalTargetChange,
  onBucketCountChange,
  onOpenBucketEditor,
}: BucketControlsProps) {
  const totalEnabledPrompts = buckets.reduce(
    (sum, b) => sum + b.prompts.filter((p) => p.enabled).length,
    0
  );

  return (
    <section className="space-y-3 pt-4 border-t border-zinc-800/80">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-xs font-display font-semibold text-zinc-100">
          3. Prompt Buckets
        </h2>
        <span className="text-[11px] font-mono tabular-nums text-zinc-400">
          {plannedCount} / {totalEnabledPrompts} ready
        </span>
      </div>

      {/* Sampling mode toggle */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-zinc-950 border border-zinc-800">
        {(
          [
            { id: 'per-bucket', label: 'Per Bucket' },
            { id: 'total', label: 'Total Count' },
            { id: 'manual', label: 'Manual Pick' },
          ] as Array<{ id: SamplingMode; label: string }>
        ).map((mode) => {
          const active = samplingMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => onSamplingModeChange(mode.id)}
              className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {mode.label}
            </button>
          );
        })}
      </div>

      {samplingMode === 'total' && (
        <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400">Total images to sample</span>
            <span className="font-mono tabular-nums font-semibold text-zinc-100">
              {Math.min(totalTargetCount, totalEnabledPrompts)}
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={Math.max(1, totalEnabledPrompts)}
            value={Math.min(totalTargetCount, Math.max(1, totalEnabledPrompts))}
            onChange={(e) => onTotalTargetChange(Number(e.target.value))}
            className="w-full accent-amber-500 cursor-pointer"
          />
          <p className="text-[11px] text-zinc-500">
            Randomly balanced across all enabled buckets without duplicates.
          </p>
        </div>
      )}

      {/* Bucket list */}
      <div className="divide-y divide-zinc-800/80 border border-zinc-800 rounded-lg bg-zinc-950/70">
        {buckets.map((bucket) => {
          const enabledCount = bucket.prompts.filter((p) => p.enabled).length;
          const pinnedCount = bucket.prompts.filter(
            (p) => p.enabled && p.pinned
          ).length;

          return (
            <div
              key={bucket.id}
              className="px-3 py-2.5 flex items-center justify-between gap-2"
            >
              <button
                type="button"
                onClick={() => onOpenBucketEditor(bucket.id)}
                className="text-left min-w-0 flex-1 group cursor-pointer"
              >
                <div className="text-xs font-medium text-zinc-200 group-hover:text-amber-300 transition-colors truncate flex items-center gap-1.5">
                  <span className="truncate">{bucket.name}</span>
                  <SlidersHorizontal className="w-3 h-3 text-zinc-500 group-hover:text-amber-400 shrink-0" />
                </div>
                <div className="text-[11px] text-zinc-500 font-mono tabular-nums">
                  {samplingMode === 'manual'
                    ? `${pinnedCount} picked · ${enabledCount} active`
                    : `${enabledCount} active prompts`}
                </div>
              </button>

              {samplingMode === 'per-bucket' ? (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Decrease ${bucket.name} count`}
                    onClick={() =>
                      onBucketCountChange(bucket.id, Math.max(0, bucket.count - 1))
                    }
                    disabled={bucket.count <= 0}
                    className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-300 hover:border-zinc-700 hover:text-zinc-100 disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-7 text-center text-xs font-mono tabular-nums text-zinc-100">
                    {Math.min(bucket.count, enabledCount)}
                  </span>
                  <button
                    type="button"
                    aria-label={`Increase ${bucket.name} count`}
                    onClick={() =>
                      onBucketCountChange(
                        bucket.id,
                        Math.min(enabledCount, bucket.count + 1)
                      )
                    }
                    disabled={bucket.count >= enabledCount}
                    className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-300 hover:border-zinc-700 hover:text-zinc-100 disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              ) : samplingMode === 'manual' ? (
                <button
                  type="button"
                  onClick={() => onOpenBucketEditor(bucket.id)}
                  className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-zinc-900 border border-zinc-800 text-zinc-200 hover:border-amber-500/50 cursor-pointer whitespace-nowrap"
                >
                  Pick ({pinnedCount})
                </button>
              ) : (
                <span className="text-[11px] text-zinc-500 whitespace-nowrap">
                  Auto
                </span>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
