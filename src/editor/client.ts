import { convertFileSrc, invoke, isTauri } from "@tauri-apps/api/core";
import type { ArtworkClient } from "./model";
export const artworkClient: ArtworkClient = {
  available: isTauri(),
  importImage: () => invoke("import_artwork"),
  url: (id) => convertFileSrc(id, "artwork"),
};
