import type { PromptBucket } from '../../types/dataset';

/**
 * Starter prompt buckets for Object / Prop LoRA training (4 buckets × 5 prompts = 20).
 */
export const OBJECT_STARTER_BUCKETS: PromptBucket[] = [
  {
    id: 'object-angles',
    name: 'Studio Angles & Turnarounds',
    description: 'Clean multi-angle coverage to teach exact 3D shape and proportions.',
    count: 5,
    prompts: [
      {
        id: 'oba-01',
        title: 'Hero Three-Quarter Front',
        text: 'Clean commercial product photograph at a classic 45-degree three-quarter front angle resting on a matte neutral surface, crisp edge-to-edge focus, soft diffused studio lighting',
        enabled: true,
      },
      {
        id: 'oba-02',
        title: 'Straight-On Front Elevation',
        text: 'Eye-level straight-on front product photograph centered cleanly in frame showing symmetrical proportions and front markings, seamless neutral studio background, even lighting',
        enabled: true,
      },
      {
        id: 'oba-03',
        title: 'Side Profile Silhouette',
        text: 'Clean eye-level side profile photograph highlighting depth, contour, and thickness of the object against a soft matte backdrop, balanced studio key light',
        enabled: true,
      },
      {
        id: 'oba-04',
        title: 'Elevated Top-Down View',
        text: 'High-angle overhead flat-lay photograph looking straight down onto the top surface of the object on a smooth light stone slab, soft shadowless studio illumination',
        enabled: true,
      },
      {
        id: 'oba-05',
        title: 'Rear Three-Quarter Angle',
        text: 'Clean three-quarter rear photograph showing the back geometry, seams, or fasteners of the object on a neutral tabletop, gentle studio fill lighting',
        enabled: true,
      },
    ],
  },
  {
    id: 'object-details',
    name: 'Macro & Material Details',
    description: 'Tight shots for textures, finishes, engravings, and craftsmanship.',
    count: 5,
    prompts: [
      {
        id: 'obd-01',
        title: 'Surface Material Close-Up',
        text: 'Tight macro photograph highlighting the primary surface finish, grain, sheen, and micro-texture of the object, shallow depth of field, raking side light',
        enabled: true,
      },
      {
        id: 'obd-02',
        title: 'Markings & Hardware Detail',
        text: 'Close-up detail shot sharply focused on embossed markings, clasps, buttons, seams, or joints of the object, crisp commercial optics, clean soft lighting',
        enabled: true,
      },
      {
        id: 'obd-03',
        title: 'Edge & Contour Study',
        text: 'Low-angle close-up tracing the beveled edges and silhouette curves of the object against a softly blurred dark backdrop, subtle specular rim highlight',
        enabled: true,
      },
      {
        id: 'obd-04',
        title: 'Angled Specular Reflection',
        text: 'Three-quarter tight product shot tilted slightly to catch clean studio reflections across glossy or metallic surfaces while keeping true material color',
        enabled: true,
      },
      {
        id: 'obd-05',
        title: 'Minimalist Cast Shadow',
        text: 'Artistic product close-up on textured off-white plaster with a crisp diagonal shadow cast across the surface, clean editorial styling',
        enabled: true,
      },
    ],
  },
  {
    id: 'object-context',
    name: 'Scale & In-Use Context',
    description: 'Real-world placement and human-scale cues for natural prompting.',
    count: 5,
    prompts: [
      {
        id: 'obc-01',
        title: 'Held Naturally in Hand',
        text: 'Close-up lifestyle photograph of the object held naturally in a person’s hand to show accurate real-world scale and grip, softly blurred indoor room behind, natural window light',
        enabled: true,
      },
      {
        id: 'obc-02',
        title: 'Wooden Workbench Placement',
        text: 'Environmental still-life photograph of the object resting on a warm worn wooden workbench beside subtle out-of-focus workshop items, authentic daylight from a side window',
        enabled: true,
      },
      {
        id: 'obc-03',
        title: 'Everyday Desk Context',
        text: 'Natural lifestyle shot of the object placed on a tidy modern desk next to a notebook and ceramic mug softly blurred in the background, soft ambient daylight',
        enabled: true,
      },
      {
        id: 'obc-04',
        title: 'Outdoor Natural Surface',
        text: 'Outdoor environmental photograph of the object resting on weathered natural stone with dappled foliage softly blurred behind, crisp open-shade daylight',
        enabled: true,
      },
      {
        id: 'obc-05',
        title: 'Mid-Action Usage Framing',
        text: 'Candid over-the-shoulder lifestyle photograph showing the object actively being placed or handled on a table, authentic motion and natural depth of field',
        enabled: true,
      },
    ],
  },
  {
    id: 'object-lighting',
    name: 'Lighting & Reflections',
    description: 'Diverse studio, sunlight, and colored gel lighting setups.',
    count: 5,
    prompts: [
      {
        id: 'obl-01',
        title: 'Diffused Product Softbox',
        text: 'High-key commercial studio photograph bathed in broad overhead softbox light with smooth gradients and clean soft contact shadow on a matte white sweep',
        enabled: true,
      },
      {
        id: 'obl-02',
        title: 'Dramatic Darkroom Rim',
        text: 'Moody low-key studio photograph on dark slate lit primarily by a crisp backlit rim light carving out the silhouette and edge sheen of the object',
        enabled: true,
      },
      {
        id: 'obl-03',
        title: 'Harsh Midday Sunbeams',
        text: 'Direct sunlight streaming onto the object resting on warm concrete, producing bold geometric shadows and vivid material contrast',
        enabled: true,
      },
      {
        id: 'obl-04',
        title: 'Teal & Amber Split Gels',
        text: 'Editorial studio product shot on dark matte acrylic lit with warm amber gel from the left and cool cyan-teal gel from the right creating rich dual-tone highlights',
        enabled: true,
      },
      {
        id: 'obl-05',
        title: 'Neon Nighttime Spill',
        text: 'Cinematic nighttime still-life photograph resting on a wet urban ledge catching colorful magenta and electric blue neon reflections across the surface',
        enabled: true,
      },
    ],
  },
];
