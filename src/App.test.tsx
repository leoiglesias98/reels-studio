import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect } from "vitest";
import { App, pages } from "./App";
describe("fundação", () => {
  it("apresenta Estúdio e importação indisponível", () => {
    render(<App />);
    expect(
      screen.getByRole("heading", { name: "Estúdio", level: 1 }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Importar vídeos" }),
    ).toBeDisabled();
  });
  it("navega pelas áreas funcionais por teclado e expõe estados honestos", async () => {
    const user = userEvent.setup();
    render(<App />);
    for (const page of pages) {
      const button = screen.getByRole("button", { name: page });
      button.focus();
      await user.keyboard("{Enter}");
      expect(
        screen.getByRole("heading", { name: page, level: 1 }),
      ).toBeVisible();
      expect(button).toHaveAttribute("aria-current", "page");
    }
    expect(
      screen.getByText("SQLite local: modelos, recursos e última sessão"),
    ).toBeVisible();
  });
  it("abre a biblioteca pelo cartão", async () => {
    render(<App />);
    await userEvent.click(
      screen.getByRole("button", { name: "Explorar biblioteca →" }),
    );
    expect(
      screen.getByRole("button", { name: "Importar vídeos" }),
    ).toBeDisabled();
  });
});
