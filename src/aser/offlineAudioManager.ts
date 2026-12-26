// Unified 1-Tap Offline Audio Manager for Super Aser (writes directly into all 5 study apps' IndexedDB stores)
import type { SubjectId } from './contract';
import { BACKEND_BASE_URL } from './hubStore';

export interface UnifiedAudioClip {
  subjectId: SubjectId;
  dbName: string;
  key: string;
  label: string;
  staticUrl?: string;
  ttsText: string;
  ttsMode: 'ar-EG-male' | 'ar-EG-rescue' | 'ar-EG' | 'en-US' | 'en-US-male';
  voiceVariant: 'Orus' | 'Charon';
}

export interface OfflineAudioSubjectStatus {
  subjectId: SubjectId;
  saved: number;
  total: number;
  failed: number;
}

export interface OfflineAudioProgress {
  saved: number;
  total: number;
  failed: number;
  failedLabels: string[];
  currentLabel: string;
  bySubject: Record<SubjectId, OfflineAudioSubjectStatus>;
}

const STORE_NAME = 'clips';
const dbCache = new Map<string, Promise<IDBDatabase>>();

function openSubjectDb(dbName: string): Promise<IDBDatabase> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  const existing = dbCache.get(dbName);
  if (existing) return existing;

  const p = new Promise<IDBDatabase>((resolve, reject) => {
    const req = window.indexedDB.open(dbName, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbCache.delete(dbName);
      reject(req.error ?? new Error(`Failed to open ${dbName}`));
    };
  });
  dbCache.set(dbName, p);
  return p;
}

async function listKeysInDb(dbName: string): Promise<Set<string>> {
  try {
    const db = await openSubjectDb(dbName);
    return await new Promise<Set<string>>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAllKeys();
      req.onsuccess = () => resolve(new Set((req.result ?? []).map(String)));
      req.onerror = () => resolve(new Set());
    });
  } catch {
    return new Set();
  }
}

async function putClipInDb(dbName: string, key: string, blob: Blob): Promise<void> {
  if (!key || !blob || blob.size <= 256) return;
  let data: ArrayBuffer | null = null;
  try {
    data = await blob.arrayBuffer();
  } catch {
    data = null;
  }
  const contentType =
    blob.type && blob.type !== 'application/octet-stream' ? blob.type : 'audio/mp4';
  const normalizedBlob = data ? new Blob([data], { type: contentType }) : blob;
  const db = await openSubjectDb(dbName);
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put({
      key,
      data,
      blob: normalizedBlob,
      contentType,
      savedAt: Date.now(),
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB put failed'));
  });
}

export async function clearAllOfflineAudio(manifest: UnifiedAudioClip[]): Promise<void> {
  const dbs = Array.from(new Set(manifest.map((m) => m.dbName)));
  for (const dbName of dbs) {
    try {
      const db = await openSubjectDb(dbName);
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      /* ignore */
    }
  }
}

let cachedManifest: UnifiedAudioClip[] | null = null;

export async function loadUnifiedAudioManifest(): Promise<UnifiedAudioClip[]> {
  if (cachedManifest) return cachedManifest;
  const baseUrl = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
  const res = await fetch(`${baseUrl}offline-audio-manifest.json`);
  if (!res.ok) throw new Error(`Manifest HTTP ${res.status}`);
  const data = (await res.json()) as UnifiedAudioClip[];
  cachedManifest = Array.isArray(data) ? data : [];
  return cachedManifest;
}

function emptyBySubject(): Record<SubjectId, OfflineAudioSubjectStatus> {
  return {
    arabic: { subjectId: 'arabic', saved: 0, total: 0, failed: 0 },
    social: { subjectId: 'social', saved: 0, total: 0, failed: 0 },
    english: { subjectId: 'english', saved: 0, total: 0, failed: 0 },
    math: { subjectId: 'math', saved: 0, total: 0, failed: 0 },
    science: { subjectId: 'science', saved: 0, total: 0, failed: 0 },
  };
}

export async function inspectOfflineAudioStatus(
  manifest: UnifiedAudioClip[],
): Promise<OfflineAudioProgress> {
  const uniqueDbs = Array.from(new Set(manifest.map((m) => m.dbName)));
  const dbKeyMap = new Map<string, Set<string>>();
  await Promise.all(
    uniqueDbs.map(async (dbName) => {
      dbKeyMap.set(dbName, await listKeysInDb(dbName));
    }),
  );

  const bySubject = emptyBySubject();
  let saved = 0;

  for (const item of manifest) {
    bySubject[item.subjectId].total += 1;
    const keys = dbKeyMap.get(item.dbName);
    if (keys?.has(item.key)) {
      saved += 1;
      bySubject[item.subjectId].saved += 1;
    }
  }

  return {
    saved,
    total: manifest.length,
    failed: 0,
    failedLabels: [],
    currentLabel: '',
    bySubject,
  };
}

