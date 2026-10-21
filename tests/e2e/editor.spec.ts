import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { syntheticFiles, mockEditorDesktop } from "./editor-fixtures";
let files: ReturnType<typeof syntheticFiles>;
test.beforeAll(() => {
  files = syntheticFiles();
});
test.afterAll(() => files.cleanup());
test("editor real: composição, navegação, seleção, imagem e histórico sem recarregar vídeo", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1640, height: 1150 });
  const monitor = await mockEditorDesktop(page, files);
  await page.goto("/");
  await page
    .getByRole("button", { name: "Importar vídeos", exact: true })
    .click();
  await expect(page.getByText("3 analisados", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Estúdio", exact: true }).click();
  await expect
    .poll(() =>
      page
        .locator("video.composition-source")
        .evaluate((video) => (video as HTMLVideoElement).readyState),
    )
    .toBeGreaterThanOrEqual(2);
  await expect(
    page.getByText("Carregando fontes locais…", { exact: true }),
  ).toHaveCount(0);
  const canvas = page.getByTestId("composition-canvas");
  await expect(canvas).toHaveAttribute("width", "1080");
  await expect(canvas).toHaveAttribute("height", "1920");
  await expect(page.locator(".composition-notice")).toHaveCount(0);
  const requests = monitor.mediaRequests();
  await page.getByRole("button", { name: "Textos", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Título superior", exact: true })
    .fill("REELS STUDIO\nSUA COMPOSIÇÃO");
  await page.getByLabel("Fonte do texto 1").selectOption("serif");
  await page.getByRole("button", { name: "Vídeo", exact: true }).click();
  await page.getByLabel("Enquadramento", { exact: true }).selectOption("cover");
  await page.getByText("Escala e posição avançadas", { exact: true }).click();
  await page.getByLabel("Zoom", { exact: true }).fill("130");
  await expect
    .poll(() =>
      page
        .locator("video.composition-source")
        .evaluate((video) => (video as HTMLVideoElement).readyState),
    )
    .toBeGreaterThanOrEqual(2);
  expect(monitor.mediaRequests()).toBe(requests);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.getByLabel("Ativar faixa superior").check();
  await page.getByLabel("Espessura da borda", { exact: true }).fill("8");
  await page.getByRole("button", { name: "Imagens", exact: true }).click();
  await page.getByRole("button", { name: "Adicionar imagem local" }).click();
  await expect(
    page.getByText("Marca sintética.png", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Carregando imagem local…", { exact: true }),
  ).toHaveCount(0);
  await expect(page.locator(".composition-notice")).toHaveCount(0);
  await page.getByLabel("Selecionar Indisponível.webm").uncheck();
  await page.getByRole("button", { name: "Aplicar a 2 selecionados" }).click();
  await expect(
    page.getByText("Composição aplicada a este vídeo", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Visualizar Vertical.webm" }).click();
  await expect(
    page.getByText("Composição aplicada a este vídeo", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Textos", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Título superior", exact: true }),
  ).toHaveValue("REELS STUDIO\nSUA COMPOSIÇÃO");
  await page.getByRole("button", { name: "Restaurar ajustes" }).click();
  await expect(
    page.getByRole("textbox", { name: "Título superior", exact: true }),
  ).toHaveValue("");
  await page.getByRole("button", { name: "Desfazer", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Título superior", exact: true }),
  ).toHaveValue("REELS STUDIO\nSUA COMPOSIÇÃO");
  await page.getByRole("button", { name: "Aplicado", exact: true }).click();
  await expect
    .poll(() =>
      page
        .locator("video.composition-source")
        .evaluate((video) => (video as HTMLVideoElement).readyState),
    )
    .toBeGreaterThanOrEqual(2);
  mkdirSync("docs/images", { recursive: true });
  if (process.env.REELS_CAPTURE)
    await page.screenshot({
      path: "docs/images/mission2-editor.png",
      fullPage: true,
    });
  await page.getByRole("button", { name: "Reproduzir", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Pausar", exact: true }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator("video.composition-source")
        .evaluate((video) => (video as HTMLVideoElement).currentTime),
    )
    .toBeGreaterThan(0.1);
  await page.getByRole("button", { name: "Pausar", exact: true }).click();
  await page
    .getByRole("button", { name: "Visualizar Indisponível.webm" })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Não há prévia de vídeo confiável",
  );
  await expect(
    page.getByRole("button", { name: "Reproduzir", exact: true }),
  ).toBeDisabled();
});
test("editor se adapta à janela estreita sem ocultar controles", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockEditorDesktop(page, files);
  await page.goto("/");
  await page
    .getByRole("button", { name: "Importar vídeos", exact: true })
    .click();
  await expect(page.getByText("3 analisados", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Estúdio", exact: true }).click();
  await expect(page.getByTestId("composition-canvas")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await expect(
    page.getByRole("button", { name: "Aplicar a 3 selecionados" }),
  ).toBeEnabled();
});
