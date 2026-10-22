import { test, expect } from "@playwright/test";
import {
  mockEditorDesktop,
  syntheticFiles,
  openVideoPrecision,
} from "./editor-fixtures";
let media: ReturnType<typeof syntheticFiles>;
test.beforeAll(() => {
  media = syntheticFiles();
});
test.afterAll(() => media.cleanup());
async function enter(page: import("@playwright/test").Page) {
  const monitor = await mockEditorDesktop(page, media);
  await page.goto("/");
  await page
    .getByRole("button", { name: "Importar vídeos", exact: true })
    .click();
  await expect(page.getByText("3 analisados", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Estúdio", exact: true }).click();
  await expect(page.locator(".composition-notice")).toHaveCount(0);
  return monitor;
}
test("M6: vídeo arrasta, resize uniforme, lock, histórico e restauração sem reler mídia", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1640, height: 1100 });
  const monitor = await enter(page);
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  const requests = monitor.mediaRequests();
  const video = page.getByRole("button", {
    name: "Mover vídeo principal",
    exact: true,
  });
  const before = (await video.boundingBox())!;
  await page.mouse.move(
    before.x + before.width / 2,
    before.y + before.height * 0.65,
  );
  await page.mouse.down();
  await page.mouse.move(
    before.x + before.width / 2 - 6,
    before.y + before.height * 0.65 + 18,
    { steps: 20 },
  );
  await page.mouse.up();
  const moved = (await video.boundingBox())!;
  expect(moved.y).toBeGreaterThan(before.y + 10);
  await expect(page.getByLabel("Enquadramento", { exact: true })).toHaveValue(
    "custom",
  );
  const handle = page.getByRole("button", {
      name: "Redimensionar vídeo principal",
      exact: true,
    }),
    h = (await handle.boundingBox())!;
  await page.mouse.move(h.x + 7, h.y + 7);
  await page.mouse.down();
  await page.mouse.move(h.x - 24, h.y - 24, { steps: 15 });
  await page.mouse.up();
  const resized = (await video.boundingBox())!;
  expect(resized.width).toBeLessThan(moved.width);
  expect(resized.width / resized.height).toBeCloseTo(
    before.width / before.height,
    2,
  );
  const canvasBeforeLock = (await page
    .getByTestId("composition-canvas")
    .boundingBox())!;
  await page
    .getByRole("button", { name: "Bloquear Vídeo principal", exact: true })
    .click();
  await video.focus();
  await page.keyboard.press("Shift+ArrowDown");
  // Lock controls now live below the preview; focus may scroll the document.
  const canvasAfterLock = (await page
    .getByTestId("composition-canvas")
    .boundingBox())!;
  expect(
    Math.abs(
      (await video.boundingBox())!.y -
        canvasAfterLock.y -
        (resized.y - canvasBeforeLock.y),
    ),
  ).toBeLessThan(1);
  await expect(handle).toHaveCount(0);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(page.getByLabel("Cor de fundo", { exact: true })).toBeEnabled();
  await expect(
    page.getByLabel("Espessura da borda", { exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Vídeo", exact: true }).click();
  await page
    .getByRole("button", { name: "Desbloquear Vídeo principal", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Restaurar enquadramento", exact: true })
    .click();
  expect(
    Math.abs((await video.boundingBox())!.width - before.width),
  ).toBeLessThan(1);
  await expect(page.getByLabel("Enquadramento", { exact: true })).toHaveValue(
    "contain",
  );
  await page.getByRole("button", { name: "Desfazer", exact: true }).click();
  expect(
    Math.abs((await video.boundingBox())!.width - resized.width),
  ).toBeLessThan(1);
  await page.getByRole("button", { name: "Refazer", exact: true }).click();
  expect(monitor.mediaRequests()).toBe(requests);
  expect(pageErrors).toEqual([]);
});
test("M6: Ajustar mostra quatro cantos; Preencher recorta explicitamente e preserva navegação do lote", async ({
  page,
}) => {
  await enter(page);
  await page.getByRole("button", { name: "Vídeo", exact: true }).click();
  await openVideoPrecision(page);
  await page
    .getByLabel("Enquadramento", { exact: true })
    .selectOption("contain");
  const readColors = () =>
    page.getByTestId("composition-canvas").evaluate((canvas) => {
      const c = canvas as HTMLCanvasElement,
        ctx = c.getContext("2d")!;
      // Default landscape is fitted into x43,y~681,w994,h559. Samples are safely inside its quadrants.
      return [
        [150, 850],
        [900, 850],
        [150, 1200],
        [900, 1200],
      ].map(([x, y]) =>
        Array.from(ctx.getImageData(x, y, 1, 1).data).slice(0, 3),
      );
    });
  await expect
    .poll(async () => {
      const colors = await readColors();
      return (
        colors[0][0] > 200 &&
        colors[1][1] > 200 &&
        colors[2][2] > 200 &&
        colors[3][0] > 200 &&
        colors[3][1] > 200
      );
    })
    .toBe(true);
  const colors = await readColors();
  expect(colors[0][0]).toBeGreaterThan(200);
  expect(colors[1][1]).toBeGreaterThan(200);
  expect(colors[2][2]).toBeGreaterThan(200);
  expect(colors[3][0]).toBeGreaterThan(200);
  expect(colors[3][1]).toBeGreaterThan(200);
  await page.getByLabel("Enquadramento", { exact: true }).selectOption("cover");
  await expect(
    page.getByText("Parte da imagem fica fora da composição", { exact: true }),
  ).toBeVisible();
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
  await expect(page.getByLabel("Enquadramento", { exact: true })).toHaveValue(
    "cover",
  );
});
test("M6: faixa editável, ordem de camadas e ocultar vídeo são operações reais e reversíveis", async ({
  page,
}) => {
  await enter(page);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.getByLabel("Ativar faixa superior", { exact: true }).check();
  const band = page.getByRole("button", {
    name: "Mover faixa superior",
    exact: true,
  });
  await band.focus();
  const start = (await band.boundingBox())!;
  await page.keyboard.press("Shift+ArrowDown");
  expect((await band.boundingBox())!.y).toBeGreaterThan(start.y);
  await page
    .getByRole("button", { name: "Avançar camada", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Ocultar Vídeo principal", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Mover vídeo principal", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText("Vídeo oculto · áudio preservado", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Mostrar Vídeo principal", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Mover vídeo principal", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Textos", exact: true }).click();
  await page
    .getByRole("button", { name: "Bloquear texto 1", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Adicionar texto", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Adicionar texto", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Mover texto 2", exact: true }),
  ).toBeVisible();
});
test("M6: navegação e controles cabem em janelas estreitas e mantêm teclado", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page);
  for (const name of [
    "Biblioteca",
    "Modelos",
    "Fila",
    "Configurações",
    "Estúdio",
  ]) {
    const nav = page.getByRole("button", { name, exact: true });
    await nav.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    ).toBeLessThanOrEqual(1);
  }
  await page.getByRole("button", { name: "Vídeo", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Restaurar enquadramento", exact: true }),
  ).toBeVisible();
});
