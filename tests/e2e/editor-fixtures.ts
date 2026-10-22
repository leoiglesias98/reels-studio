import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "@playwright/test";
export function syntheticFiles(extraShapes = false) {
  const dir = mkdtempSync(join(tmpdir(), "reels-editor-synthetic-"));
  const make = (name: string, size: string) => {
    const png = join(dir, `${name}.png`);
    const webm = join(dir, `${name}.webm`);
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-y",
      "-f",
      "lavfi",
      "-i",
      `color=c=red:s=${size},format=rgb24,drawbox=x=iw/2:y=0:w=iw/2:h=ih/2:color=lime:t=fill,drawbox=x=0:y=ih/2:w=iw/2:h=ih/2:color=blue:t=fill,drawbox=x=iw/2:y=ih/2:w=iw/2:h=ih/2:color=yellow:t=fill`,
      "-frames:v",
      "1",
      "-threads",
      "1",
      png,
    ]);
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-y",
      "-loop",
      "1",
      "-i",
      png,
      "-t",
      "2",
      "-c:v",
      "libvpx",
      "-b:v",
      "300k",
      "-pix_fmt",
      "yuv420p",
      "-threads",
      "1",
      webm,
    ]);
    return { png, webm };
  };
  const landscape = make("landscape", "160x90");
  const portrait = make("portrait", "90x160");
  const square = extraShapes ? make("square", "128x128") : undefined;
  const unusual = extraShapes ? make("unusual", "208x64") : undefined;
  const logo = join(dir, "logo.png");
  execFileSync("ffmpeg", [
    "-v",
    "error",
    "-y",
    "-f",
    "lavfi",
    "-i",
    "color=c=magenta:s=40x20,format=rgb24",
    "-frames:v",
    "1",
    "-threads",
    "1",
    logo,
  ]);
  return {
    dir,
    landscape,
    portrait,
    square,
    unusual,
    logo,
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
}
export async function mockEditorDesktop(
  page: Page,
  files: ReturnType<typeof syntheticFiles>,
) {
  let mediaRequests = 0;
  await page.route("http://media.localhost/**", async (route) => {
    mediaRequests++;
    const id = new URL(route.request().url()).pathname.slice(1);
    if (id === "3") {
      await route.fulfill({ status: 404, body: "" });
      return;
    }
    const bytes = readFileSync(
      Number(id) % 2 === 1 ? files.landscape.webm : files.portrait.webm,
    );
    const start = Number(
      route
        .request()
        .headers()
        .range?.match(/bytes=(\d+)-/)?.[1] ?? 0,
    );
    await route.fulfill({
      status: 206,
      contentType: "video/webm",
      headers: {
        "Access-Control-Allow-Origin": "http://127.0.0.1:1420",
        "Accept-Ranges": "bytes",
        "Content-Range": `bytes ${start}-${bytes.length - 1}/${bytes.length}`,
      },
      body: bytes.subarray(start),
    });
  });
  await page.route("http://artwork.localhost/**", (route) =>
    route.fulfill({
      contentType: "image/png",
      headers: { "Access-Control-Allow-Origin": "http://127.0.0.1:1420" },
      body: readFileSync(files.logo),
    }),
  );
  await page.addInitScript(() => {
    // Match the event plugin cleanup contract too (StrictMode / component disposal).
    Object.defineProperty(window, "__TAURI_EVENT_PLUGIN_INTERNALS__", {
      value: { unregisterListener: () => {} },
    });
    Object.defineProperty(window, "isTauri", { value: true });
    Object.defineProperty(window, "__TAURI_INTERNALS__", {
      value: {
        metadata: {
          currentWindow: { label: "main" },
          currentWebview: { label: "main" },
        },
        transformCallback: () => 1,
        unregisterCallback: () => {},
        invoke: async (
          command: string,
          args: { id?: string; request?: { op: string } },
        ) => {
          if (command === "plugin:event|listen") return 1;
          if (command === "plugin:event|unlisten") return;
          if (command === "export_command") {
            const bridge = (
              window as unknown as {
                testExport?: (request: unknown) => Promise<unknown>;
              }
            ).testExport;
            if (bridge) return bridge(args.request);
            if (args.request?.op === "status")
              return {
                overview: {
                  jobs: [],
                  total: 0,
                  finished: 0,
                  waiting: 0,
                  interrupted: 0,
                  active: null,
                  filtered_total: 0,
                  counts: {
                    processing: 0,
                    waiting: 0,
                    completed: 0,
                    errors: 0,
                    cancelled: 0,
                  },
                },
                error: null,
              };
            return null;
          }
          if (command === "storage_command") {
            const bridge = (
              window as unknown as {
                testStore?: (request: unknown) => Promise<unknown>;
              }
            ).testStore;
            if (bridge) return bridge(args.request);
            if (args.request?.op === "list")
              return { models: [], hasSession: false };
            return null;
          }
          const audit = (
            window as unknown as {
              testLibrary?: (
                command: string,
                args: unknown,
              ) => Promise<unknown>;
            }
          ).testLibrary;
          if (
            audit &&
            [
              "import_next",
              "analyze_video",
              "thumbnail_video",
              "remove_video",
            ].includes(command)
          )
            return audit(command, args);
          if (command === "thumbnail_video") return [];
          if (command === "probe_status")
            return { available: true, message: "ffprobe · mídia sintética" };
          if (command === "begin_import") return true;
          if (command === "import_next")
            return {
              entries: [
                {
                  id: "1",
                  name: "Paisagem.webm",
                  folder: "Mídia sintética",
                  size: 10000,
                },
                {
                  id: "2",
                  name: "Vertical.webm",
                  folder: "Mídia sintética",
                  size: 10000,
                },
                {
                  id: "3",
                  name: "Indisponível.webm",
                  folder: "Mídia sintética",
                  size: 10000,
                },
              ],
              errors: [],
              duplicates: 0,
              skipped: 0,
              done: true,
            };
          if (command === "analyze_video")
            return {
              duration: 2,
              width: args.id === "2" ? 90 : 160,
              height: args.id === "2" ? 160 : 90,
              aspect_ratio: args.id === "2" ? 9 / 16 : 16 / 9,
              orientation: args.id === "2" ? "Vertical" : "Horizontal",
              fps: 25,
              codec: "vp8",
              size: 10000,
              has_audio: false,
              rotation: 0,
            };
          if (command === "import_artwork")
            return {
              id: "art-1",
              name: "Marca sintética.png",
              width: 40,
              height: 20,
              size: 100,
              mime: "image/png",
            };
          if (command === "remove_video") return;
          throw new Error("Comando não esperado no teste");
        },
        convertFileSrc: (id: string, scheme: string) =>
          `http://${scheme}.localhost/${id}`,
      },
    });
  });
  return { mediaRequests: () => mediaRequests };
}

/** Precise framing remains available in the advanced inspector after M8B. */
export async function openVideoPrecision(page: Page) {
  const summary = page.getByText("Escala e posição avançadas", { exact: true });
  if (
    !(await summary.evaluate(
      (el) => (el.parentElement as HTMLDetailsElement).open,
    ))
  )
    await summary.click();
}
