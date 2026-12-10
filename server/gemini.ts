import { GoogleGenAI } from '@google/genai';

const ALLOWED_MODELS = new Set([
  'gemini-nano-banana-3',
  'gemini-nano-banana-2.1',
  'gemini-3-pro-image',
]);

const SIZE_CAPABLE_MODELS = new Set([
  'gemini-nano-banana-3',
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
  datasetMode?: 'character' | 'outfit' | 'object';
  modelId?: string;
  imageSize?: string;
  aspectRatio?: string;
  promptText?: string;
  subjectMode?: 'match' | 'female' | 'male' | 'custom';
  customSubject?: string;
  outfitKeepSameModel?: boolean;
  styleMode?: 'match' | 'photorealistic' | 'cartoon';
  forceNeutralBackground?: boolean;
  promptModifier?: string;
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

export function getGeminiClient(): GoogleGenAI {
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

// Assemble mode-specific anchoring instructions paired with scene & global modifiers.
export function buildGenerationPrompt(
  body: GenerateRequestBody,
  hasSecondaryRef: boolean
): string {
  const mode =
    body.datasetMode === 'outfit' || body.datasetMode === 'object'
      ? body.datasetMode
      : 'character';
  const lines: string[] = [];

  if (mode === 'outfit') {
    lines.push(
      'Generate a single cohesive image featuring a person wearing the exact same outfit shown in the reference image(s).'
    );
    lines.push(
      'Image 1 is the Primary Outfit Reference: strictly preserve garment silhouette, cut, fabric texture, colors, patterns, seams, prints, and hardware/fasteners.'
    );
    if (hasSecondaryRef) {
      lines.push(
        'Image 2 is the Back / Detail Reference: use it to maintain accurate rear construction, side fit, and fine material details.'
      );
    }
    if (body.outfitKeepSameModel) {
      lines.push(
        'Wearer identity: keep the same model/person shown wearing the outfit in the reference image.'
      );
    } else {
      lines.push(
        'Wearer identity: feature a natural, varied everyday model (vary face, hairstyle, and build from the reference so the focus stays strictly on the outfit itself).'
      );
    }
    if (body.subjectMode === 'female') {
      lines.push('Wearer descriptor: woman / female model.');
    } else if (body.subjectMode === 'male') {
      lines.push('Wearer descriptor: man / male model.');
    } else if (body.subjectMode === 'custom' && body.customSubject?.trim()) {
      lines.push(`Wearer descriptor: ${body.customSubject.trim()}.`);
    }
    lines.push(
      'Re-pose directive: DO NOT copy the body pose, head angle, camera distance, lighting, or background from the reference image(s). Re-compose the pose, angle, and setting from scratch to strictly match the scene description below while keeping the exact same outfit.'
    );
  } else if (mode === 'object') {
    lines.push(
      'Generate a single cohesive image of the exact same physical object shown in the reference image(s).'
    );
    lines.push(
      'Image 1 is the Primary Object Reference: strictly preserve exact geometry, proportions, material finish, colors, surface texture, logos, markings, and fine craftsmanship.'
    );
    if (hasSecondaryRef) {
      lines.push(
        'Image 2 is the Alternate Angle / Detail Reference: use it to ensure 3D consistency across sides, seams, and close-up hardware details.'
      );
    }
    if (body.customSubject?.trim()) {
      lines.push(`Object descriptor: ${body.customSubject.trim()}.`);
    }
    lines.push(
      'Re-angle directive: DO NOT copy the camera angle, rotation, framing, lighting, or background from the reference image(s). Re-orient the object in 3D space and re-light it from scratch to strictly match the scene description below.'
    );
  } else {
    if (hasSecondaryRef) {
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
    lines.push(
      'Re-pose directive: DO NOT copy the head angle, gaze direction, facial expression, body pose, camera height, framing, lighting, background, or clothing from the reference image(s). Completely re-pose, re-angle, and re-dress the character from scratch to strictly match the scene description below while keeping the exact same person.'
    );
    if (body.subjectMode === 'female') {
      lines.push('Subject descriptor: woman / female character.');
    } else if (body.subjectMode === 'male') {
      lines.push('Subject descriptor: man / male character.');
    } else if (body.subjectMode === 'custom' && body.customSubject?.trim()) {
      lines.push(`Subject descriptor: ${body.customSubject.trim()}.`);
    }
  }

  if (body.styleMode === 'photorealistic') {
    lines.push(
      mode === 'object'
        ? 'Visual style: crisp natural photorealistic photography, authentic material texture, realistic camera optics.'
        : 'Visual style: crisp natural photorealistic photography, authentic texture, realistic camera optics.'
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
    `Scene, framing, angle, and lighting: ${(body.promptText || '').trim()}`
  );

  if (body.promptModifier?.trim()) {
    lines.push(
      `Required detail / override: ${body.promptModifier.trim()}. (If this conflicts with any clothing, accessories, or props mentioned in the scene above, always follow this requirement instead while keeping the requested pose, framing, angle, and lighting.)`
    );
  }

  if (body.forceNeutralBackground) {
    lines.push(
      'Background override: place the subject against a clean, plain neutral colored studio background with no distracting scenery or extra props.'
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
    : 'gemini-nano-banana-3';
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

  const { imageDataUrl, textFeedback } = extractImageFromParts(responseParts);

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

// Extract the final rendered image from candidate parts, skipping Nano Banana 3 thought parts.
export function extractImageFromParts(
  parts: Array<{
    thought?: boolean;
    inlineData?: { data?: string; mimeType?: string };
    text?: string;
  }>
): { imageDataUrl: string | null; textFeedback: string } {
  let imageDataUrl: string | null = null;
  let textFeedback = '';

  for (const part of parts) {
    if (part.thought) continue;
    if (part.inlineData?.data) {
      const mime = part.inlineData.mimeType || 'image/png';
      imageDataUrl = `data:${mime};base64,${part.inlineData.data}`;
      break;
    }
    if (part.text) {
      textFeedback += part.text;
    }
  }

  return { imageDataUrl, textFeedback };
}
