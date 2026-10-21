import { mkdirSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { mockEditorDesktop, syntheticFiles } from "./editor-fixtures";
import { readFileSync } from "node:fs";
import type { Job, QueueGroup } from "../../src/export/client";
let files: ReturnType<typeof syntheticFiles>;
test.beforeAll(() => {
  files = syntheticFiles();
});

test("M7: área segura sobrevive navegação e vídeo atravessa a borda sem perder aplicação ao lote", async ({
  page,
}) => {
  await mockEditorDesktop(page, files);
  await page.goto("/");
  await page
    .getByRole("button", { name: "Importar vídeos", exact: true })
    .click();
  await expect(page.getByText("3 analisados", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Estúdio", exact: true }).click();
  await page.getByLabel("Área segura", { exact: true }).uncheck();
  await expect(page.locator(".safe-guides")).toHaveCount(0);
  await page.getByRole("button", { name: "Biblioteca", exact: true }).click();
  await page.getByRole("button", { name: "Estúdio", exact: true }).click();
  await expect(
    page.getByLabel("Área segura", { exact: true }),
  ).not.toBeChecked();
  await page.getByRole("button", { name: "Livre", exact: true }).click();
  const video = page.getByRole("button", {
    name: "Mover vídeo principal",
    exact: true,
  });
  const canvas = (await page.getByTestId("composition-canvas").boundingBox())!;
  await video.focus();
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("Shift+ArrowLeft");
  expect((await video.boundingBox())!.x).toBeLessThan(canvas.x);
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
    "custom",
  );
  await page.getByLabel("Área segura", { exact: true }).focus();
  await page.keyboard.press("Alt+Shift+S");
  await expect(page.getByLabel("Área segura", { exact: true })).toBeChecked();
});

test("M7: busca e categorias escolhem fonte local e imagem ausente pode ser substituída", async ({
  page,
}) => {
  await mockEditorDesktop(page, files);
  await page.addInitScript(() => {
    const host = (
      window as unknown as {
        __TAURI_INTERNALS__: {
          invoke(command: string, args: unknown): Promise<unknown>;
        };
      }
    ).__TAURI_INTERNALS__;
    const original = host.invoke;
    let imports = 0;
    host.invoke = async (command, args) =>
      command === "import_artwork"
        ? {
            id: `art-${++imports}`,
            name: "Marca sintética.png",
            width: 40,
            height: 20,
            size: 100,
            mime: "image/png",
          }
        : original(command, args);
  });
  await page.route("http://artwork.localhost/**", (route) =>
    route.request().url().endsWith("art-1")
      ? route.fulfill({ status: 404 })
      : route.fulfill({
          contentType: "image/png",
          headers: { "Access-Control-Allow-Origin": "http://127.0.0.1:1420" },
          body: readFileSync(files.logo),
        }),
  );
  await page.goto("/");
  await page
    .getByRole("button", { name: "Importar vídeos", exact: true })
    .click();
  await expect(page.getByText("3 analisados", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Estúdio", exact: true }).click();
  await page.getByRole("button", { name: "Textos", exact: true }).click();
  await page
    .getByText("Explorar fontes · 25 famílias offline", { exact: true })
    .click();
  await page
    .getByLabel("Categoria de fonte", { exact: true })
    .selectOption("Street");
  await page.getByLabel("Buscar fontes", { exact: true }).fill("Russo");
  await page.getByRole("button", { name: /Russo One/ }).click();
  await expect(
    page.getByLabel("Fonte do texto 1", { exact: true }),
  ).toHaveValue("russoone");
  await page.getByRole("button", { name: "Imagens", exact: true }).click();
  await page
    .getByRole("button", { name: "Adicionar imagem local", exact: true })
    .click();
  await expect(page.locator(".asset-warning")).toContainText(
    "Marca sintética.png",
  );
  await expect(page.locator(".composition-notice")).toHaveCount(0);
  await page
    .locator(".asset-warning")
    .getByRole("button", { name: "Substituir imagem 1", exact: true })
    .click();
  await expect(page.locator(".asset-warning")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Mover imagem 1", exact: true }),
  ).toBeVisible();
});

test("M7: nomes ordenados são visíveis e filtros da fila consultam cada status real", async ({
  page,
}) => {
  await mockEditorDesktop(page, files);
  const jobs: Job[] = (
    [
      "running",
      "queued",
      "completed",
      "failed",
      "cancelled",
      "interrupted",
      "skipped",
      "awaiting_confirmation",
    ] as const
  ).map((state, i) => ({
    id: i + 1,
    state,
    name: `Vídeo sintético ${i + 1}`,
    output_name: `${String(i + 1).padStart(3, "0")} - Sintético.mp4`,
    progress: state === "running" ? 0.42 : 0,
    message: "Estado sintético para verificar interface e contrato IPC",
    revision: 1,
  }));
  const groups: Record<QueueGroup, string[]> = {
    processing: ["running", "publishing"],
    waiting: ["queued", "awaiting_confirmation"],
    completed: ["completed"],
    errors: ["failed", "interrupted"],
    cancelled: ["cancelled", "skipped"],
  };
  let submitted: { pattern?: string; start_index?: number } | null = null;
  await page.exposeFunction(
    "testExport",
    (r: {
      op: string;
      group?: QueueGroup;
      pattern?: string;
      start_index?: number;
      jobs?: unknown[];
    }) => {
      if (r.op === "pick_destination")
        return { label: "Destino sintético autorizado" };
      if (r.op === "enqueue") {
        submitted = r;
        return { added: r.jobs!.length };
      }
      if (r.op === "status") {
        const filtered = r.group
          ? jobs.filter((j) => groups[r.group!].includes(j.state))
          : jobs;
        return {
          overview: {
            jobs: filtered,
            total: 8,
            filtered_total: filtered.length,
            counts: Object.fromEntries(
              Object.entries(groups).map(([key, states]) => [
                key,
                jobs.filter((j) => states.includes(j.state)).length,
              ]),
            ),
            finished: 4,
            waiting: 2,
            interrupted: 1,
            active: jobs[0],
          },
          error: null,
        };
      }
      return null;
    },
  );
  await page.goto("/");
  await page
    .getByRole("button", { name: "Importar vídeos", exact: true })
    .click();
  await expect(page.getByText("3 analisados", { exact: true })).toBeVisible();
  await page.getByLabel("Selecionar Indisponível.webm para exportar").uncheck();
  await page
    .getByRole("button", { name: "Exportar selecionados", exact: true })
    .click();
  await expect(page.getByLabel("Prévia dos nomes de saída")).toContainText(
    "001 - Paisagem.mp4",
  );
  await page.getByLabel("Formato da numeração").selectOption("4");
  await page.getByLabel("Nome dos arquivos").selectOption("custom");
  await page.getByLabel("Título base", { exact: true }).fill("Meu lote");
  await expect(page.getByLabel("Prévia dos nomes de saída")).toContainText(
    "0002 - Meu lote.mp4",
  );
  await page
    .getByRole("button", { name: "Escolher pasta de destino", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Iniciar exportação", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Fila", exact: true }),
  ).toBeVisible();
  expect(submitted).toMatchObject({
    pattern: "{ordem4} - Meu lote",
    start_index: 1,
  });
  await page.getByRole("button", { name: "Erros 2", exact: true }).click();
  await expect(page.locator(".queue-job")).toHaveCount(2);
  await expect(page.locator(".queue-job").first()).toContainText(
    "004 - Sintético.mp4",
  );
  await page.getByRole("button", { name: "Concluídos 1", exact: true }).click();
  await expect(page.locator(".queue-job")).toHaveCount(1);
  await expect(page.locator(".queue-job")).toContainText("003 - Sintético.mp4");
  await page.getByRole("button", { name: "Todas 8", exact: true }).click();
  await expect(page.locator(".queue-job")).toHaveCount(8);
  if (process.env.REELS_CAPTURE_M7)
    await page.screenshot({
      path: "docs/images/mission7-queue-statuses.png",
      fullPage: true,
      animations: "disabled",
    });
});
test.afterAll(() => files.cleanup());
test("M7: evidência visual sintética do Studio e navegação", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1640, height: 1100 });
  await mockEditorDesktop(page, files);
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
  await expect(
    page.getByRole("button", { name: "Aplicar a 3 selecionados", exact: true }),
  ).toBeEnabled();
  if (process.env.REELS_CAPTURE_M7) {
    mkdirSync("docs/images", { recursive: true });
    if (process.env.REELS_CAPTURE_M7 === "after") {
      await page
        .getByText("Explorar fontes · 25 famílias offline", { exact: true })
        .click();
      await page.screenshot({
        path: "docs/images/mission7-fonts.png",
        fullPage: true,
        animations: "disabled",
      });
      await page
        .getByText("Explorar fontes · 25 famílias offline", { exact: true })
        .click();
    }
    for (const [name, key] of [
      ["Estúdio", "studio"],
      ["Biblioteca", "library"],
      ["Modelos", "models"],
      ["Fila", "queue"],
    ]) {
      await page.getByRole("button", { name, exact: true }).click();
      await page.screenshot({
        path: `docs/images/mission7-${process.env.REELS_CAPTURE_M7}-${key}.png`,
        fullPage: true,
        animations: "disabled",
      });
    }
  }
});
