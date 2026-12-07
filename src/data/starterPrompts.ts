import type { PromptBucket } from '../types/dataset';

/**
 * Balanced 40-prompt starter library across 4 modular LoRA training buckets
 * (10 prompts per bucket). Prompts focus strictly on framing, pose, expression,
 * wardrobe variety, and lighting so auto-captions stay clean and training-ready.
 */
export const STARTER_PROMPT_BUCKETS: PromptBucket[] = [
  {
    id: 'headshots-expressions',
    name: 'Headshots & Expressions',
    description: 'Close-ups and varied facial expressions for core likeness.',
    count: 5,
    prompts: [
      {
        id: 'he-01',
        title: 'Neutral Front Studio Portrait',
        text: 'close-up head and shoulders portrait facing directly toward camera, calm neutral expression, relaxed posture, soft even studio lighting, plain light gray backdrop',
        enabled: true,
      },
      {
        id: 'he-02',
        title: 'Warm Natural Smile',
        text: 'tight portrait headshot, genuine warm smile showing subtle crinkles around the eyes, slight head tilt, shallow depth of field, soft indoor daylight',
        enabled: true,
      },
      {
        id: 'he-03',
        title: 'Three-Quarter Left Angle',
        text: 'three-quarter view headshot turned slightly to the left, eyes looking toward camera, composed confident expression, soft diffused window light, understated neutral interior',
        enabled: true,
      },
      {
        id: 'he-04',
        title: 'Three-Quarter Right Contemplative',
        text: 'three-quarter angle portrait turned to the right, thoughtful gaze slightly off-camera, relaxed jaw, gentle natural shadows across cheek, muted café background',
        enabled: true,
      },
      {
        id: 'he-05',
        title: 'Clean Side Profile',
        text: 'crisp 90-degree side profile close-up, serene expression, clear jawline and facial silhouette, subtle directional key light, uncluttered muted background',
        enabled: true,
      },
      {
        id: 'he-06',
        title: 'Bright Laughing Close-Up',
        text: 'close-up portrait mid-laugh, open joyful expression, natural head movement, casual knit sweater, warm outdoor afternoon ambiance with softly blurred foliage',
        enabled: true,
      },
      {
        id: 'he-07',
        title: 'Focused Serious Gaze',
        text: 'tight editorial headshot, focused intense expression with eyebrows slightly knit, direct eye contact, crisp catchlights, textured slate studio backdrop',
        enabled: true,
      },
      {
        id: 'he-08',
        title: 'Playful Raised Eyebrow',
        text: 'head and shoulders portrait, playful smirk with one eyebrow slightly raised, casual crew-neck t-shirt, bright airy room background softly out of focus',
        enabled: true,
      },
      {
        id: 'he-09',
        title: 'Slightly Elevated Camera Angle',
        text: 'portrait photographed from a slightly high angle looking gently up at the camera, approachable relaxed smile, soft overhead skylight, minimalist apartment backdrop',
        enabled: true,
      },
      {
        id: 'he-10',
        title: 'Resting Chin on Hand',
        text: 'intimate close-up resting chin lightly on one hand, relaxed daydreaming expression, eyes looking past the lens, natural window daylight on a quiet desk setting',
        enabled: true,
      },
    ],
  },
  {
    id: 'body-poses',
    name: 'Body & Poses',
    description: 'Medium, three-quarter, and full-body stances for proportions.',
    count: 5,
    prompts: [
      {
        id: 'bp-01',
        title: 'Full-Body Relaxed Standing',
        text: 'full-body standing shot from head to toe, natural relaxed stance with weight shifted to one leg, hands resting loosely at sides, wearing casual jeans and structured jacket, clean urban sidewalk',
        enabled: true,
      },
      {
        id: 'bp-02',
        title: 'Medium Arms Crossed',
        text: 'waist-up medium shot, arms loosely crossed in a relaxed confident stance, angled shoulders facing camera, tailored overshirt, modern studio loft background',
        enabled: true,
      },
      {
        id: 'bp-03',
        title: 'Seated Casual Chair Pose',
        text: 'three-quarter shot seated comfortably on a wooden chair leaning slightly forward with elbows resting on knees, relaxed friendly expression, sunlit living room interior',
        enabled: true,
      },
      {
        id: 'bp-04',
        title: 'Leaning Against Wall',
        text: 'full-length portrait leaning casually with one shoulder against a textured brick wall, one knee slightly bent, hands tucked in jacket pockets, overcast street daylight',
        enabled: true,
      },
      {
        id: 'bp-05',
        title: 'Over-the-Shoulder Glance',
        text: 'medium three-quarter shot turned mostly away from camera while glancing back over the shoulder toward the lens, soft enigmatic expression, minimalist concrete corridor',
        enabled: true,
      },
      {
        id: 'bp-06',
        title: 'Full-Body Side Stance',
        text: 'full-body view standing in three-quarter side stance, crisp silhouette showing natural posture and proportions, simple monochrome outfit, clean studio sweep background',
        enabled: true,
      },
      {
        id: 'bp-07',
        title: 'Hands in Pockets Medium',
        text: 'knee-up three-quarter portrait standing upright with both hands tucked casually into trouser pockets, approachable half-smile, soft city park pathway behind',
        enabled: true,
      },
      {
        id: 'bp-08',
        title: 'Sitting on Outdoor Steps',
        text: 'full-body seated pose on wide stone steps, one leg extended and one bent, relaxed natural posture, casual layered streetwear, soft afternoon shade',
        enabled: true,
      },
      {
        id: 'bp-09',
        title: 'Low-Angle Heroic Full Body',
        text: 'full-body shot framed from a slightly low camera angle, confident open stance facing three-quarters toward camera, crisp jacket silhouette, clean sky and modern architecture',
        enabled: true,
      },
      {
        id: 'bp-10',
        title: 'Seated Countertop Medium',
        text: 'medium shot perched casually on a café stool resting one forearm on the wooden counter, warm attentive expression, cozy minimalist coffee shop background',
        enabled: true,
      },
    ],
  },
  {
    id: 'candid-movement',
    name: 'Candid Movement',
    description: 'Natural motion and everyday unposed activity for realism.',
    count: 5,
    prompts: [
      {
        id: 'cm-01',
        title: 'Mid-Stride City Walk',
        text: 'candid three-quarter shot captured mid-stride walking along a sunlit crosswalk, natural arm swing, relaxed expression glancing ahead, shallow depth of field city street',
        enabled: true,
      },
      {
        id: 'cm-02',
        title: 'Holding Warm Coffee Cup',
        text: 'candid waist-up shot holding a ceramic coffee cup with both hands near chest, looking slightly aside with a soft relaxed smile, quiet morning café window light',
        enabled: true,
      },
      {
        id: 'cm-03',
        title: 'Adjusting Collar or Sleeve',
        text: 'unposed medium portrait adjusting the cuff of a casual jacket sleeve, eyes looking slightly downward in concentration, crisp natural street photography aesthetic',
        enabled: true,
      },
      {
        id: 'cm-04',
        title: 'Turning Head Mid-Motion',
        text: 'spontaneous close-up turning head toward the camera mid-conversation, subtle wind in hair, candid unguarded expression, blurred coastal boardwalk background',
        enabled: true,
      },
      {
        id: 'cm-05',
        title: 'Reading a Paperback Book',
        text: 'candid medium shot seated by a window holding an open paperback book, absorbed peaceful expression, soft natural sidelight, cozy bookshelf interior',
        enabled: true,
      },
      {
        id: 'cm-06',
        title: 'Checking Phone on Bench',
        text: 'relaxed candid three-quarter view sitting on a park bench glancing down at a smartphone with a faint amused smile, dappled sunlight through trees',
        enabled: true,
      },
      {
        id: 'cm-07',
        title: 'Carrying Canvas Tote Bag',
        text: 'full-body candid street shot walking past storefronts carrying a simple canvas tote over one shoulder, natural unhurried pace, crisp overcast daylight',
        enabled: true,
      },
      {
        id: 'cm-08',
        title: 'Brushing Hair Back',
        text: 'candid head and shoulders shot reaching one hand up to brush hair gently away from the face, relaxed natural gaze, warm late-afternoon breeze outdoors',
        enabled: true,
      },
      {
        id: 'cm-09',
        title: 'Conversing with Gesture',
        text: 'candid medium shot mid-sentence with one hand raised naturally in a light conversational gesture, animated engaging expression, soft-focus dinner table environment',
        enabled: true,
      },
      {
        id: 'cm-10',
        title: 'Looking Out Window',
        text: 'quiet candid side-three-quarter view standing beside a tall glass window looking out at the street below, thoughtful calm demeanor, soft natural daylight',
        enabled: true,
      },
    ],
  },
  {
    id: 'lighting',
    name: 'Lighting',
    description: 'Diverse lighting setups so the model generalizes across scenes.',
    count: 5,
    prompts: [
      {
        id: 'lt-01',
        title: 'Golden Hour Backlight',
        text: 'medium close-up bathed in warm golden hour sunlight from behind, glowing rim light along hair and shoulders, soft lens warmth, open meadow at sunset',
        enabled: true,
      },
      {
        id: 'lt-02',
        title: 'Dramatic Rembrandt Studio',
        text: 'classic Rembrandt studio portrait with single directional key light creating a soft triangle of light on the shadowed cheek, deep charcoal studio backdrop',
        enabled: true,
      },
      {
        id: 'lt-03',
        title: 'Cool Overcast Outdoor',
        text: 'crisp head and shoulders portrait under soft overcast sky, completely even shadowless skin illumination, true-to-life neutral color tones, quiet urban plaza',
        enabled: true,
      },
      {
        id: 'lt-04',
        title: 'Window Venetian Shadows',
        text: 'editorial medium portrait beside a sunlit window casting soft diagonal architectural light and shadow patterns across face and shoulders, calm interior',
        enabled: true,
      },
      {
        id: 'lt-05',
        title: 'Evening Neon Street Glow',
        text: 'nighttime candid waist-up portrait illuminated by soft warm tungsten shopfront glow on one side and cool blue twilight ambient fill on the other, bokeh city lights',
        enabled: true,
      },
      {
        id: 'lt-06',
        title: 'High-Key Bright Studio',
        text: 'clean high-key commercial headshot, bright airy wraparound softbox lighting, minimal soft shadows, crisp white studio cyclorama background',
        enabled: true,
      },
      {
        id: 'lt-07',
        title: 'Moody Low-Key Rim Light',
        text: 'dramatic low-key darkroom portrait, subtle edge rim lighting tracing cheekbone and silhouette against a deep matte black studio backdrop',
        enabled: true,
      },
      {
        id: 'lt-08',
        title: 'Warm Indoor Lamp Glow',
        text: 'intimate evening medium portrait lit by a nearby warm table lamp, cozy amber highlights and soft rich shadows, quiet living room at dusk',
        enabled: true,
      },
      {
        id: 'lt-09',
        title: 'Dappled Forest Sunbeams',
        text: 'medium outdoor portrait standing beneath leafy canopy with delicate dappled patches of natural sunlight across shoulders and hair, organic green bokeh',
        enabled: true,
      },
      {
        id: 'lt-10',
        title: 'Blue Hour Twilight Exterior',
        text: 'three-quarter outdoor portrait during serene blue hour just after sunset, cool atmospheric twilight balanced by faint warm streetlamp highlights',
        enabled: true,
      },
    ],
  },
];
