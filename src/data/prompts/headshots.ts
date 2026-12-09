import type { PromptItem } from '../../types/dataset';

/**
 * 25 Headshots & Expressions prompts engineered for full 3D LoRA head-angle,
 * gaze, camera-height, expression, and collar/wardrobe diversity.
 */
export const HEADSHOT_PROMPTS: PromptItem[] = [
  {
    id: 'he-01',
    title: 'Neutral Front Studio Portrait',
    text: 'close-up head and shoulders portrait facing straight toward camera, calm neutral expression, wearing a charcoal crewneck t-shirt, soft even studio lighting, plain light gray backdrop',
    enabled: true,
  },
  {
    id: 'he-02',
    title: 'High-Angle Warm Smile',
    text: 'high-angle close-up photographed from above eye level looking upward toward the lens with a warm crinkled-eye smile, wearing a cream ribbed knit sweater, soft indoor daylight',
    enabled: true,
  },
  {
    id: 'he-03',
    title: '45-Degree Left Confident Turn',
    text: 'strong three-quarter view headshot with head and shoulders rotated 45 degrees to the left while glancing back toward camera, composed confident expression, olive utility overshirt, diffused window light',
    enabled: true,
  },
  {
    id: 'he-04',
    title: '45-Degree Right Off-Camera Gaze',
    text: 'three-quarter close-up rotated 45 degrees to the right, contemplative gaze looking well past the right edge of the frame, relaxed jaw, navy linen collared shirt, muted café interior',
    enabled: true,
  },
  {
    id: 'he-05',
    title: 'Pure 90-Degree Left Profile',
    text: 'strict 90-degree left side profile close-up facing left edge of frame, serene neutral expression, crisp nose bridge and jawline silhouette, black mock-neck top, subtle directional key light on plain backdrop',
    enabled: true,
  },
  {
    id: 'he-06',
    title: 'Three-Quarter Laughing Outdoors',
    text: 'three-quarter left close-up caught mid-laugh with head tilted slightly back and eyes crinkled in joy, wearing a rust-colored chunky cardigan, warm afternoon light with softly blurred foliage',
    enabled: true,
  },
  {
    id: 'he-07',
    title: 'Chin Tucked Intense Gaze',
    text: 'tight editorial close-up with chin lowered and head angled slightly left, eyes peering intensely up through brows at the lens, tailored dark wool coat collar, textured slate studio backdrop',
    enabled: true,
  },
  {
    id: 'he-08',
    title: 'Playful Smirk Raised Brow',
    text: 'head and shoulders front portrait with head cocked subtly to one side, playful lopsided smirk and one raised eyebrow, faded denim jacket over white tee, airy sunlit room behind',
    enabled: true,
  },
  {
    id: 'he-09',
    title: 'Steep High-Angle Overhead Look',
    text: 'steep overhead portrait photographed looking down from above as the subject tilts face upward toward camera with an easy relaxed smile, soft heather gray hoodie, bright skylight interior',
    enabled: true,
  },
  {
    id: 'he-10',
    title: 'Three-Quarter Chin on Hand',
    text: 'intimate three-quarter right close-up resting chin lightly on one hand, daydreaming gaze looking off to the left, striped cotton long-sleeve shirt, natural window light at a wooden desk',
    enabled: true,
  },
  {
    id: 'he-11',
    title: 'Leaning In Curious Three-Quarter',
    text: 'dynamic close-up leaning forward at a 30-degree right angle toward camera with a curious slight squint and questioning brow, forest green canvas shirt, crisp daylight studio backdrop',
    enabled: true,
  },
  {
    id: 'he-12',
    title: 'Looking Downward Quiet Focus',
    text: 'three-quarter close-up with head bowed downward and eyes cast down toward the floor in quiet concentration, soft closed lips, oatmeal turtleneck sweater, clean warm interior wall behind',
    enabled: true,
  },
  {
    id: 'he-13',
    title: 'Surprised Wide-Eyed Reaction',
    text: 'expressive front close-up with eyebrows lifted high, eyes widened in genuine surprise and mouth slightly parted, crisp white oxford collar, even natural indoor lighting, uncluttered wall',
    enabled: true,
  },
  {
    id: 'he-14',
    title: 'Three-Quarter Peaceful Eyes Closed',
    text: 'serene three-quarter left close-up with head tilted gently toward the light and eyes peacefully closed, relaxed facial muscles, soft sage pullover, warm morning window sun',
    enabled: true,
  },
  {
    id: 'he-15',
    title: 'Low-Angle Left Profile Looking Up',
    text: 'low-angle left side profile photographed from below chin level with head tilted subtly upward toward open sky, composed assured expression, crisp jawline, tan trench coat collar',
    enabled: true,
  },
  {
    id: 'he-16',
    title: 'Over Right Shoulder Glance',
    text: 'tight portrait with back turned three-quarters away while twisting head back over the right shoulder to meet the lens, subtle knowing smile, dark leather jacket collar, blurred hallway',
    enabled: true,
  },
  {
    id: 'he-17',
    title: 'Sharp Side-Eye Off-Camera',
    text: 'close-up portrait with nose pointed forward while eyes dart sharply toward the right edge of frame in a candid skeptical glance, neutral lips, mustard knit crewneck, muted concrete wall',
    enabled: true,
  },
  {
    id: 'he-18',
    title: 'Three-Quarter Right Chin Lifted',
    text: 'three-quarter right editorial close-up photographed from slightly below with chin lifted proudly, calm detached gaze looking slightly above lens, crisp black blazer lapel, minimalist gallery backdrop',
    enabled: true,
  },
  {
    id: 'he-19',
    title: 'Tight Macro Face Crop',
    text: 'ultra-tight macro editorial close-up framing forehead to chin straight-on, calm direct eye contact, crisp natural skin pores and sharp eye catchlights, ultra-shallow depth of field',
    enabled: true,
  },
  {
    id: 'he-20',
    title: 'Right Profile Looking Downward',
    text: 'clean 90-degree right side profile close-up facing right with chin dipped gently downward in thoughtful stillness, burgundy wool scarf wrapped loosely at neck, soft window sidelight',
    enabled: true,
  },
  {
    id: 'he-21',
    title: 'Low-Angle Stern Off-Camera Gaze',
    text: 'low-angle three-quarter left portrait looking determinedly off-camera to the left with set jaw and focused brow, heavy charcoal canvas jacket, dramatic overcast sky behind',
    enabled: true,
  },
  {
    id: 'he-22',
    title: 'Over Left Shoulder Laughing',
    text: 'unguarded close-up twisting back over the left shoulder mid-laugh with crinkled eyes and open smile, casual chambray shirt, bright late-afternoon park greenery softly blurred behind',
    enabled: true,
  },
  {
    id: 'he-23',
    title: 'Rear Three-Quarter Cheekbone Glance',
    text: 'steep rear three-quarter close-up positioned behind the shoulder showing ear, jawline, and cheek turning slightly toward a sunlit window, quiet pensive mood, cozy timber library interior',
    enabled: true,
  },
  {
    id: 'he-24',
    title: 'Windblown Three-Quarter Coastal',
    text: 'natural outdoor three-quarter right headshot with coastal wind lifting stray strands of hair across cheek, alert fresh gaze looking off-frame, navy knit beanie or windbreaker collar, blurred ocean horizon',
    enabled: true,
  },
  {
    id: 'he-25',
    title: 'Pure 90-Degree Right Profile',
    text: 'strict 90-degree right side profile close-up facing right edge of frame, completely relaxed neutral expression, clear brow, nose, and chin contour, light slate button-up collar, flat studio light',
    enabled: true,
  },
];
