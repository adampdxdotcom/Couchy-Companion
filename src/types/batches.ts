import type {
  AspectRatio,
  DatasetMode,
  ExportSettings,
  GenerationSettings,
  LoadedSavedSet,
  OutputSize,
} from './dataset';

export type BatchJobState =
  | 'JOB_STATE_UNSPECIFIED'
  | 'JOB_STATE_QUEUED'
  | 'JOB_STATE_PENDING'
  | 'JOB_STATE_RUNNING'
  | 'JOB_STATE_SUCCEEDED'
  | 'JOB_STATE_FAILED'
  | 'JOB_STATE_CANCELLING'
  | 'JOB_STATE_CANCELLED'
  | 'JOB_STATE_PAUSED'
  | 'JOB_STATE_EXPIRED';

export interface BatchSlotPlan {
  id: string;
  slotNumber: number;
  bucketId: string;
  bucketName: string;
  promptId: string;
  promptTitle: string;
  promptText: string;
  captionText: string;
}

export interface BatchJobSummary {
  id: string;
  remoteName: string;
  displayName: string;
  triggerWord: string;
  datasetMode: DatasetMode;
  modelId: 'gemini-nano-banana-3';
  imageSize: OutputSize;
  aspectRatio: AspectRatio;
  slotCount: number;
  batchUnitCost: number;
  estimatedCost: number;
  state: BatchJobState;
  totalRequestCount?: number;
  succeededCount?: number;
  failedCount?: number;
  pendingCount?: number;
  errorMessage?: string;
  faceThumbUrl: string | null;
  createdAt: string;
  updatedAt: string;
  importedAt?: string;
  savedSetSlug?: string;
  targetSetSlug?: string;
  promptIds?: string[];
}

export interface SubmitBatchRequest {
  displayName?: string;
  targetSetSlug?: string;
  settings: GenerationSettings;
  exportSettings: ExportSettings;
  batchUnitCost: number;
  slots: BatchSlotPlan[];
  faceRef: {
    uploadId?: string;
    setRef?: { slug: string; fileName: string };
    base64?: string;
    mimeType: string;
    fileName: string;
    width: number;
    height: number;
  };
  bodyRef: {
    uploadId?: string;
    setRef?: { slug: string; fileName: string };
    base64?: string;
    mimeType: string;
    fileName: string;
    width: number;
    height: number;
  } | null;
}

export interface BatchImportResponse {
  loaded: LoadedSavedSet;
  savedSet?: {
    slug: string;
    savedCount: number;
    relativePath: string;
  };
  succeededCount: number;
  failedCount: number;
}