async function fetchClipWithRetry(item: UnifiedAudioClip, signal?: AbortSignal): Promise<Blob | null> {
  // 1. Try pre-generated static .m4a file first (instant ~0.2s)
  if (item.staticUrl) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      try {
        const res = await fetch(item.staticUrl, { signal });
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (
          res.ok &&
          (ct.startsWith('audio/') || ct.includes('mp4') || ct.includes('mpeg') || ct.includes('octet-stream'))
        ) {
          const blob = await res.blob();
          if (blob.size > 512) return blob;
        }
      } catch (err) {
        if (signal?.aborted) throw err;
      }
    }
  }

  // 2. Fallback / Primary for dynamic scripts: parallel-chunked /api/tts with 2x retry
  if (item.ttsText && item.ttsText.trim()) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      const ac = new AbortController();
      const timer = window.setTimeout(() => ac.abort(), 95000);
      const onOuterAbort = () => ac.abort();
      signal?.addEventListener('abort', onOuterAbort, { once: true });
      try {
        const res = await fetch(`${BACKEND_BASE_URL}/api/tts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: item.ttsText.trim(),
            mode: item.ttsMode || 'ar-EG-male',
            voiceVariant: item.voiceVariant || 'Orus',
            voiceName: item.voiceVariant || 'Orus',
          }),
          signal: ac.signal,
        });
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (res.ok && ct.startsWith('audio/')) {
          const blob = await res.blob();
          if (blob.size > 512) return blob;
        }
      } catch (err) {
        if (signal?.aborted) throw err;
      } finally {
        window.clearTimeout(timer);
        signal?.removeEventListener('abort', onOuterAbort);
      }
      if (attempt < 2) {
        await new Promise((r) => window.setTimeout(r, 1200));
      }
    }
  }

  return null;
}

export async function downloadAllOfflineAudio(
  manifest: UnifiedAudioClip[],
  onProgress: (p: OfflineAudioProgress) => void,
  signal?: AbortSignal,
): Promise<OfflineAudioProgress> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      await navigator.storage.persist();
    }
  } catch {
    /* ignore */
  }

  const uniqueDbs = Array.from(new Set(manifest.map((m) => m.dbName)));
  const dbKeyMap = new Map<string, Set<string>>();
  await Promise.all(
    uniqueDbs.map(async (dbName) => {
      dbKeyMap.set(dbName, await listKeysInDb(dbName));
    }),
  );

  const bySubject = emptyBySubject();
  let saved = 0;
  let failed = 0;
  const failedLabels: string[] = [];
  const pendingStatic: UnifiedAudioClip[] = [];
  const pendingTts: UnifiedAudioClip[] = [];

  for (const item of manifest) {
    bySubject[item.subjectId].total += 1;
    if (dbKeyMap.get(item.dbName)?.has(item.key)) {
      saved += 1;
      bySubject[item.subjectId].saved += 1;
    } else if (item.staticUrl) {
      pendingStatic.push(item);
    } else {
      pendingTts.push(item);
    }
  }

  const emit = (currentLabel: string) => {
    onProgress({
      saved,
      total: manifest.length,
      failed,
      failedLabels: [...failedLabels],
      currentLabel,
      bySubject: {
        arabic: { ...bySubject.arabic },
        social: { ...bySubject.social },
        english: { ...bySubject.english },
        math: { ...bySubject.math },
        science: { ...bySubject.science },
      },
    });
  };

  emit(pendingStatic[0]?.label ?? pendingTts[0]?.label ?? '');

  // Phase 1: Download all static .m4a files fast (4 at a time!)
  for (let i = 0; i < pendingStatic.length; i += 4) {
    if (signal?.aborted) break;
    const batch = pendingStatic.slice(i, i + 4);
    emit(batch[0].label);
    await Promise.all(
      batch.map(async (item) => {
        if (signal?.aborted) return;
        try {
          const blob = await fetchClipWithRetry(item, signal);
          if (blob) {
            await putClipInDb(item.dbName, item.key, blob);
            saved += 1;
            bySubject[item.subjectId].saved += 1;
          } else {
            failed += 1;
            bySubject[item.subjectId].failed += 1;
            failedLabels.push(item.label);
          }
        } catch {
          if (!signal?.aborted) {
            failed += 1;
            bySubject[item.subjectId].failed += 1;
            failedLabels.push(item.label);
          }
        }
        emit(item.label);
      }),
    );
  }

  // Phase 2: Download dynamic TTS clips (2 at a time to stay fast without rate-limiting Vercel/Gemini)
  for (let i = 0; i < pendingTts.length; i += 2) {
    if (signal?.aborted) break;
    const batch = pendingTts.slice(i, i + 2);
    emit(batch[0].label);
    await Promise.all(
      batch.map(async (item) => {
        if (signal?.aborted) return;
        try {
          const blob = await fetchClipWithRetry(item, signal);
          if (blob) {
            await putClipInDb(item.dbName, item.key, blob);
            saved += 1;
            bySubject[item.subjectId].saved += 1;
          } else {
            failed += 1;
            bySubject[item.subjectId].failed += 1;
            failedLabels.push(item.label);
          }
        } catch {
          if (!signal?.aborted) {
            failed += 1;
            bySubject[item.subjectId].failed += 1;
            failedLabels.push(item.label);
          }
        }
        emit(item.label);
      }),
    );
  }

  const finalState: OfflineAudioProgress = {
    saved,
    total: manifest.length,
    failed,
    failedLabels,
    currentLabel: '',
    bySubject,
  };
  onProgress(finalState);
  return finalState;
}
