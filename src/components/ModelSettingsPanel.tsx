import { X } from 'lucide-react';
import {
  ASPECT_RATIO_OPTIONS,
  NANO_BANANA_MODELS,
  OUTPUT_SIZE_OPTIONS,
  formatUsd,
  getModelConfig,
  getSizeMultiplierLabel,
} from '../config/models';
import type {
  GenerationSettings,
  NanoBananaModelId,
  StyleMode,
  SubjectMode,
} from '../types/dataset';

interface ModelSettingsPanelProps {
  settings: GenerationSettings;
  onChange: (patch: Partial<GenerationSettings>) => void;
}

const SUBJECT_OPTIONS: Array<{ value: SubjectMode; label: string }> = [
  { value: 'match', label: 'Match Ref' },
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'custom', label: 'Custom' },
];

const STYLE_OPTIONS: Array<{ value: StyleMode; label: string }> = [
  { value: 'match', label: 'Match Ref' },
  { value: 'photorealistic', label: 'Photo' },
  { value: 'cartoon', label: 'Cartoon' },
];

/**
 * Step 2: Nano Banana model tier, output resolution, aspect ratio, and global modifiers.
 */
export function ModelSettingsPanel({
  settings,
  onChange,
}: ModelSettingsPanelProps) {
  const activeModel = getModelConfig(settings.modelId);

  return (
    <section className="space-y-4 pt-4 border-t border-zinc-800/80">
      <h2 className="text-xs font-display font-semibold text-zinc-100">
        2. Model & Output
      </h2>

      {/* Model Selector */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Nano Banana Model
        </label>
        <div className="space-y-1.5">
          {NANO_BANANA_MODELS.map((model) => {
            const active = model.id === settings.modelId;
            return (
              <button
                key={model.id}
                type="button"
                onClick={() =>
                  onChange({ modelId: model.id as NanoBananaModelId })
                }
                className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'border-amber-500/50 bg-amber-500/10'
                    : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <span
                      className={`text-xs font-semibold truncate ${
                        active ? 'text-amber-200' : 'text-zinc-100'
                      }`}
                    >
                      {model.name}
                    </span>
                    {model.supportsBatch && (
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 whitespace-nowrap">
                        Batch 50%
                      </span>
                    )}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-zinc-400 shrink-0">
                    {formatUsd(model.pricePerImage['1K'])} / 1K
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500 mt-0.5 leading-snug">
                  {model.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Output Size Selector */}
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Output Size
          </span>
          <span className="text-[11px] font-mono tabular-nums text-zinc-500">
            {getSizeMultiplierLabel(settings.modelId, settings.imageSize)}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-zinc-950 border border-zinc-800">
          {OUTPUT_SIZE_OPTIONS.map((opt) => {
            const supported = activeModel.supportedSizes.includes(opt.value);
            const active = settings.imageSize === opt.value;
            const rate = activeModel.pricePerImage[opt.value];
            return (
              <button
                key={opt.value}
                type="button"
                disabled={!supported}
                onClick={() => onChange({ imageSize: opt.value })}
                className={`py-1.5 px-2 rounded-md text-center transition-colors ${
                  active
                    ? 'bg-zinc-800 text-zinc-100'
                    : supported
                      ? 'text-zinc-400 hover:text-zinc-200 cursor-pointer'
                      : 'text-zinc-600 cursor-not-allowed'
                }`}
              >
                <div className="text-xs font-semibold font-mono tabular-nums">
                  {opt.label}
                </div>
                <div className="text-[10px] font-mono tabular-nums text-zinc-500">
                  {supported ? formatUsd(rate) : 'N/A'}
                </div>
              </button>
            );
          })}
        </div>
        {activeModel.supportedSizes.length === 1 && (
          <p className="text-[11px] text-zinc-500">
            Switch to Nano Banana 2.1 or Pro to unlock 2K and 4K sizes.
          </p>
        )}
      </div>

      {/* Aspect Ratio */}
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Aspect Ratio
          </span>
          <span className="text-[11px] text-zinc-500">1:1 standard for LoRA</span>
        </div>
        <div className="grid grid-cols-5 gap-1 p-1 rounded-lg bg-zinc-950 border border-zinc-800">
          {ASPECT_RATIO_OPTIONS.map((opt) => {
            const active = settings.aspectRatio === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ aspectRatio: opt.value })}
                className={`py-1.5 rounded-md text-xs font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-zinc-800 text-zinc-100 font-medium'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Global Modifiers */}
      <div className="space-y-3 pt-1">
        {settings.datasetMode === 'object' ? (
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Object Descriptor
              </span>
              <span className="text-[11px] text-zinc-500">Optional</span>
            </div>
            <input
              type="text"
              value={settings.customSubject}
              onChange={(e) => onChange({ customSubject: e.target.value })}
              placeholder="e.g., vintage brass compass, leather satchel"
              className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500/60"
            />
          </div>
        ) : (
          <>
            {/* Subject / Wearer */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                {settings.datasetMode === 'outfit' ? 'Wearer' : 'Subject'}
              </span>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-zinc-950 border border-zinc-800">
                {SUBJECT_OPTIONS.map((opt) => {
                  const active = settings.subjectMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChange({ subjectMode: opt.value })}
                      className={`py-1.5 px-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-zinc-800 text-zinc-100'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {settings.subjectMode === 'custom' && (
                <input
                  type="text"
                  value={settings.customSubject}
                  onChange={(e) => onChange({ customSubject: e.target.value })}
                  placeholder={
                    settings.datasetMode === 'outfit'
                      ? 'e.g., athletic adult model, tall editorial model'
                      : 'e.g., elf ranger, silver-haired detective'
                  }
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500/60"
                />
              )}
            </div>

            {settings.datasetMode === 'outfit' && (
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Wearer Identity
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    Anti-overfitting
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-zinc-950 border border-zinc-800">
                  <button
                    type="button"
                    onClick={() => onChange({ outfitKeepSameModel: false })}
                    className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      !settings.outfitKeepSameModel
                        ? 'bg-zinc-800 text-zinc-100'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Vary Models
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange({ outfitKeepSameModel: true })}
                    className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      settings.outfitKeepSameModel
                        ? 'bg-zinc-800 text-zinc-100'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Keep Ref Model
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* Style */}
        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Style
          </span>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-zinc-950 border border-zinc-800">
            {STYLE_OPTIONS.map((opt) => {
              const active = settings.styleMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChange({ styleMode: opt.value })}
                  className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-zinc-800 text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Background Override */}
        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Background
          </span>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-zinc-950 border border-zinc-800">
            <button
              type="button"
              onClick={() => onChange({ forceNeutralBackground: false })}
              className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                !settings.forceNeutralBackground
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Keep Prompt BG
            </button>
            <button
              type="button"
              onClick={() => onChange({ forceNeutralBackground: true })}
              className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                settings.forceNeutralBackground
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Neutral Studio BG
            </button>
          </div>
        </div>

        {/* Versatile Prompt Modifier (Outfit / Props / Extra Details) */}
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="prompt-modifier-input"
              className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400"
            >
              Prompt Modifier
            </label>
            <span className="text-[11px] text-zinc-500">Optional</span>
          </div>
          <div className="relative">
            <input
              id="prompt-modifier-input"
              type="text"
              value={settings.promptModifier}
              onChange={(e) => onChange({ promptModifier: e.target.value })}
              placeholder={
                settings.datasetMode === 'object'
                  ? 'e.g., resting on wet cobblestones, warm morning steam'
                  : settings.datasetMode === 'outfit'
                    ? 'e.g., wearing a wide-brim hat, holding a leather tote'
                    : 'e.g., wearing a fitted white t-shirt and tailored khaki shorts'
              }
              className={`w-full px-2.5 py-1.5 text-xs rounded-lg bg-zinc-950 border text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500/60 ${
                settings.promptModifier.trim()
                  ? 'pr-7 border-amber-500/40'
                  : 'border-zinc-800'
              }`}
            />
            {settings.promptModifier && (
              <button
                type="button"
                onClick={() => onChange({ promptModifier: '' })}
                aria-label="Clear prompt modifier"
                title="Clear prompt modifier"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded text-zinc-500 hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <p className="text-[11px] text-zinc-500 leading-snug">
            Adds or overrides outfits, props, or details across generated frames
            and <span className="font-mono">.txt</span> captions.
          </p>
        </div>
      </div>
    </section>
  );
}
