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
    <section className="space-y-4 pt-5 border-t border-[#262932]">
      <h2 className="text-sm font-semibold text-[#F3F4F6]">
        2. Model & Output
      </h2>

      {/* Model Selector */}
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-[#A1A7B5]">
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
                    ? 'border-[#E5A93B]/80 bg-[#E5A93B]/10'
                    : 'border-[#262932] bg-[#0D0E11]/60 hover:border-[#3A404F]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      active ? 'text-[#F6D38B]' : 'text-[#E5E7EB]'
                    }`}
                  >
                    {model.name}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-[#A1A7B5]">
                    {formatUsd(model.pricePerImage['1K'])} / 1K
                  </span>
                </div>
                <p className="text-[11px] text-[#7D8494] mt-0.5 leading-snug">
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
          <span className="text-xs font-medium text-[#A1A7B5]">Output Size</span>
          <span className="text-[11px] font-mono tabular-nums text-[#7D8494]">
            {getSizeMultiplierLabel(settings.modelId, settings.imageSize)}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#0D0E11] border border-[#262932]">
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
                    ? 'bg-[#252934] text-[#F3F4F6] border border-[#3C4253]'
                    : supported
                      ? 'text-[#9CA3B2] hover:text-[#E5E7EB] cursor-pointer'
                      : 'text-[#4D5361] cursor-not-allowed'
                }`}
              >
                <div className="text-xs font-semibold font-mono tabular-nums">
                  {opt.label}
                </div>
                <div className="text-[10px] font-mono tabular-nums text-[#7D8494]">
                  {supported ? formatUsd(rate) : 'N/A'}
                </div>
              </button>
            );
          })}
        </div>
        {activeModel.supportedSizes.length === 1 && (
          <p className="text-[11px] text-[#7D8494]">
            Switch to Nano Banana 2.1 or Pro to unlock 2K and 4K sizes.
          </p>
        )}
      </div>

      {/* Aspect Ratio */}
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between">
          <span className="text-xs font-medium text-[#A1A7B5]">Aspect Ratio</span>
          <span className="text-[11px] text-[#7D8494]">1:1 standard for LoRA</span>
        </div>
        <div className="grid grid-cols-5 gap-1 p-1 rounded-lg bg-[#0D0E11] border border-[#262932]">
          {ASPECT_RATIO_OPTIONS.map((opt) => {
            const active = settings.aspectRatio === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ aspectRatio: opt.value })}
                className={`py-1.5 rounded-md text-xs font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#252934] text-[#F3F4F6] font-medium'
                    : 'text-[#8B92A2] hover:text-[#E5E7EB]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Global Modifiers */}
      <div className="space-y-3 pt-2">
        {settings.datasetMode === 'object' ? (
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-[#A1A7B5]">
                Object Descriptor
              </span>
              <span className="text-[11px] text-[#7D8494]">Optional</span>
            </div>
            <input
              type="text"
              value={settings.customSubject}
              onChange={(e) => onChange({ customSubject: e.target.value })}
              placeholder="e.g., vintage brass compass, leather satchel"
              className="w-full px-3 py-1.5 text-xs rounded-md bg-[#0D0E11] border border-[#2B2F3A] text-[#F3F4F6] placeholder-[#636A79] focus:outline-none focus:border-[#E5A93B]"
            />
          </div>
        ) : (
          <>
            {/* Subject / Wearer */}
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-[#A1A7B5]">
                {settings.datasetMode === 'outfit' ? 'Wearer' : 'Subject'}
              </span>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#0D0E11] border border-[#262932]">
                {SUBJECT_OPTIONS.map((opt) => {
                  const active = settings.subjectMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChange({ subjectMode: opt.value })}
                      className={`py-1.5 px-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#252934] text-[#F3F4F6]'
                          : 'text-[#8B92A2] hover:text-[#E5E7EB]'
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
                  className="w-full px-3 py-1.5 text-xs rounded-md bg-[#0D0E11] border border-[#2B2F3A] text-[#F3F4F6] placeholder-[#636A79] focus:outline-none focus:border-[#E5A93B]"
                />
              )}
            </div>

            {settings.datasetMode === 'outfit' && (
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-medium text-[#A1A7B5]">
                    Wearer Identity
                  </span>
                  <span className="text-[11px] text-[#7D8494]">
                    Anti-overfitting
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0D0E11] border border-[#262932]">
                  <button
                    type="button"
                    onClick={() => onChange({ outfitKeepSameModel: false })}
                    className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      !settings.outfitKeepSameModel
                        ? 'bg-[#252934] text-[#F3F4F6]'
                        : 'text-[#8B92A2] hover:text-[#E5E7EB]'
                    }`}
                  >
                    Vary Models
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange({ outfitKeepSameModel: true })}
                    className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      settings.outfitKeepSameModel
                        ? 'bg-[#252934] text-[#F3F4F6]'
                        : 'text-[#8B92A2] hover:text-[#E5E7EB]'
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
          <span className="text-xs font-medium text-[#A1A7B5]">Style</span>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0D0E11] border border-[#262932]">
            {STYLE_OPTIONS.map((opt) => {
              const active = settings.styleMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChange({ styleMode: opt.value })}
                  className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#252934] text-[#F3F4F6]'
                      : 'text-[#8B92A2] hover:text-[#E5E7EB]'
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
          <span className="text-xs font-medium text-[#A1A7B5]">Background</span>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0D0E11] border border-[#262932]">
            <button
              type="button"
              onClick={() => onChange({ forceNeutralBackground: false })}
              className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                !settings.forceNeutralBackground
                  ? 'bg-[#252934] text-[#F3F4F6]'
                  : 'text-[#8B92A2] hover:text-[#E5E7EB]'
              }`}
            >
              Keep Prompt BG
            </button>
            <button
              type="button"
              onClick={() => onChange({ forceNeutralBackground: true })}
              className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                settings.forceNeutralBackground
                  ? 'bg-[#252934] text-[#F3F4F6]'
                  : 'text-[#8B92A2] hover:text-[#E5E7EB]'
              }`}
            >
              Neutral Studio BG
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
