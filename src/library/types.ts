export type Metadata = {
  duration: number;
  width: number;
  height: number;
  aspect_ratio: number;
  orientation: string;
  fps: number | null;
  codec: string;
  size: number;
  has_audio: boolean;
  rotation: number;
};
export type MediaEntry = {
  id: string;
  name: string;
  folder: string;
  size: number;
};
export type Item = MediaEntry & {
  status: "pending" | "analyzing" | "ready" | "error";
  metadata?: Metadata;
  error?: string;
};
export type Diagnostic = { available: boolean; message: string };
export type ImportBatch = {
  entries: MediaEntry[];
  errors: { name: string; error: string }[];
  duplicates: number;
  skipped: number;
  done: boolean;
};
export interface LibraryClient {
  available: boolean;
  diagnostic(): Promise<Diagnostic>;
  beginImport(folder: boolean): Promise<boolean>;
  importNext(): Promise<ImportBatch>;
  analyze(id: string): Promise<Metadata>;
  remove(id: string): Promise<void>;
  preview(id: string): string;
  thumbnail?(id: string): Promise<number[]>;
}
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
export function mergeEntries(items: Item[], entries: MediaEntry[]): Item[] {
  const seen = new Set(items.map((item) => item.id));
  return [
    ...items,
    ...entries
      .filter((entry) => {
        if (seen.has(entry.id)) return false;
        seen.add(entry.id);
        return true;
      })
      .map((entry) => ({ ...entry, status: "pending" as const })),
  ];
}
export const formatSize = (n: number) =>
  n < 1024 * 1024
    ? `${(n / 1024).toFixed(1)} KiB`
    : `${(n / (1024 * 1024)).toFixed(1)} MiB`;
export const formatDuration = (n: number) =>
  `${Math.floor(n / 60)}:${Math.floor(n % 60)
    .toString()
    .padStart(2, "0")}`;
