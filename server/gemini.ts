import { GoogleGenAI } from '@google/genai';

const ALLOWED_MODELS = new Set([
  'gemini-3.1-flash-lite-image',
  'gemini-nano-banana-2.1',
  'gemini-3-pro-image',
]);

const SIZE_CAPABLE_MODELS = new Set([
  'gemini-nano-banana-2.1',
  'gemini-3-pro-image',
]);

const ALLOWED_RATIOS = new Set(['1:1', '3:4', '4:3', '9:16', '16:9']);
const ALLOWED_SIZES = new Set(['1K', '2K', '4K']);

export interface ReferencePayload {
  base64: string;
  mimeType: string;
}

export interface GenerateRequestBody {
  modelId?: string;
  imageSize?: string;
  aspectRatio?: string;
  promptText?: string;
  subjectMode?: 'match' | 'female' | 'male' | 'custom';
  customSubject?: string;
  styleMode?: 'match' | 'photorealistic' | 'cartoon';
  forceNeutralBackground?: boolean;
  faceRefId?: string;
  bodyRefId?: string | null;
  faceSetRef?: { slug: string; fileName: string } | null;
  bodySetRef?: { slug: string; fileName: string } | null;
  faceRef?: ReferencePayload;
  bodyRef?: ReferencePayload | null;
}

export interface GeneratedImageResult {
  imageDataUrl: string;
  modelId: string;
  aspectRatio: string;
  imageSize: string;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Assemble concise identity-anchoring instructions paired with scene & global modifiers.
function buildGenerationPrompt(
  body: GenerateRequestBody,
  hasBody: boolean
): string {
  const lines: string[] = [];

  if (hasBody) {
    lines.push(
      'Generate a single cohesive image of the exact same character shown in the reference images.'
    );
    lines.push(
      'Image 1 is the Face Reference: strictly preserve facial structure, eyes, nose, mouth, skin tone, hair color, and distinguishing facial traits.'
    );
    lines.push(
      'Image 2 is the Body Reference: preserve the character build, height proportions, and overall physique for wider or full-body framing.'
    );
  } else {
    lines.push(
      'Generate a single cohesive image of the exact same character shown in the Face Reference image.'
    );
    lines.push(
      'Strictly preserve the facial identity, bone structure, eyes, skin tone, hairstyle, and distinguishing features from the reference.'
    );
  }

  if (body.subjectMode === 'female') {
    lines.push('Subject descriptor: woman / female character.');
  } else if (body.subjectMode === 'male') {
    lines.push('Subject descriptor: man / male character.');
  } else if (body.subjectMode === 'custom' && body.customSubject?.trim()) {
    lines.push(`Subject descriptor: ${body.customSubject.trim()}.`);
  }

  if (body.styleMode === 'photorealistic') {
    lines.push(
      'Visual style: crisp natural photorealistic photography, authentic skin texture, realistic camera optics.'
    );
  } else if (body.styleMode === 'cartoon') {
    lines.push(
      'Visual style: clean cartoon illustration, consistent line weight, expressive stylized shading.'
    );
  } else {
    lines.push(
      'Visual style: faithfully match the visual medium, rendering style, and aesthetic of the reference image.'
    );
  }

  lines.push(
    `Scene, framing, pose, and lighting: ${(body.promptText || '').trim()}`
  );

  if (body.forceNeutralBackground) {
    lines.push(
      'Background override: place the character against a clean, plain neutral colored studio background with no distracting scenery or props.'
    );
  }

  lines.push(
    'Output exactly one single frame without collages, split panels, text overlays, watermarks, or borders.'
  );

  return lines.join('\n');
}

// Map upstream Gemini API errors into actionable messages for card recovery.
export function formatGeminiError(err: unknown): {
  status: number;
  message: string;
} {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    lower.includes('403')
  ) {
    return {
      status: 403,
      message:
        'API key permission denied or invalid. Please check your billing-enabled key in Settings > Secrets.',
    };
  }
  if (
    lower.includes('resource_exhausted') ||
    lower.includes('429') ||
    lower.includes('quota')
  ) {
    return {
      status: 429,
      message:
        'Rate limit or quota reached. Retry this slot shortly or check your billing quota in Settings > Secrets.',
    };
  }
  if (
    lower.includes('safety') ||
    lower.includes('blocked') ||
    lower.includes('prohibited')
  ) {
    return {
      status: 422,
      message:
        'Blocked by safety filters. Try retrying or swapping this slot with another prompt.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      message:
        'Selected image model is unavailable for this API key. Try switching models.',
    };
  }
  return { status: 500, message: raw || 'Image generation failed unexpectedly.' };
}

/**
 * Invokes a Gemini Nano Banana model anchored directly to the provided reference image(s).
 */
export async function generateCharacterImage(
  body: GenerateRequestBody,
  facePayload: ReferencePayload,
  bodyPayload: ReferencePayload | null
): Promise<GeneratedImageResult | { error: string; status: number }> {
  const modelId = ALLOWED_MODELS.has(body.modelId || '')
    ? (body.modelId as string)
    : 'gemini-3.1-flash-lite-image';
  const aspectRatio = ALLOWED_RATIOS.has(body.aspectRatio || '')
    ? (body.aspectRatio as string)
    : '1:1';
  const requestedSize = ALLOWED_SIZES.has(body.imageSize || '')
    ? (body.imageSize as string)
    : '1K';

  const parts: Array<
    { inlineData: { data: string; mimeType: string } } | { text: string }
  > = [
    {
      inlineData: {
        data: facePayload.base64,
        mimeType: facePayload.mimeType,
      },
    },
  ];

  if (bodyPayload) {
    parts.push({
      inlineData: {
        data: bodyPayload.base64,
        mimeType: bodyPayload.mimeType,
      },
    });
  }

  parts.push({ text: buildGenerationPrompt(body, Boolean(bodyPayload)) });

  const imageConfig: { aspectRatio: string; imageSize?: string } = {
    aspectRatio,
  };
  if (SIZE_CAPABLE_MODELS.has(modelId)) {
    imageConfig.imageSize = requestedSize;
  }

  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: modelId,
    contents: { parts },
    config: { imageConfig },
  });

  const candidate = response.candidates?.[0];
  const finishReason = candidate?.finishReason;
  const responseParts = candidate?.content?.parts ?? [];

  let imageDataUrl: string | null = null;
  let textFeedback = '';

  for (const part of responseParts) {
    if (part.inlineData?.data) {
      const mime = part.inlineData.mimeType || 'image/png';
      imageDataUrl = `data:${mime};base64,${part.inlineData.data}`;
      break;
    }
    if (part.text) {
      textFeedback += part.text;
    }
  }

  if (!imageDataUrl) {
    const reason =
      finishReason && finishReason !== 'STOP'
        ? `Generation blocked (${finishReason}). Try retrying or swapping the prompt.`
        : textFeedback.trim() ||
          'No image was returned by the model. Try retrying or swapping the prompt.';
    return { status: 422, error: reason };
  }

  return {
    imageDataUrl,
    modelId,
    aspectRatio,
    imageSize: imageConfig.imageSize ?? '1K',
  };
}
