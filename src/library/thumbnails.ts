import type { LibraryClient } from "./types";
export type ThumbnailState = Readonly<{ url?: string; error?: string }>;
const EMPTY: ThumbnailState = {};
type Entry = {
  value: ThumbnailState;
  listeners: Set<() => void>;
  queued: boolean;
  active?: boolean;
  generation: number;
};
/** One decoder per client; only visible consumers queue work. No disk/persisted media. */
export class ThumbnailCache {
  private entries = new Map<string, Entry>();
  private queue: string[] = [];
  private running = false;
  constructor(
    private client: LibraryClient,
    private limit = 96,
  ) {}
  snapshot(id: string): ThumbnailState {
    return this.entries.get(id)?.value ?? EMPTY;
  }
  subscribe(id: string, listener: () => void) {
    let entry = this.entries.get(id);
    if (!entry) {
      entry = {
        value: EMPTY,
        listeners: new Set(),
        queued: false,
        generation: 0,
      };
      this.entries.set(id, entry);
    }
    // insertion order is LRU, refreshed on use
    this.entries.delete(id);
    this.entries.set(id, entry);
    entry.listeners.add(listener);
    this.enqueue(id, entry);
    this.prune();
    return () => {
      entry.listeners.delete(listener);
      if (!entry.listeners.size) {
        this.queue = this.queue.filter((key) => key !== id);
        if (!entry.active) entry.queued = false;
      }
      this.prune();
    };
  }
  retry(id: string) {
    const entry = this.entries.get(id);
    if (!entry?.value.error) return;
    entry.value = EMPTY;
    entry.listeners.forEach((fn) => fn());
    this.enqueue(id, entry);
  }
  failed(id: string) {
    const entry = this.entries.get(id);
    if (!entry?.value.url) return;
    URL.revokeObjectURL(entry.value.url);
    entry.value = {
      error: "Não foi possível exibir a miniatura. Tente novamente.",
    };
    entry.listeners.forEach((fn) => fn());
  }
  forget(id: string) {
    const entry = this.entries.get(id);
    if (!entry) return;
    entry.generation++;
    if (entry.value.url) URL.revokeObjectURL(entry.value.url);
    entry.value = { error: "Vídeo removido da lista." };
    this.queue = this.queue.filter((key) => key !== id);
    entry.queued = false;
    entry.listeners.forEach((fn) => fn());
    if (!entry.listeners.size) this.entries.delete(id);
  }
  private enqueue(id: string, entry: Entry) {
    if (
      !this.client.thumbnail ||
      entry.queued ||
      entry.value.url ||
      entry.value.error
    )
      return;
    entry.queued = true;
    this.queue.push(id);
    void this.pump();
  }
  private prune() {
    for (const [id, entry] of this.entries) {
      if (this.entries.size <= this.limit) break;
      if (entry.listeners.size || entry.queued) continue;
      entry.generation++;
      if (entry.value.url) URL.revokeObjectURL(entry.value.url);
      this.entries.delete(id);
    }
  }
  private async pump() {
    if (this.running) return;
    this.running = true;
    try {
      while (this.queue.length) {
        const id = this.queue.shift()!,
          entry = this.entries.get(id);
        if (!entry?.listeners.size || !entry.queued) continue;
        entry.active = true;
        const generation = entry.generation;
        try {
          const data = await this.client.thumbnail!(id);
          if (generation !== entry.generation) continue;
          if (
            !Array.isArray(data) ||
            !data.length ||
            data.length > 256 * 1024 ||
            !data.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)
          )
            throw new Error("Resposta de miniatura inválida.");
          entry.value = {
            url: URL.createObjectURL(
              new Blob([new Uint8Array(data)], { type: "image/jpeg" }),
            ),
          };
        } catch (error) {
          if (generation === entry.generation)
            entry.value = {
              error: error instanceof Error ? error.message : String(error),
            };
        } finally {
          entry.active = false;
          entry.queued = false;
          entry.listeners.forEach((fn) => fn());
          this.prune();
        }
      }
    } finally {
      this.running = false;
    }
  }
}
const caches = new WeakMap<LibraryClient, ThumbnailCache>();
export function thumbnails(client: LibraryClient) {
  let cache = caches.get(client);
  if (!cache) {
    cache = new ThumbnailCache(client);
    caches.set(client, cache);
  }
  return cache;
}
