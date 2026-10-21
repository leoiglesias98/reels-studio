import { mkdirSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { syntheticFiles, mockEditorDesktop } from "./editor-fixtures";
import type { Job, Selection, Status } from "../../src/export/client";
let files: ReturnType<typeof syntheticFiles>;
test.beforeAll(() => {
  files = syntheticFiles();
});
test.afterAll(() => files.cleanup());
test("exportação: biblioteca, composição, destino, fila e confirmação (IPC simulado)", async ({
  page,
}) => {
  await mockEditorDesktop(page, files);
  const status: Status = {
    overview: {
      jobs: [],
      total: 0,
      finished: 0,
      waiting: 0,
      interrupted: 0,
      active: null,
    },
    error: null,
  };
  let submitted: Selection[] = [];
  const actions: string[] = [];
  await page.exposeFunction(
    "testExport",
    (request: { op: string; jobs?: Selection[]; id?: number }) => {
      if (request.op === "status") return status;
      if (request.op === "pick_destination")
        return { label: "Pasta sintética autorizada" };
      if (request.op === "diagnostic")
        return {
          available: true,
          message: "FFmpeg simulado; exportação nativa testada separadamente",
        };
      if (request.op === "enqueue") {
        submitted = request.jobs!;
        const jobs: Job[] = submitted.map((j, i) => ({
          id: i + 1,
          name: `Sintético ${j.id}`,
          output_name: `resultado_${i + 1}.mp4`,
          state: i === 0 ? "running" : "awaiting_confirmation",
          progress: i === 0 ? 0.42 : 0,
          message: "Estado de teste IPC",
          revision: 1,
        }));
        status.overview = {
          jobs,
          total: jobs.length,
          finished: 0,
          waiting: jobs.length - 1,
          interrupted: 0,
          active: jobs[0],
        };
        return { added: jobs.length };
      }
      actions.push(request.op);
      if (request.op === "cancel") {
        status.overview.jobs[0].state = "cancelled";
        status.overview.active = null;
        status.overview.finished = 1;
      }
      if (request.op === "confirm_replace")
        status.overview.jobs.find((j) => j.id === request.id)!.state = "queued";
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
  await expect(page.getByRole("dialog")).toContainText("Exportar 2 vídeo(s)");
  await page.getByRole("button", { name: "Escolher pasta de destino" }).click();
  await page.getByRole("button", { name: "Iniciar exportação" }).click();
  await expect(
    page.getByRole("heading", { name: "Fila", exact: true }),
  ).toBeVisible();
  expect(submitted.map((j) => j.id)).toEqual(["1", "2"]);
  expect(submitted[0].body.canvas).toEqual({ width: 1080, height: 1920 });
  await expect(page.getByText("42%", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Cancelar tarefa #1", exact: true })
    .click();
  await expect(page.getByText("Cancelado", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Revisar substituição #2", exact: true })
    .click();
  expect(actions).not.toContain("confirm_replace");
  await page
    .getByRole("button", { name: "Confirmar substituição", exact: true })
    .click();
  await expect(
    page.locator(".queue-job").getByText("Aguardando", { exact: true }),
  ).toBeVisible();
  expect(actions).toContain("confirm_replace");
  if (process.env.REELS_CAPTURE) {
    mkdirSync("docs/images", { recursive: true });
    await page.screenshot({
      path: "docs/images/mission4-queue.png",
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
