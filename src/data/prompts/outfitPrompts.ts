import type { PromptBucket } from '../../types/dataset';

/**
 * Starter prompt buckets for Outfit LoRA training (4 buckets × 5 prompts = 20).
 */
export const OUTFIT_STARTER_BUCKETS: PromptBucket[] = [
  {
    id: 'outfit-angles',
    name: 'Full-Body & Angles',
    description: 'Front, side, rear, and seated views to lock garment silhouette.',
    count: 5,
    prompts: [
      {
        id: 'oa-01',
        title: 'Front Standing Lookbook',
        text: 'Full-body fashion lookbook photograph standing straight facing the camera, relaxed arms showing full silhouette and hemline of the outfit, clean studio backdrop, even soft lighting',
        enabled: true,
      },
      {
        id: 'oa-02',
        title: 'Three-Quarter Angle Turn',
        text: 'Full-body three-quarter view standing slightly angled away from camera, weight shifted onto one hip to display garment drape and side tailoring, crisp natural daylight',
        enabled: true,
      },
      {
        id: 'oa-03',
        title: 'Rear View Showcase',
        text: 'Full-body rear photograph looking slightly over one shoulder, clearly showing the back construction, seams, and fit of the outfit, clean minimalist architectural backdrop',
        enabled: true,
      },
      {
        id: 'oa-04',
        title: 'Side Profile Silhouette',
        text: 'Full-body side profile photograph capturing the garment volume, sleeve shape, and layered proportions from the side, quiet urban sidewalk background, soft afternoon light',
        enabled: true,
      },
      {
        id: 'oa-05',
        title: 'Seated Fit & Drape',
        text: 'Three-quarter shot seated casually on a wooden stool, showing how the outfit folds, creases, and drapes naturally while sitting, soft window light',
        enabled: true,
      },
    ],
  },
  {
    id: 'outfit-details',
    name: 'Details & Fabric',
    description: 'Closer framing for collars, closures, prints, and material weave.',
    count: 5,
    prompts: [
      {
        id: 'od-01',
        title: 'Collar & Upper Torso Close-Up',
        text: 'Chest-up editorial close-up focusing on the neckline, collar structure, shoulder seams, and upper front texture of the outfit, sharp focus on fabric weave, soft studio light',
        enabled: true,
      },
      {
        id: 'od-02',
        title: 'Sleeve & Cuff Detail',
        text: 'Medium close-up from waist up with one hand resting near the opposite forearm, highlighting sleeve tailoring, cuff finish, and fabric weight, shallow depth of field',
        enabled: true,
      },
      {
        id: 'od-03',
        title: 'Waistline & Hardware Focus',
        text: 'Mid-section medium shot showing waistline fit, pockets, belt, buttons, or zipper details cleanly in focus, neutral indoor light',
        enabled: true,
      },
      {
        id: 'od-04',
        title: 'Lower Garment & Hemline',
        text: 'Waist-down fashion photograph highlighting lower garment cut, drape, pleats, and hem movement above footwear, clean concrete floor',
        enabled: true,
      },
      {
        id: 'od-05',
        title: 'Macro Texture & Stitching',
        text: 'Tight angled close-up across the torso highlighting fabric texture, stitching lines, print alignment, and natural folds, crisp directional side light',
        enabled: true,
      },
    ],
  },
  {
    id: 'outfit-motion',
    name: 'Motion & Everyday Wear',
    description: 'Natural movement and candid scenes to prevent stiff mannequin overfitting.',
    count: 5,
    prompts: [
      {
        id: 'om-01',
        title: 'Mid-Stride Street Walk',
        text: 'Full-body street-style photograph walking briskly across a city crosswalk, fabric swinging naturally with forward motion, crisp daylight, shallow depth of field',
        enabled: true,
      },
      {
        id: 'om-02',
        title: 'Casual Cafe Pause',
        text: 'Medium three-quarter candid shot standing beside an outdoor cafe table holding a coffee cup, relaxed posture showing everyday wearability of the outfit, warm morning light',
        enabled: true,
      },
      {
        id: 'om-03',
        title: 'Hands in Pockets Lean',
        text: 'Three-quarter casual shot leaning loosely against a weathered plaster wall with hands tucked near pockets, natural fabric bunching and authentic creases, soft overcast light',
        enabled: true,
      },
      {
        id: 'om-04',
        title: 'Wind-Caught Fabric Movement',
        text: 'Full-body outdoor editorial shot on an open terrace as a gentle breeze lifts the edges of the outfit, dynamic natural motion, crisp late-afternoon sky',
        enabled: true,
      },
      {
        id: 'om-05',
        title: 'Ascending Steps Candid',
        text: 'Three-quarter candid photograph stepping up broad stone stairs seen from a slight low angle, showcasing garment flexibility and natural stride, soft urban daylight',
        enabled: true,
      },
    ],
  },
  {
    id: 'outfit-lighting',
    name: 'Lighting & Mood',
    description: 'Varied natural, studio, and colored lighting for color constancy.',
    count: 5,
    prompts: [
      {
        id: 'ol-01',
        title: 'Soft Overcast Daylight',
        text: 'Three-quarter outdoor portrait in even overcast daylight showing true fabric colors without harsh shadows, quiet park pathway background',
        enabled: true,
      },
      {
        id: 'ol-02',
        title: 'Golden Hour Rim Light',
        text: 'Full-body photograph backlit by warm golden-hour sunlight outlining the silhouette and catching surface fibers of the outfit, soft cinematic flare',
        enabled: true,
      },
      {
        id: 'ol-03',
        title: 'Crisp Studio Softbox',
        text: 'Clean commercial studio photograph lit with a large softbox key and subtle rim light, crisp material definition against a seamless neutral backdrop',
        enabled: true,
      },
      {
        id: 'ol-04',
        title: 'Cyan & Magenta Split Gels',
        text: 'Editorial fashion photograph in a dark studio lit with electric cyan gel from the left and rich magenta gel from the right across the fabric folds, crisp specular sheen',
        enabled: true,
      },
      {
        id: 'ol-05',
        title: 'Warm Indoor Tungsten',
        text: 'Medium three-quarter shot inside a warm wood-paneled gallery lit by soft amber tungsten lamps, cozy evening atmosphere preserving garment detail',
        enabled: true,
      },
    ],
  },
];
