import type {
  BatchImportResponse,
  BatchJobSummary,
  BatchSlotPlan,
} from '../types/batches';
import type {
  ExportSettings,
  GenerationSettings,
  ReferenceImage,
} from '../types/dataset';

function compactRefPayload(ref: ReferenceImage | null) {
  if (!ref) return null;
  const hasServerRef = Boolean(ref.uploadId || ref.setRef);
  return {
    uploadId: ref.uploadId,
    setRef: ref.setRef,
    base64: hasServerRef ? undefined : ref.base64,
    mimeType: ref.mimeType,
    fileName: ref.fileName,
    width: ref.width,
    height: ref.height,
  };
}

async function parseError(res: Response, fallback: string): Promise<string> {
  const data = (await res.json().catch(() => null)) as { error?: string } | null;
  return data?.error || `${fallback} (HTTP ${res.status})`;
}

export async function fetchBatches(refresh = false): Promise<BatchJobSummary[]> {
  const res = await fetch(refresh ? '/api/batches?refresh=1' : '/api/batches');
  if (!res.ok) {
    throw new Error(await parseError(res, 'Failed to load batch jobs'));
  }
  const data = (await res.json()) as { batches: BatchJobSummary[] };
  return data.batches ?? [];
}

export async function submitBatchJob(input: {
  targetSetSlug?: string | null;
  settings: GenerationSettings;
  exportSettings: ExportSettings;
  batchUnitCost: number;
  slots: BatchSlotPlan[];
  faceRef: ReferenceImage;
  bodyRef: ReferenceImage | null;
}): Promise<BatchJobSummary> {
  const res = await fetch('/api/batches', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      targetSetSlug: input.targetSetSlug || undefined,
      settings: input.settings,
      exportSettings: input.exportSettings,
      batchUnitCost: input.batchUnitCost,
      slots: input.slots,
      faceRef: compactRefPayload(input.faceRef),
      bodyRef: compactRefPayload(input.bodyRef),
    }),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, 'Failed to submit batch job'));
  }
  const data = (await res.json()) as { batch: BatchJobSummary };
  return data.batch;
}

export async function cancelBatchJob(id: string): Promise<BatchJobSummary> {
  const res = await fetch(`/api/batches/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
  });
  if (!res.ok) {
    throw new Error(await parseError(res, 'Failed to cancel batch job'));
  }
  const data = (await res.json()) as { batch: BatchJobSummary };
  return data.batch;
}

export async function deleteBatchJob(id: string): Promise<void> {
  const res = await fetch(`/api/batches/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error(await parseError(res, 'Failed to remove batch job'));
  }
}

export async function importBatchJob(
  id: string,
  options: { saveAsSet?: boolean; setName?: string } = {}
): Promise<BatchImportResponse> {
  const res = await fetch(`/api/batches/${encodeURIComponent(id)}/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, 'Failed to import batch results'));
  }
  return (await res.json()) as BatchImportResponse;
}
