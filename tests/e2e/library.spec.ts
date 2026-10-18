import { test, expect } from "@playwright/test";
test("biblioteca: progresso, erros e remoção via contrato IPC simulado", async ({
  page,
}) => {
  // Test adapter is injected only by Playwright; never included in the shipped app.
  await page.addInitScript(() => {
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
          if (command === "storage_command") {
            if (args.request?.op === "list")
              return { models: [], hasSession: false };
            return null;
          }
          if (command === "probe_status")
            return { available: true, message: "ffprobe version test" };
          if (command === "begin_import") return true;
          if (command === "import_next")
            return {
              entries: [
                {
                  id: "1",
                  name: "paisagem.mp4",
                  folder: "Sintéticos",
                  size: 10000,
                },
                {
                  id: "2",
                  name: "corrompido.mp4",
                  folder: "Sintéticos",
                  size: 3,
                },
              ],
              duplicates: 1,
              skipped: 0,
              errors: [],
              done: true,
            };
          if (command === "analyze_video") {
            await new Promise((resolve) => setTimeout(resolve, 200));
            if (args.id === "2") throw new Error("Cabeçalho corrompido");
            return {
              duration: 1,
              width: 320,
              height: 180,
              aspect_ratio: 16 / 9,
              orientation: "Horizontal",
              fps: 25,
              codec: "mpeg4",
              size: 10000,
              has_audio: true,
              rotation: 0,
            };
          }
          if (command === "remove_video") return;
          throw new Error("Comando inesperado");
        },
        convertFileSrc: (id: string) => `http://media.localhost/${id}`,
      },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Biblioteca", exact: true }).click();
  await page
    .getByRole("button", { name: "Importar vídeos", exact: true })
    .click();
  await expect(page.getByRole("progressbar")).toBeVisible();
  await expect(page.getByText("1 analisados", { exact: true })).toBeVisible();
  await expect(page.getByText("Cabeçalho corrompido")).toBeVisible();
  await expect(page.getByText("320 × 180")).toBeVisible();
  await page
    .getByRole("button", { name: "Remover paisagem.mp4 da lista" })
    .click();
  await expect(page.getByRole("heading", { name: "paisagem.mp4" })).toHaveCount(
    0,
  );
  await expect(
    page.getByText("Removido da lista. O arquivo original foi preservado."),
  ).toBeVisible();
});
test("biblioteca web comunica limite do navegador e adapta layout móvel", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Biblioteca", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Importar vídeos", exact: true }),
  ).toBeDisabled();
  await expect(page.getByText(/Prévia web da interface/)).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
