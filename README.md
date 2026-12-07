# Couchy Companion

A darkroom-inspired, single-page studio for generating consistent character training datasets with Google's Gemini **Nano Banana** image generation models.

Upload a Face reference (and optional Body reference), pick or customize prompts across modular buckets, preview upfront API costs, stream individual frames into a live curation gallery, and export approved images with LoRA-ready `.txt` captions as a sequentially named `.zip` archive.

## Highlights

- **Three Dataset Modes**: Switch cleanly between **Character**, **Outfit** (with optional Vary Models anti-overfitting mode), and **Object** datasets—each with tailored reference anchoring, prompt wrappers, and independent starter prompt buckets.
- **Anchored References**: Every generated frame runs as an isolated API request paired directly with your original uploaded primary (and optional secondary) reference—never chained—to prevent drift.
- **Editable Model & Cost Config**: Supports Nano Banana Fast (`gemini-3.1-flash-lite-image`), Nano Banana 2.1 (`gemini-nano-banana-2.1`), and Nano Banana Pro (`gemini-3-pro-image`) with configurable per-image USD rates in `src/config/models.ts`.
- **Modular Prompt Buckets**: Ships with 100 Character starter prompts, 20 Outfit starter prompts, and 20 Object starter prompts across 4 buckets per mode (default 5 per bucket), with per-bucket counts, total auto-distribution, manual picking, inline editing, and JSON import/export.
- **Live Curation & Graceful Recovery**: Polite 3-worker concurrency with progress tracking, Cancel Remaining, per-card Retry or Swap Prompt on failure, fullscreen Lightbox inspection, editable `.txt` captions, and `.zip` export (`001.png`, `001.txt`, ..., plus optional `manifest.json`).
- **Save Local & Reopen Sets**: Save references, generated images, and `.txt` captions directly to disk under `data/sets/<trigger-word>/` and reopen any character set later to inspect or contribute more frames.
- **Additive Export to Fizgig**: Export approved images and `.txt` captions directly into `FIZGIG_TRAIN_DIR/<trigger_word>/` with automatic sequential numbering (`001`, `002`, ...) so repeated runs append cleanly without overwriting earlier frames.

---

## Quick Start with Docker Compose (Recommended)

Runs on host port **`9989`** as non-root **`1000:1000`**, storing uploaded reference images, saved character sets, and Fizgig training exports on the host.

1. **Create your `.env` file** from the template:
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and set your billing-enabled `GEMINI_API_KEY` and host storage paths:
   ```env
   GEMINI_API_KEY="your-gemini-api-key"
   HOST_UPLOADS_PATH="/path/to/images/uploads"
   HOST_SETS_PATH="/path/to/Couchy-Companion/data/sets"
   FIZGIG_TRAIN_DIR="/opt/baremetal/Fizgig/training_data"
   ```

2. **Ensure the host directories exist and are owned by `1000:1000`**:
   ```bash
   mkdir -p /path/to/images/uploads /path/to/Couchy-Companion/data/sets /opt/baremetal/Fizgig/training_data
   chown -R 1000:1000 /path/to/images/uploads /path/to/Couchy-Companion/data/sets /opt/baremetal/Fizgig/training_data
   ```

3. **Build and launch**:
   ```bash
   docker compose up -d --build
   ```

4. Open **http://localhost:9989** in your browser.

---

## Local Development

Requires **Node.js 22+**.

```bash
cp .env.example .env
# Add your GEMINI_API_KEY to .env

npm install
npm run dev
```

The development server runs on **http://localhost:3000** and stores uploaded reference images in `./uploads` (override via `UPLOAD_DIR`).

### Scripts

- `npm run dev` — Run Express + Vite dev server on port 3000
- `npm run build` — Build frontend assets to `dist/`
- `npm run build:server` — Bundle production Express server to `dist/server.mjs`
- `npm run lint` — Type-check the full codebase (`tsc --noEmit`)

---

## Customizing Models & Pricing

Model IDs, supported output sizes (`1K`, `2K`, `4K`), and per-image estimated USD rates are centralized in `src/config/models.ts` for easy updates.
