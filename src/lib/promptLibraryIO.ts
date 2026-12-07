import type { PromptBucket, PromptItem } from '../types/dataset';

/**
 * Triggers browser download of the current prompt buckets as formatted JSON.
 */
export function exportPromptLibraryJson(buckets: PromptBucket[]): void {
  const payload = {
    version: 1,
    buckets: buckets.map((b) => ({
      id: b.id,
      name: b.name,
      description: b.description,
      count: b.count,
      prompts: b.prompts.map((p) => ({
        id: p.id,
        title: p.title,
        text: p.text,
        enabled: p.enabled,
        pinned: Boolean(p.pinned),
      })),
    })),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'couchy-companion-prompts.json';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Validates and normalizes an uploaded prompt library JSON string into buckets.
 */
export function parsePromptLibraryJson(raw: string): {
  buckets: PromptBucket[];
  totalPrompts: number;
} {
  const parsed = JSON.parse(raw) as unknown;
  const rawBuckets = Array.isArray(parsed)
    ? parsed
    : typeof parsed === 'object' &&
        parsed !== null &&
        Array.isArray((parsed as { buckets?: unknown }).buckets)
      ? (parsed as { buckets: unknown[] }).buckets
      : null;

  if (!rawBuckets || rawBuckets.length === 0) {
    throw new Error(
      'JSON must be an array of buckets or an object with a "buckets" array.'
    );
  }

  const buckets: PromptBucket[] = rawBuckets.map((entry, idx) => {
    const b = entry as Record<string, unknown>;
    const name = String(b.name || b.category || `Bucket ${idx + 1}`).trim();
    const id = String(b.id || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
    const promptsRaw = Array.isArray(b.prompts) ? b.prompts : [];

    const prompts: PromptItem[] = promptsRaw
      .map((pEntry, pIdx): PromptItem | null => {
        const p = pEntry as Record<string, unknown>;
        const text = String(p.text || p.prompt || '').trim();
        if (!text) return null;
        return {
          id: String(p.id || `${id}-${pIdx + 1}`),
          title: String(p.title || `Prompt ${pIdx + 1}`).trim(),
          text,
          enabled: p.enabled !== false,
          pinned: Boolean(p.pinned),
        };
      })
      .filter((item): item is PromptItem => item !== null);

    return {
      id,
      name,
      description: String(b.description || ''),
      count:
        typeof b.count === 'number'
          ? Math.min(b.count, prompts.length)
          : Math.min(5, prompts.length),
      prompts,
    };
  });

  const totalPrompts = buckets.reduce((sum, b) => sum + b.prompts.length, 0);
  if (totalPrompts === 0) {
    throw new Error('No valid prompts with text were found in this file.');
  }

  return { buckets, totalPrompts };
}
