import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { mockEditorDesktop, syntheticFiles } from "./editor-fixtures";
import { defaultComposition } from "../../src/editor/model";
import type { Request } from "../../src/presets/client";
const files = syntheticFiles();
test.afterAll(() => files.cleanup());
const names = [
  "Luz e movimento",
  "Arquitetura em perspectiva",
  "Estudo de cores",
  "Composição vertical",
];
const entries = Array.from({ length: 116 }, (_, i) => ({
  id: String(i + 1),
  name: `${String(i + 1).padStart(3, "0")} - ${names[i % 4]} - série documental com nome longo para revisão.webm`,
  folder: "Lote sintético isolado",
  size: 12800000 + i * 100,
}));
for (const viewport of [
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
]) {
  test(`M8C: auditoria reproduzível de cinco telas / ${viewport.width}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await mockEditorDesktop(page, files);
    let thumbnailMissing = true;
    let thumbnailCalls = 0;
    await page.exposeFunction(
      "testLibrary",
      (command: string, args: { id?: string }) => {
        if (command === "import_next")
          return { entries, errors: [], duplicates: 0, skipped: 0, done: true };
        if (command === "thumbnail_video") {
          thumbnailCalls++;
          if (args.id === "3" && thumbnailMissing)
            throw new Error("Mídia sintética ausente");
          return Array.from(
            readFileSync(
              Number(args.id) % 2 ? files.landscape.png : files.portrait.png,
            ),
          );
        }
        if (command === "analyze_video") {
          if (args.id === "116")
            throw new Error("Arquivo sintético corrompido. Importe novamente.");
          const portrait = Number(args.id) % 2 === 0;
          return {
            duration: 2,
            width: portrait ? 90 : 160,
            height: portrait ? 160 : 90,
            aspect_ratio: portrait ? 9 / 16 : 16 / 9,
            orientation: portrait ? "Vertical" : "Horizontal",
            fps: 25,
            codec: "vp8",
            size: 12800000,
            has_audio: false,
            rotation: 0,
          };
        }
      },
    );
    const models = [
      {
        id: 1,
        name: "Minha série • identidade própria",
        revision: 1,
        updated: 1,
      },
    ];
    const draft = defaultComposition();
    draft.texts[0].text = "LUZ & MOVIMENTO";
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
        const states = [
          "running",
          "queued",
          "completed",
          "failed",
          "cancelled",
        ];
        const jobs = states.map((state, i) => ({
          id: i + 1,
          state,
          name: entries[i].name,
          output_name: `00${i + 1} - Série autoral.mp4`,
          progress: state === "running" ? 0.42 : 0,
          message:
            state === "failed"
              ? "Mídia sintética ausente. Importe novamente antes de reiniciar."
              : state === "running"
                ? "Processando vídeo sintético"
                : "Registro sintético de auditoria",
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
    await expect(
      page.getByText("115 analisados", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Estúdio", exact: true }).click();
    await page
      .getByRole("button", { name: "Limpar seleção", exact: true })
      .click();
    for (const item of entries.slice(0, 12))
      await page.getByLabel(`Selecionar ${item.name}`, { exact: true }).check();
    await page.getByRole("button", { name: "Textos", exact: true }).click();
    await page
      .getByLabel("Título superior", { exact: true })
      .fill("LUZ & MOVIMENTO");
    await page
      .getByRole("button", { name: "Aplicar a 12 selecionados", exact: true })
      .click();
    await page.getByRole("button", { name: "Em edição", exact: true }).click();
    if (process.env.REELS_CAPTURE_M8C !== "before") {
      const models = page.getByRole("button", { name: /Abrir modelos/ });
      await models.focus();
      await page.keyboard.press("Enter");
      await expect(
        page.getByLabel("Buscar modelos", { exact: true }),
      ).toBeVisible();
      await page.getByLabel("Buscar modelos", { exact: true }).focus();
      await page.keyboard.press("Escape");
      await expect(models).toBeFocused();
      await expect(
        page.getByLabel("Buscar modelos", { exact: true }),
      ).toBeHidden();
    }
    const metrics: unknown[] = [];
    for (const [name, key] of [
      ["Estúdio", "studio"],
      ["Biblioteca", "library"],
      ["Modelos", "models"],
      ["Fila", "queue"],
      ["Configurações", "settings"],
    ]) {
      await page.getByRole("button", { name, exact: true }).click();
      await page.evaluate(async () => {
        await document.fonts.ready;
        window.scrollTo(0, 0);
      });
      if (key === "library")
        await expect(page.locator(".media-card")).toHaveCount(24);
      await expect(
        page.getByRole("heading", { name, exact: true, level: 1 }),
      ).toBeVisible();
      if (process.env.REELS_CAPTURE_M8C) {
        await page.waitForTimeout(600); // allow asynchronous thumbnail/frame drawing before evidence
        mkdirSync("docs/images", { recursive: true });
        await page.screenshot({
          path: `docs/images/mission8c-${process.env.REELS_CAPTURE_M8C}-${viewport.width}-${key}.png`,
          animations: "disabled",
        });
      }
      const metric = await page.evaluate(() => ({
        page: document.querySelector("h1")?.textContent,
        width: innerWidth,
        height: innerHeight,
        scrollWidth: document.documentElement.scrollWidth,
        scrollHeight: document.documentElement.scrollHeight,
        canvas: (() => {
          const r = document.querySelector("canvas")?.getBoundingClientRect();
          return r
            ? { x: r.x, y: r.y, width: r.width, height: r.height }
            : null;
        })(),
      }));
      metrics.push(metric);
      expect(
        metric.scrollWidth,
        `${name}: overflow global`,
      ).toBeLessThanOrEqual(viewport.width);
      if (key === "studio" && process.env.REELS_CAPTURE_M8C !== "before") {
        // Metadata and real served frames must agree beyond the first two records.
        for (const [index, expected] of [
          [1, [90, 160]],
          [4, [160, 90]],
          [0, [160, 90]],
        ] as const) {
          await page
            .getByRole("button", {
              name: `Visualizar ${entries[index].name}`,
              exact: true,
            })
            .click();
          await expect
            .poll(() =>
              page
                .locator("video.composition-source")
                .evaluate((el) => [
                  (el as HTMLVideoElement).videoWidth,
                  (el as HTMLVideoElement).videoHeight,
                ]),
            )
            .toEqual([...expected]);
        }
        await page
          .getByRole("button", { name: "Em edição", exact: true })
          .click();
      }
      if (key === "library") {
        if (process.env.REELS_CAPTURE_M8C !== "before") {
          const card = page.locator(".media-card").filter({
            has: page.getByRole("heading", {
              name: entries[2].name,
              exact: true,
            }),
          });
          await expect(card).toContainText("Miniatura indisponível");
          thumbnailMissing = false;
          const count = thumbnailCalls;
          await card
            .getByRole("button", {
              name: `Tentar miniatura de ${entries[2].name}`,
              exact: true,
            })
            .click();
          await expect(card.locator(".thumbnail img")).toBeVisible();
          expect(thumbnailCalls).toBeGreaterThan(count);
          await page.getByLabel("Buscar vídeo", { exact: true }).fill("001 -");
          await expect(page.locator(".media-card")).toHaveCount(1);
          await expect(
            page.getByLabel(`Selecionar ${entries[0].name} para exportar`, {
              exact: true,
            }),
          ).toBeChecked();
          await page.getByLabel("Buscar vídeo", { exact: true }).fill("");
        }
        await page
          .getByRole("button", { name: "Próxima", exact: true })
          .click();
        await expect(page.locator(".export-toolbar")).toContainText(
          "12 vídeos selecionados",
        );
        await page
          .getByRole("button", { name: "Anterior", exact: true })
          .click();
        await expect(
          page.getByLabel(`Selecionar ${entries[0].name} para exportar`, {
            exact: true,
          }),
        ).toBeChecked();
      }
      if (key === "queue") {
        await page
          .getByRole("button", { name: "Erros 1", exact: true })
          .click();
        await expect(page.locator(".queue-job")).toHaveCount(1);
        await expect(page.locator(".queue-job")).toContainText(
          "Mídia sintética ausente",
        );
      }
    }
    if (process.env.REELS_CAPTURE_M8C) {
      mkdirSync("work", { recursive: true });
      writeFileSync(
        `work/mission8c-${process.env.REELS_CAPTURE_M8C}-${viewport.width}-metrics.json`,
        JSON.stringify(metrics, null, 2),
      );
    }
  });
}

test("M8C: teclado, contraste dos tokens e cinco áreas em DPI/janelas comuns", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 1600, height: 900 },
    deviceScaleFactor: 1.25,
  });
  try {
    const page = await context.newPage();
    await mockEditorDesktop(page, files);
    await page.goto("/");
    await page
      .getByRole("button", { name: "Importar vídeos", exact: true })
      .click();
    await expect(page.getByText("3 analisados", { exact: true })).toBeVisible();
    for (const [width, height] of [
      [1600, 900],
      [1093, 614],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      for (const name of [
        "Estúdio",
        "Biblioteca",
        "Modelos",
        "Fila",
        "Configurações",
      ]) {
        const button = page.getByRole("button", { name, exact: true });
        await button.focus();
        await page.keyboard.press("Enter");
        await expect(button).toHaveAttribute("aria-current", "page");
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          `${name} / ${width}`,
        ).toBe(true);
      }
    }
    const pairs = await page.evaluate(() => {
      const probe = document.createElement("div");
      document.body.appendChild(probe);
      const resolve = (value: string) => {
        probe.style.color = value;
        return getComputedStyle(probe)
          .color.match(/[\d.]+/g)!
          .slice(0, 3)
          .map(Number);
      };
      const root = getComputedStyle(document.documentElement);
      const pairs = [
        [resolve("var(--text)"), resolve("#171922")],
        [resolve("var(--muted)"), resolve("#211c2d")],
        [resolve("var(--subtle)"), resolve("#171922")],
        [resolve("#1b102e"), resolve("#bd99ef")],
        [resolve("#d1b4fa"), resolve("#171922")],
      ];
      // Ensure token resolution actually succeeded rather than matching empty colors.
      if (!root.getPropertyValue("--muted")) throw new Error("Tokens ausentes");
      probe.remove();
      return pairs;
    });
    const luminance = (rgb: number[]) =>
      rgb
        .map((n) => {
          const s = n / 255;
          return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        })
        .reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0);
    for (const [a, b] of pairs) {
      const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      expect((l1 + 0.05) / (l2 + 0.05)).toBeGreaterThanOrEqual(4.5);
    }
    await page
      .getByLabel("Densidade da interface", { exact: true })
      .selectOption("compact");
    await expect(page.locator(".app")).toHaveAttribute(
      "data-density",
      "compact",
    );
  } finally {
    await context.close();
  }
});
