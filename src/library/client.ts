import { convertFileSrc, invoke, isTauri } from "@tauri-apps/api/core";
import type { LibraryClient } from "./types";
export const desktopClient: LibraryClient = {
  available: isTauri(),
  diagnostic: () => invoke("probe_status"),
  beginImport: (folder) => invoke("begin_import", { folder }),
  importNext: () => invoke("import_next"),
  analyze: (id) => invoke("analyze_video", { id }),
  remove: (id) => invoke("remove_video", { id }),
  preview: (id) => convertFileSrc(id, "media"),
  thumbnail: (id) => invoke("thumbnail_video", { id }),
};
