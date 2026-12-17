import { expect, test } from "@playwright/test";
import { CRETA, entrar, novaNegociacao } from "./apoio";

/** Nenhuma tela rola para o lado. Tabela larga rola só dentro da moldura dela. */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test("nenhuma tela rola para o lado no celular, no tablet nem no notebook pequeno", async ({ page }) => {
  test.setTimeout(180_000);
  await entrar(page, "ADMIN");
  await novaNegociacao(page, "Cliente do Celular", CRETA);
  const cotar = new URL(page.url()).pathname;
  // A linha mais larga do Histórico: vencida e sem plano escolhido. Ela fica na primeira página.
  await page.getByLabel("Data da cotação").fill("2026-11-20");
  await page.getByRole("button", { name: "Gerar cotação" }).click();
  await expect(page.getByText("Cotação gerada.")).toBeVisible();
  await page.goto(cotar);
  await page.getByRole("button", { name: "Gerar cotação" }).click();
  await expect(page.getByText("Cotação gerada.")).toBeVisible();
  const cotacao = new URL(page.url()).pathname;
  const telas = [
    "/cote", "/", "/negociacoes", "/negociacoes?busca=Ninguem+Com+Esse+Nome", "/negociacoes/nova", cotar, cotar.replace(/\/cotar$/, ""),
    cotar.replace(/\/cotar$/, "/editar"), cotacao, "/cotacoes", "/perfil",
    ...["regionais", "bases", "servicos", "adicionais", "planos", "planos/principal", "tabelas",
      "tabelas/sudeste-2026-09-30", "usuarios", "conferencia"].map((t) => `/configuracao/${t}`),
  ];
  const largas: string[] = [];
  for (const largura of [1024, 768, 390, 320]) {
    await page.setViewportSize({ width: largura, height: 844 });
    for (const tela of telas) {
      await page.goto(tela);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (sobra > 0) largas.push(`${tela} em ${largura}px: ${sobra}px`);
    }
  }
  expect(largas).toEqual([]);

  // O menu do celular abre, leva à tela e fecha.
  await page.getByRole("button", { name: /menu/i }).click();
  await page.getByRole("link", { name: "Funil" }).click();
  await expect(page.getByRole("heading", { name: "Funil" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Histórico e propostas" })).toBeHidden();
});
