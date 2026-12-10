export type DatasetMode = 'character' | 'outfit' | 'object';

export type NanoBananaModelId =
  | 'gemini-nano-banana-3'
  | 'gemini-nano-banana-2.1'
  | 'gemini-3-pro-image';

export type OutputSize = '1K' | '2K' | '4K';

export type AspectRatio = '1:1' | '3:4' | '4:3' | '9:16' | '16:9';

export type SubjectMode = 'match' | 'female' | 'male' | 'custom';

export type StyleMode = 'match' | 'photorealistic' | 'cartoon';

export type SamplingMode = 'per-bucket' | 'total' | 'manual';

export interface ReferenceImage {
  uploadId?: string;
  setRef?: { slug: string; fileName: string };
  dataUrl: string;
  base64?: string;
  mimeType: string;
  fileName: string;
  width: number;
  height: number;
}

export interface GenerationSettings {
  datasetMode: DatasetMode;
  modelId: NanoBananaModelId;
  imageSize: OutputSize;
  aspectRatio: AspectRatio;
  subjectMode: SubjectMode;
  customSubject: string;
  outfitKeepSameModel: boolean;
  styleMode: StyleMode;
  forceNeutralBackground: boolean;
  promptModifier: string;
}

export interface PromptItem {
  id: string;
  title: string;
  text: string;
  enabled: boolean;
  pinned?: boolean;
}

export interface PromptBucket {
  id: string;
  name: string;
  description: string;
  count: number;
  prompts: PromptItem[];
}

export type GalleryItemStatus = 'queued' | 'generating' | 'done' | 'error';

export interface GalleryItem {
  id: string;
  slotNumber: number;
  bucketId: string;
  bucketName: string;
  promptId: string;
  promptTitle: string;
  promptText: string;
  captionText: string;
  status: GalleryItemStatus;
  imageDataUrl?: string;
  errorMessage?: string;
  included: boolean;
  modelId: NanoBananaModelId;
  imageSize: OutputSize;
  aspectRatio: AspectRatio;
  estimatedCost: number;
  createdAt: number;
}

export interface ExportSettings {
  includeCaptions: boolean;
  triggerWord: string;
  includeManifest: boolean;
}

export interface SampledPromptTask {
  bucketId: string;
  bucketName: string;
  prompt: PromptItem;
}

export interface SavedSetSummary {
  slug: string;
  triggerWord: string;
  datasetMode: DatasetMode;
  imageCount: number;
  savedAt: string;
  faceThumbUrl: string | null;
}

export interface LoadedSavedSet {
  slug: string;
  triggerWord: string;
  savedAt: string;
  settings: Partial<GenerationSettings>;
  exportSettings: Partial<ExportSettings>;
  faceRef: ReferenceImage | null;
  bodyRef: ReferenceImage | null;
  gallery: GalleryItem[];
  failedPromptIds?: string[];
}
