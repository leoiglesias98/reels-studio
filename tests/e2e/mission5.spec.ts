import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { mockEditorDesktop, syntheticFiles } from "./editor-fixtures";
import legacy from "../fixtures/composition-v1.json" with { type: "json" };
import type { Request } from "../../src/presets/client";
import type { Status } from "../../src/export/client";
let media: ReturnType<typeof syntheticFiles>;
test.beforeAll(() => {
  media = syntheticFiles();
});
test.afterAll(() => media.cleanup());
async function enter(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Importar vídeos", exact: true })
    .click();
  await expect(page.getByText("3 analisados", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Estúdio", exact: true }).click();
  await expect(page.locator(".composition-notice")).toHaveCount(0);
}
test("M5: arrasta/redimensiona texto e imagem, desfaz um gesto e mantém mídia/fonte carregadas", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1640, height: 1150 });
  const monitor = await mockEditorDesktop(page, media);
  await enter(page);
  await page.getByRole("button", { name: "Textos", exact: true }).click();
  await page
    .getByLabel("Título superior", { exact: true })
    .fill(
      "AÇÃO E EDIÇÃO: um título com quebra automática para todos os vídeos",
    );
  await page
    .getByLabel("Fonte do texto 1", { exact: true })
    .selectOption("mono");
  await page
    .getByLabel("Tamanho do texto 1 preciso", { exact: true })
    .fill("52");
  const timings = await page.evaluate(
    async ({ modelUrl, sceneUrl, paintUrl }) => {
      const { defaultComposition } = await import(modelUrl),
        { buildScene } = await import(sceneUrl),
        { paintScene } = await import(paintUrl);
      const c = defaultComposition();
      c.texts[0].text = "AÇÃO E EDIÇÃO: um título longo com quebra automática";
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext("2d")!;
      const video = document.querySelector("video.composition-source");
      const layout: number[] = [],
        paint: number[] = [];
      for (let i = 0; i < 65; i++) {
        const start = performance.now();
        const scene = buildScene(c, 16 / 9, {});
        const middle = performance.now();
        paintScene(ctx, scene, video, {});
        const end = performance.now();
        if (i >= 5) {
          layout.push(middle - start);
          paint.push(end - middle);
        }
      }
      const stats = (xs: number[]) => {
        xs.sort((a, b) => a - b);
        return { median: xs[30], p95: xs[56] };
      };
      return {
        samples: 60,
        layoutMs: stats(layout),
        canvasSubmissionMs: stats(paint),
      };
    },
    {
      modelUrl: "/src/editor/model.ts",
      sceneUrl: "/src/editor/scene.ts",
      paintUrl: "/src/editor/paint.ts",
    },
  );
  console.log(
    `M5 tempos sintéticos 1080x1920 (não hardware Windows): ${JSON.stringify(timings)}`,
  );
  const requests = monitor.mediaRequests();
  const layer = page.getByRole("button", {
    name: "Mover texto 1",
    exact: true,
  });
  await layer.scrollIntoViewIfNeeded();
  const b = (await layer.boundingBox())!;
  const canvas = page.getByTestId("composition-canvas");
  const frame = (await canvas.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  const start = Date.now();
  await page.mouse.move(b.x + b.width / 2 + 25, b.y + b.height / 2 + 25, {
    steps: 40,
  });
  await page.mouse.up();
  const elapsed = Date.now() - start;
  await expect(
    page.getByRole("button", { name: "Redimensionar texto 1", exact: true }),
  ).toBeVisible();
  const moved = (await layer.boundingBox())!;
  expect(moved.x).toBeGreaterThan(b.x + 15);
  await page.getByRole("button", { name: "Desfazer", exact: true }).click();
  expect(Math.abs((await layer.boundingBox())!.x - b.x)).toBeLessThan(1);
  await page.getByRole("button", { name: "Refazer", exact: true }).click();
  const handle = page.getByRole("button", {
    name: "Redimensionar texto 1",
    exact: true,
  });
  const h = (await handle.boundingBox())!;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x + 30, h.y + 20, { steps: 8 });
  await page.mouse.up();
  expect((await layer.boundingBox())!.width).toBeGreaterThan(moved.width);
  await page
    .getByRole("button", { name: "Centralizar na horizontal", exact: true })
    .click();
  const centered = (await layer.boundingBox())!;
  expect(
    Math.abs(centered.x + centered.width / 2 - frame.x - frame.width / 2),
  ).toBeLessThan(1);
  await layer.focus();
  const prior = (await layer.boundingBox())!;
  await page.keyboard.press("Shift+ArrowDown");
  expect((await layer.boundingBox())!.y - prior.y).toBeCloseTo(
    (frame.height * 10) / 1920,
    0,
  );
  await page
    .getByRole("button", {
      name: "Enquadrar camada na área segura",
      exact: true,
    })
    .click();
  const safeBox = (await layer.boundingBox())!;
  expect(safeBox.x).toBeGreaterThanOrEqual(frame.x + frame.width * 0.06 - 1);
  expect(safeBox.x + safeBox.width).toBeLessThanOrEqual(
    frame.x + frame.width * 0.84 + 1,
  );
  await page.getByRole("button", { name: "Imagens", exact: true }).click();
  await page
    .getByRole("button", { name: "Adicionar imagem local", exact: true })
    .click();
  await expect(page.locator(".composition-notice")).toHaveCount(0);
  const image = page.getByRole("button", {
    name: "Mover imagem 1",
    exact: true,
  });
  // Layer actions are now below the canvas: bring the actual image into view before dragging.
  await image.scrollIntoViewIfNeeded();
  await image.focus();
  const ib = (await image.boundingBox())!;
  await page.mouse.move(ib.x + ib.width / 2, ib.y + ib.height / 2);
  await page.mouse.down();
  await page.mouse.move(ib.x - 30, ib.y + 35, { steps: 10 });
  await page.mouse.up();
  const ih = page.getByRole("button", {
    name: "Redimensionar imagem 1",
    exact: true,
  });
  const ihb = (await ih.boundingBox())!;
  await page.mouse.move(ihb.x + 7, ihb.y + 7);
  await page.mouse.down();
  await page.mouse.move(ihb.x + 25, ihb.y + 25, { steps: 10 });
  await page.mouse.up();
  const resized = (await image.boundingBox())!;
  expect(resized.width / resized.height).toBeCloseTo(2, 1);
  expect(monitor.mediaRequests()).toBe(requests);
  await page
    .getByRole("button", { name: "Aplicar a 3 selecionados", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Visualizar Vertical.webm", exact: true })
    .click();
  await expect(
    page.getByText("Composição aplicada a este vídeo", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Em edição", exact: true }).click();
  await page.getByRole("button", { name: "Textos", exact: true }).click();
  await expect(page.getByLabel("Título superior", { exact: true })).toHaveValue(
    /AÇÃO E EDIÇÃO/,
  );
  console.log(
    `M5 gesto sintético Chromium: 40 movimentos em ${elapsed} ms; requisições de mídia durante edição: ${monitor.mediaRequests() - requests - 1} (troca de vídeo excluída)`,
  );
  if (process.env.REELS_CAPTURE_M5) {
    mkdirSync("docs/images", { recursive: true });
    await page.screenshot({
      path: "docs/images/mission5-editor.png",
      fullPage: true,
    });
  }
});

test("M5: restaura modelo legado, avisa overflow e permite ativar quebra sem apagar dados", async ({
  page,
}) => {
  await mockEditorDesktop(page, media);
  const old = structuredClone(legacy);
  old.images = [];
  old.texts[0].text = "TÍTULO MUITO LONGO ".repeat(12);
  await page.exposeFunction("testStore", async (r: Request) => {
    if (r.op === "list") return { models: [], hasSession: true };
    if (r.op === "restore_session")
      return {
        body: {
          version: 1,
          draft: old,
          applied: {},
          selected: [],
          activeId: null,
        },
        assets: [],
        entries: [],
        warnings: [],
      };
    if (r.op === "save_session") return {};
    throw Error("Operação inesperada");
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Restaurar última sessão", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Importar vídeos", exact: true })
    .click();
  await expect(page.getByText("3 analisados", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Estúdio", exact: true }).click();
  await expect(
    page.getByText(/Modelo antigo: texto pode estar recortado/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Textos", exact: true }).click();
  await expect(
    page.getByLabel("Quebra automática", { exact: true }),
  ).not.toBeChecked();
  await page.getByLabel("Quebra automática", { exact: true }).check();
  await expect(page.getByText(/Texto excede a caixa/)).toBeVisible();
  await expect(page.getByLabel("Título superior", { exact: true })).toHaveValue(
    old.texts[0].text,
  );
});

test("M5: editor continua disponível com fila ativa; cancelar tudo preserva atual por padrão", async ({
  page,
}) => {
  await mockEditorDesktop(page, media);
  const job = {
    id: 1,
    name: "Vídeo sintético",
    output_name: "resultado.mp4",
    state: "running" as const,
    progress: 0.35,
    message: "Processando",
    revision: 1,
  };
  const status: Status = {
    overview: {
      jobs: [job],
      total: 81,
      finished: 0,
      waiting: 80,
      interrupted: 0,
      active: job,
    },
    error: null,
  };
  const calls: unknown[] = [];
  await page.exposeFunction(
    "testExport",
    (r: { op: string; include_running?: boolean }) => {
      if (r.op === "status") return status;
      if (r.op === "cancel_all") {
        calls.push(r);
        status.overview.waiting = 0;
        status.overview.finished = 80;
      }
      return null;
    },
  );
  await enter(page);
  await page.getByRole("button", { name: "Textos", exact: true }).click();
  await page
    .getByLabel("Título superior", { exact: true })
    .fill("Editando durante uma exportação");
  await page.getByRole("button", { name: "Fila", exact: true }).click();
  await page
    .getByRole("button", { name: "Cancelar tudo", exact: true })
    .click();
  await expect(page.getByLabel(/Incluir a exportação/)).not.toBeChecked();
  expect(calls).toHaveLength(0);
  await page
    .getByRole("button", {
      name: "Confirmar cancelamento do lote",
      exact: true,
    })
    .click();
  expect(calls).toEqual([
    { op: "cancel_all", confirm: true, include_running: false },
  ]);
  await expect(page.getByText("35%", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Estúdio", exact: true }).click();
  await page.getByRole("button", { name: "Textos", exact: true }).click();
  await expect(page.getByLabel("Título superior", { exact: true })).toHaveValue(
    "Editando durante uma exportação",
  );
});
