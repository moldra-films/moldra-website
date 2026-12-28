import { useEffect } from "react";

// Last state known to be on the server, per endpoint: item key -> serialized item.
const baselines = new Map<string, Map<any, string>>();
// One request at a time per endpoint, so changes arrive in order.
const queues = new Map<string, Promise<unknown>>();

const keyOf = (item: any) => (typeof item === "string" ? item : item.id);
const snapshot = (items: any[]) => new Map(items.map((item) => [keyOf(item), JSON.stringify(item)]));

export function markSynced(url: string, items: any[]) {
  baselines.set(url, snapshot(items));
}

export function forgetSynced(url: string) {
  baselines.delete(url);
}

/** For items removed through a dedicated request. */
export function forgetItem(url: string, key: any) {
  baselines.get(url)?.delete(key);
}

/** Sends only new/edited items and removed ids, so tabs do not overwrite each other. */
export function syncChanges(url: string, items: any[]) {
  const base = baselines.get(url);
  if (!base) return; // never loaded: write nothing

  const next = snapshot(items);
  const upsert = items.filter((item) => base.get(keyOf(item)) !== next.get(keyOf(item)));
  const remove = Array.from(base.keys()).filter((key) => !next.has(key));
  if (upsert.length === 0 && remove.length === 0) return;
  baselines.set(url, next);

  const request = (queues.get(url) || Promise.resolve()).then(async () => {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ upsert, delete: remove }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      console.error(`Error saving ${url}:`, err);
      // Mark as still pending so the next change sends them again.
      const current = baselines.get(url);
      upsert.forEach((item) => current?.set(keyOf(item), ""));
      remove.forEach((key) => current?.set(key, base.get(key) as string));
    }
  });
  queues.set(url, request);
}

export function useSyncedSave(url: string, items: any[], isLoaded: boolean) {
  useEffect(() => {
    if (isLoaded) syncChanges(url, items);
  }, [url, items, isLoaded]);
}
