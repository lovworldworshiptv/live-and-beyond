import { useEffect, useState } from "react";

const DB_NAME = "lettflix-music-offline";
const STORE = "songs";
type Entry = { key: string; userId: string; trackId: string; blob: Blob; savedAt: number };
const listeners = new Set<() => void>();
const notify = () => { for (const fn of listeners) fn(); };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") { reject(new Error("Offline storage is not available in this browser.")); return; }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "key" });
        store.createIndex("by_user", "userId", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Could not open offline storage."));
  });
}

function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then((db) => new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const req = run(transaction.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Offline storage request failed."));
    transaction.oncomplete = () => db.close();
    transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error("Offline storage aborted.")); };
  }));
}

const entryKey = (userId: string, trackId: string) => `${userId}:${trackId}`;

/** Saves the audio inside browser storage for in-app offline playback; never exports a file to disk. */
export async function saveOfflineSong(userId: string, trackId: string, url: string): Promise<void> {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Couldn't fetch audio for offline listening.");
  const blob = await res.blob();
  if (!blob.size) throw new Error("The audio file was empty.");
  const entry: Entry = { key: entryKey(userId, trackId), userId, trackId, blob, savedAt: Date.now() };
  await tx("readwrite", (s) => s.put(entry));
  notify();
}

export async function loadOfflineSong(userId: string, trackId: string): Promise<Blob | null> {
  try {
    const row = await tx<Entry | undefined>("readonly", (s) => s.get(entryKey(userId, trackId)));
    return row?.blob ?? null;
  } catch { return null; }
}

export async function removeOfflineSong(userId: string, trackId: string): Promise<void> {
  try {
    await tx("readwrite", (s) => s.delete(entryKey(userId, trackId)));
    notify();
  } catch { /* ignore when storage is unavailable */ }
}

export async function listOfflineSongIds(userId: string): Promise<string[]> {
  try {
    const rows = await tx<Entry[]>("readonly", (s) => s.index("by_user").getAll(userId));
    return rows.sort((a, b) => b.savedAt - a.savedAt).map((r) => r.trackId);
  } catch { return []; }
}

/** Reactive set of song IDs saved for in-app offline playback by this account on this device. */
export function useOfflineSongs(userId: string | null) {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    if (!userId) { setIds([]); return; }
    let active = true;
    const load = () => { void listOfflineSongIds(userId).then((list) => { if (active) setIds(list); }); };
    load();
    listeners.add(load);
    return () => { active = false; listeners.delete(load); };
  }, [userId]);
  return ids;
}