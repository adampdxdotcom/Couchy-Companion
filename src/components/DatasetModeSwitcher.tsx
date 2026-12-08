import { Box, Shirt, User } from 'lucide-react';
import { DATASET_MODE_LIST, DATASET_MODE_META } from '../config/datasetModes';
import type { DatasetMode } from '../types/dataset';

interface DatasetModeSwitcherProps {
  mode: DatasetMode;
  disabled?: boolean;
  onChange: (nextMode: DatasetMode) => void;
}

function ModeIcon({ mode }: { mode: DatasetMode }) {
  if (mode === 'outfit') return <Shirt className="w-3.5 h-3.5 shrink-0" />;
  if (mode === 'object') return <Box className="w-3.5 h-3.5 shrink-0" />;
  return <User className="w-3.5 h-3.5 shrink-0" />;
}

/**
 * Top-of-rail segmented switcher for Character, Outfit, and Object LoRA datasets.
 */
export function DatasetModeSwitcher({
  mode,
  disabled = false,
  onChange,
}: DatasetModeSwitcherProps) {
  const activeMeta = DATASET_MODE_META[mode];

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Dataset Type
        </span>
        <span className="text-[11px] text-zinc-500 truncate">
          {activeMeta.label} LoRA
        </span>
      </div>
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-zinc-950 border border-zinc-800">
        {DATASET_MODE_LIST.map((item) => {
          const active = item.id === mode;
          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => onChange(item.id)}
              className={`py-1.5 px-2 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-50 cursor-pointer ${
                active
                  ? 'bg-amber-500 text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <ModeIcon mode={item.id} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-zinc-500 leading-snug">
        {activeMeta.shortDesc}
      </p>
    </div>
  );
}
