import type {
  DatasetMode,
  ExportSettings,
  GalleryItem,
  GenerationSettings,
  PromptBucket,
  ReferenceImage,
  SamplingMode,
} from '../types/dataset';

const LS_KEY = 'couchy-companion:config:v1';
const DB_NAME = 'couchy-companion-session';
const DB_VERSION = 1;
const STORE_NAME = 'media';

export interface PersistedConfigState {
  settings: GenerationSettings;
  buckets?: PromptBucket[];
  bucketsByMode?: Partial<Record<DatasetMode, PromptBucket[]>>;
  samplingMode: SamplingMode;
  totalTargetCount: number;
  exportSettings: ExportSettings;
  activeSetSlug?: string | null;
  starterPromptsVersion?: number;
}

export interface PersistedMediaState {
  faceRef: ReferenceImage | null;
  bodyRef: ReferenceImage | null;
  gallery: GalleryItem[];
  failedPromptIds?: string[];
}

export function saveConfigState(config: PersistedConfigState): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts.
  }
}

export function loadConfigState(): Partial<PersistedConfigState> | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<PersistedConfigState>;
  } catch {
    return null;
  }
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveMediaState(media: PersistedMediaState): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(media, 'current');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Keep app functional even if IndexedDB is disabled in private mode.
  }
}

export async function loadMediaState(): Promise<PersistedMediaState | null> {
  try {
    const db = await openMediaDb();
    const result = await new Promise<PersistedMediaState | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get('current');
      req.onsuccess = () => resolve((req.result as PersistedMediaState) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function clearMediaState(): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete('current');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // No-op if unavailable.
  }
}
