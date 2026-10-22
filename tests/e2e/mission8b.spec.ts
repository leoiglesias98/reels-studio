import { test, expect } from "@playwright/test";
import { mockEditorDesktop, syntheticFiles } from "./editor-fixtures";
import { WORKSPACE_KEY } from "../../src/workspace/preferences";
const files = syntheticFiles();
test.afterAll(() => files.cleanup());
test("M8B: painéis, foco, resize transacional, teclado e reabertura sem recarregar mídia", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1640, height: 1100 });
  const monitor = await mockEditorDesktop(page, files);
  await page.addInitScript((key) => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k === key)
        (window as unknown as { layoutWrites: number }).layoutWrites =
          ((window as unknown as { layoutWrites?: number }).layoutWrites ?? 0) +
          1;
      original.call(this, k, v);
    };
  }, WORKSPACE_KEY);
  await page.goto("/");
  await page
    .getByRole("button", { name: "Importar vídeos", exact: true })
    .click();
  await expect(page.getByText("3 analisados", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Estúdio", exact: true }).click();
  await expect(page.locator(".composition-notice")).toHaveCount(0);
  const source = await page.locator("video.composition-source").elementHandle();
  const mediaRequests = monitor.mediaRequests();
  const writes = () =>
    page.evaluate(
      () => (window as unknown as { layoutWrites?: number }).layoutWrites ?? 0,
    );
  const separator = page.getByRole("separator", {
    name: "Largura do painel de vídeos",
    exact: true,
  });
  const before = await writes();
  const r = (await separator.boundingBox())!;
  await page.mouse.move(r.x + 3, r.y + 40);
  await page.mouse.down();
  await page.mouse.move(r.x + 67, r.y + 40, { steps: 40 });
  expect(await writes()).toBe(before);
  await page.mouse.up();
  await expect(separator).toHaveAttribute("aria-valuenow", "300");
  expect(await writes()).toBe(before + 1);
  const r2 = (await separator.boundingBox())!;
  await page.mouse.move(r2.x + 3, r2.y + 40);
  await page.mouse.down();
  await page.mouse.move(r2.x + 43, r2.y + 40, { steps: 8 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(separator).toHaveAttribute("aria-valuenow", "300");
  expect(await writes()).toBe(before + 1);
  await separator.focus();
  await page.keyboard.press("ArrowRight");
  await expect(separator).toHaveAttribute("aria-valuenow", "316");
  await page.getByRole("button", { name: "Propriedades", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Ajustes da composição" }),
  ).toBeHidden();
  const normalHeight = (await page
    .getByTestId("composition-canvas")
    .boundingBox())!.height;
  await page
    .getByRole("button", { name: "Foco no canvas", exact: true })
    .click();
  await expect(page.locator(".editor-batch")).toBeHidden();
  await expect
    .poll(
      async () =>
        (await page.getByTestId("composition-canvas").boundingBox())!.height,
    )
    .toBeGreaterThan(normalHeight + 30);
  await expect(
    page.getByRole("button", { name: "Aplicar a 3 selecionados", exact: true }),
  ).toBeVisible();
  expect(
    await source!.evaluate(
      (el) => el === document.querySelector("video.composition-source"),
    ),
  ).toBe(true);
  expect(monitor.mediaRequests()).toBe(mediaRequests);
  if (process.env.REELS_CAPTURE_M8B)
    await page.screenshot({
      path: "docs/images/mission8b-focus.png",
      fullPage: true,
      animations: "disabled",
    });
  await page.reload();
  await page
    .getByRole("button", { name: "Importar vídeos", exact: true })
    .click();
  await expect(page.getByText("3 analisados", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Estúdio", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Sair do foco", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Vídeos e camadas", exact: true })
    .click();
  await expect(separator).toHaveAttribute("aria-valuenow", "316");
  await page.getByRole("button", { name: "Propriedades", exact: true }).click();
  await page.getByRole("button", { name: "Textos", exact: true }).click();
  await page
    .getByLabel("Título superior", { exact: true })
    .fill("MEU LOTE CONTINUA");
  await page
    .getByRole("button", { name: "Aplicar a 3 selecionados", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Visualizar Vertical.webm", exact: true })
    .click();
  await expect(
    page.getByText("Composição aplicada a este vídeo", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page
    .getByLabel("Densidade da interface", { exact: true })
    .selectOption("compact");
  await expect(page.locator(".app")).toHaveAttribute("data-density", "compact");
  await page.getByRole("button", { name: "Estúdio", exact: true }).click();
  await page.getByText("Layout", { exact: true }).click();
  await page
    .getByRole("button", { name: "Restaurar layout padrão", exact: true })
    .click();
  await expect(separator).toHaveAttribute("aria-valuenow", "236");
  await expect(page.locator(".app")).toHaveAttribute(
    "data-density",
    "comfortable",
  );
  await expect(page.getByLabel("Título superior", { exact: true })).toHaveValue(
    "MEU LOTE CONTINUA",
  );
  await page.keyboard.press("Escape");
  await expect(page.locator(".layout-options")).not.toHaveAttribute("open", "");
});

test("M8B: DPR emulado e janela estreita mantêm canvas e controles acessíveis", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1.5,
  });
  try {
    const page = await context.newPage();
    await mockEditorDesktop(page, files);
    await page.goto("/");
    await page
      .getByRole("button", { name: "Importar vídeos", exact: true })
      .click();
    await expect(page.getByText("3 analisados", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Estúdio", exact: true }).click();
    for (const width of [1280, 960, 390]) {
      await page.setViewportSize({ width, height: 800 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page
        .getByRole("button", { name: "Foco no canvas", exact: true })
        .click();
      await expect(
        page.getByLabel("Área segura", { exact: true }),
      ).toBeVisible();
      await page
        .getByRole("button", { name: "Propriedades", exact: true })
        .click();
      await expect(
        page.getByRole("button", { name: "Textos", exact: true }),
      ).toBeVisible();
      const batchToggle = page.getByRole("button", {
        name: "Vídeos e camadas",
        exact: true,
      });
      if ((await batchToggle.getAttribute("aria-pressed")) === "false")
        await batchToggle.click();
      await expect(
        page.getByRole("button", {
          name: "Visualizar Vertical.webm",
          exact: true,
        }),
      ).toBeVisible();
      if (width === 390 && process.env.REELS_CAPTURE_M8B)
        await page.screenshot({
          path: "docs/images/mission8b-narrow.png",
          fullPage: true,
          animations: "disabled",
        });
    }
  } finally {
    await context.close();
  }
});
