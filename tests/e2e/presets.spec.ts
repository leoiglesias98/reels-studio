import { test, expect } from "@playwright/test";
import { mockEditorDesktop, syntheticFiles } from "./editor-fixtures";
import type {
  Request,
  SessionBody,
  ModelSummary,
} from "../../src/presets/client";
import type { Composition } from "../../src/editor/model";
import { mkdirSync } from "node:fs";
const media = syntheticFiles();
test.afterAll(() => media.cleanup());
test("modelos: criação, reabertura, prévia com recursos, aplicação e confirmação", async ({
  page,
}) => {
  // Durable test adapter lives in Node across browser reloads. Real SQLite is tested in Rust.
  const records = new Map<
    number,
    { summary: ModelSummary; body: Composition }
  >();
  let next = 1;
  let session: SessionBody | null = null;
  await page.exposeFunction("testStore", async (r: Request) => {
    if (r.op === "list")
      return {
        models: [...records.values()].map((m) => m.summary),
        hasSession: !!session,
      };
    if (r.op === "save_session") {
      session = structuredClone(r.body);
      return {};
    }
    if (r.op === "save") {
      const id = r.id ?? next++;
      const old = records.get(id);
      if (r.id && old?.summary.revision !== r.revision)
        throw new Error("Conflito de revisão");
      const summary = {
        id,
        name: r.name,
        revision: (old?.summary.revision ?? 0) + 1,
        updated: 1,
      };
      records.set(id, { summary, body: structuredClone(r.body) });
      return summary;
    }
    if (r.op === "load")
      return {
        body: records.get(r.id)!.body,
        assets: [
          {
            id: "art-1",
            name: "Logo sintético",
            width: 40,
            height: 20,
            size: 100,
            mime: "image/png",
          },
        ],
        entries: [],
        warnings: [],
      };
    if (r.op === "rename") {
      const m = records.get(r.id)!;
      m.summary = {
        ...m.summary,
        name: r.name,
        revision: m.summary.revision + 1,
      };
      return {};
    }
    if (r.op === "duplicate") {
      const m = records.get(r.id)!;
      const id = next++;
      records.set(id, {
        body: structuredClone(m.body),
        summary: { id, name: r.name, revision: 1, updated: 1 },
      });
      return {};
    }
    if (r.op === "delete") {
      records.delete(r.id);
      return {};
    }
    throw new Error("Operação não esperada neste teste");
  });
  await mockEditorDesktop(page, media);
  await page.goto("/");
  await page
    .getByRole("button", { name: "Importar vídeos", exact: true })
    .click();
  await expect(page.getByText("3 analisados", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Estúdio", exact: true }).click();
  await expect(page.locator(".composition-notice")).toHaveCount(0);
  await page.getByRole("button", { name: "Textos", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Título superior", exact: true })
    .fill("Marca persistente");
  await page
    .getByLabel("Fonte do texto 1", { exact: true })
    .selectOption("mono");
  await page.getByText("Espaçamento do texto", { exact: true }).click();
  await page
    .getByLabel("Margem interna do texto 1 preciso", { exact: true })
    .fill("16");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.getByLabel("Cor de fundo", { exact: true }).fill("#203040");
  await page.getByRole("button", { name: "Imagens", exact: true }).click();
  await page.getByRole("button", { name: "Adicionar imagem local" }).click();
  await expect(page.locator(".composition-notice")).toHaveCount(0);
  await page.getByRole("button", { name: "Vídeo", exact: true }).click();
  await page
    .getByRole("button", { name: "Mover vídeo principal", exact: true })
    .focus();
  await page.keyboard.press("Shift+ArrowDown");
  await page
    .getByRole("button", { name: "Bloquear Vídeo principal", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Salvar modelo", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByRole("textbox", { name: "Nome do modelo" })
    .fill("Identidade própria");
  await dialog
    .getByRole("button", { name: "Salvar modelo", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  expect(records.size).toBe(1);
  expect(records.get(1)!.body.images).toHaveLength(1);
  expect(records.get(1)!.body.version).toBe(4);
  expect(records.get(1)!.body.layers?.locked).toContain("@video");
  expect(records.get(1)!.body.video.mode).toBe("custom");
  expect(records.get(1)!.body.video.frame.y).toBeGreaterThan(0.21);
  expect(records.get(1)!.body.texts[0]).toMatchObject({
    font: "mono",
    weight: 700,
    layout: "wrap",
    padding: 16,
  });
  // A cleared loading notice precedes the paint effect; wait for actual logo/video pixels.
  await expect
    .poll(() =>
      page
        .getByTestId("composition-canvas")
        .evaluate((canvas: HTMLCanvasElement) => {
          const ctx = canvas.getContext("2d")!;
          const logo = ctx.getImageData(900, 100, 1, 1).data;
          const video = ctx.getImageData(500, 800, 1, 1).data;
          return (
            logo[0] === 255 &&
            logo[1] === 0 &&
            logo[2] === 255 &&
            video[0] > 240 &&
            video[1] < 20 &&
            video[2] < 20
          );
        }),
    )
    .toBe(true);
  const before = await page
    .getByTestId("composition-canvas")
    .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  await page.getByRole("button", { name: "Salvar sessão agora" }).click();
  await expect(
    page.getByText("Sessão salva neste computador", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Continuar sem restaurar" }).click();
  await page
    .getByRole("button", { name: "Importar vídeos", exact: true })
    .click();
  await expect(page.getByText("3 analisados", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Estúdio", exact: true }).click();
  await page.getByRole("button", { name: /Abrir modelos/ }).click();
  await page
    .getByRole("searchbox", { name: "Buscar modelos" })
    .fill("identidade");
  await page.getByRole("button", { name: "Pré-visualizar no editor" }).click();
  await expect(page.locator(".composition-notice")).toHaveCount(0);
  await expect
    .poll(() =>
      page
        .getByTestId("composition-canvas")
        .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL())
        .then((url) => url === before),
    )
    .toEqual(true);
  await expect(
    page.getByText("3 selecionados · 0 com composição aplicada"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Aplicar a 3 selecionados" }).click();
  await expect(
    page.getByText("3 selecionados · 3 com composição aplicada"),
  ).toBeVisible();
  await page.getByRole("button", { name: /Abrir modelos/ }).click();
  await page.getByRole("button", { name: "Duplicar", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Salvar modelo", exact: true })
    .click();
  await expect(page.locator(".model-card")).toHaveCount(2);
  const copy = page.locator(".model-card").filter({
    has: page.getByRole("heading", {
      name: "Identidade própria — cópia",
      exact: true,
    }),
  });
  await copy.getByRole("button", { name: "Excluir", exact: true }).click();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(copy).toHaveCount(1);
  await copy.getByRole("button", { name: "Excluir", exact: true }).click();
  await page
    .getByRole("button", { name: "Confirmar exclusão", exact: true })
    .click();
  await expect(page.locator(".model-card")).toHaveCount(1);
  if (process.env.REELS_CAPTURE_MODELS) {
    mkdirSync("docs/images", { recursive: true });
    await page.setViewportSize({ width: 1640, height: 1150 });
    await page.screenshot({
      path: "docs/images/mission3-models.png",
      fullPage: true,
    });
  }
});
test("sessão: restaura composição e informa arquivo ausente sem perder dados", async ({
  page,
}) => {
  const { defaultComposition } = await import("../../src/editor/model");
  const draft = defaultComposition();
  draft.texts[0].text = "Sessão recuperada";
  let writes = 0;
  await page.exposeFunction("testStore", async (r: Request) => {
    if (r.op === "list") return { models: [], hasSession: true };
    if (r.op === "restore_session")
      return {
        body: { version: 1, draft, applied: {}, selected: [], activeId: null },
        assets: [],
        entries: [],
        warnings: ["original.mp4: arquivo ausente; importe novamente."],
      };
    if (r.op === "save_session") {
      writes++;
      return {};
    }
    throw new Error("Operação inesperada");
  });
  await mockEditorDesktop(page, media);
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Restaurar última sessão" }),
  ).toBeVisible();
  expect(writes).toBe(0);
  await page.getByRole("button", { name: "Restaurar última sessão" }).click();
  await expect(page.getByText(/original.mp4: arquivo ausente/)).toBeVisible();
  await page
    .getByRole("button", { name: "Importar vídeos", exact: true })
    .click();
  await expect(page.getByText("3 analisados", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Estúdio", exact: true }).click();
  await page.getByRole("button", { name: "Textos", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Título superior", exact: true }),
  ).toHaveValue("Sessão recuperada");
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
