import { test, expect } from "@playwright/test";
test("navegação da interface web sem requisições externas", async ({
  page,
}) => {
  const external: string[] = [];
  page.on("request", (request) => {
    if (!new URL(request.url()).hostname.match(/^(127\.0\.0\.1|localhost)$/))
      external.push(request.url());
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Estúdio", exact: true }),
  ).toBeVisible();
  for (const name of ["Biblioteca", "Fila", "Configurações"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
  }
  expect(external).toEqual([]);
});
