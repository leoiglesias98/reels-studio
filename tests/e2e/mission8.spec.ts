import { mkdirSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { mockEditorDesktop, syntheticFiles } from "./editor-fixtures";
import { defaultComposition } from "../../src/editor/model";
import type { Request } from "../../src/presets/client";
const files = syntheticFiles();
test.afterAll(() => files.cleanup());

test("M8: cinco áreas com dados sintéticos e navegação acessível", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1640, height: 1100 });
  await mockEditorDesktop(page, files);
  const models = [
    "Minha identidade",
    "Série semanal",
    "Vídeo e assinatura",
  ].map((name, i) => ({ id: i + 1, name, revision: 1, updated: 1 }));
  const draft = defaultComposition();
  await page.exposeFunction("testStore", (r: Request) => {
    if (r.op === "list") return { models, hasSession: false };
    if (r.op === "load")
      return { body: draft, assets: [], entries: [], warnings: [] };
    return {};
  });
  await page.exposeFunction(
    "testExport",
    (r: { op: string; group?: string }) => {
      if (r.op !== "status") return null;
      const jobs = [
        "running",
        "queued",
        "completed",
        "failed",
        "cancelled",
      ].map((state, i) => ({
        id: i + 1,
        state,
        name: `Vídeo sintético ${i + 1}`,
        output_name: `00${i + 1} - Meu lote.mp4`,
        progress: state === "running" ? 0.42 : 0,
        message:
          state === "failed"
            ? "Arquivo sintético indisponível. Importe novamente antes de reiniciar."
            : "Registro sintético para revisão visual",
        revision: 1,
      }));
      const groups: Record<string, string> = {
        processing: "running",
        waiting: "queued",
        completed: "completed",
        errors: "failed",
        cancelled: "cancelled",
      };
      return {
        overview: {
          jobs: r.group
            ? jobs.filter((j) => j.state === groups[r.group!])
            : jobs,
          total: 5,
          filtered_total: r.group ? 1 : 5,
          counts: {
            processing: 1,
            waiting: 1,
            completed: 1,
            errors: 1,
            cancelled: 1,
          },
          finished: 3,
          waiting: 1,
          interrupted: 0,
          active: jobs[0],
        },
        error: null,
      };
    },
  );
  await page.goto("/");
  await page
    .getByRole("button", { name: "Importar vídeos", exact: true })
    .click();
  await expect(page.getByText("3 analisados", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Estúdio", exact: true }).click();
  await expect(page.locator(".composition-notice")).toHaveCount(0);
  await page.getByRole("button", { name: "Textos", exact: true }).click();
  await page
    .getByLabel("Título superior", { exact: true })
    .fill("CRIE SEU PRÓXIMO LOTE");
  for (const [name, key] of [
    ["Estúdio", "studio"],
    ["Biblioteca", "library"],
    ["Modelos", "models"],
    ["Fila", "queue"],
    ["Configurações", "settings"],
  ]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(
      page.getByRole("heading", { name, exact: true, level: 1 }),
    ).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    if (process.env.REELS_CAPTURE_M8 || process.env.REELS_CAPTURE_M8B) {
      mkdirSync("docs/images", { recursive: true });
      await page.screenshot({
        path: `docs/images/${process.env.REELS_CAPTURE_M8B ? "mission8b" : "mission8"}-${process.env.REELS_CAPTURE_M8B ?? process.env.REELS_CAPTURE_M8}-${key}.png`,
        fullPage: true,
        animations: "disabled",
      });
    }
    for (const width of [390, 1280, 1640]) {
      await page.setViewportSize({ width, height: 1100 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `${name} em ${width}px`,
      ).toBe(true);
    }
  }
});

test("M8: detalhes por teclado, enquadramento e edição sem novas leituras de vídeo", async ({
  page,
}) => {
  const monitor = await mockEditorDesktop(page, files);
  await page.goto("/");
  await page
    .getByRole("button", { name: "Importar vídeos", exact: true })
    .click();
  await expect(page.getByText("3 analisados", { exact: true })).toBeVisible();
  const card = page.locator(".media-card").filter({
    has: page.getByRole("heading", { name: "Paisagem.webm", exact: true }),
  });
  await expect(card.getByText("vp8", { exact: true })).not.toBeVisible();
  await card.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(card.getByText("vp8", { exact: true })).toBeVisible();
  await expect(
    card.getByText("Mídia sintética", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Estúdio", exact: true }).click();
  await expect(page.locator(".composition-notice")).toHaveCount(0);
  const requests = monitor.mediaRequests();
  const source = await page
    .locator("video.composition-source")
    .getAttribute("src");
  await page.getByRole("button", { name: "Livre", exact: true }).click();
  const video = page.getByRole("button", {
    name: "Mover vídeo principal",
    exact: true,
  });
  await video.focus();
  for (let i = 0; i < 20; i++) await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "Textos", exact: true }).click();
  await page
    .getByLabel("Título superior", { exact: true })
    .fill("UM ESTILO. VÁRIOS VÍDEOS.");
  await page
    .getByRole("button", { name: "Aplicar a 3 selecionados", exact: true })
    .click();
  expect(monitor.mediaRequests()).toBe(requests);
  expect(
    await page.locator("video.composition-source").getAttribute("src"),
  ).toBe(source);
  await page
    .getByRole("button", { name: "Visualizar Vertical.webm", exact: true })
    .click();
  await expect(
    page.getByText("Composição aplicada a este vídeo", { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Título superior", { exact: true })).toHaveValue(
    "UM ESTILO. VÁRIOS VÍDEOS.",
  );
  await page
    .getByRole("button", { name: "Visualizar Indisponível.webm", exact: true })
    .click();
  await expect(page.locator(".composition-notice")).toBeVisible();
  await expect(page.locator(".composition-notice")).toContainText(
    "Vídeo ausente, alterado ou incompatível com o WebView2. Não há prévia de vídeo confiável.",
  );
});
