import { expect, test } from "@playwright/test";
import { CRETA, entrar, novaNegociacao } from "./apoio";

/** Nenhuma tela rola para o lado. Tabela larga rola só dentro da moldura dela. */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test("nenhuma tela rola para o lado no celular, no tablet nem no notebook pequeno", async ({ page }) => {
  test.setTimeout(180_000);
  await entrar(page, "ADMIN");
  // Nome sem espaço nenhum: o cliente escreve o que quiser no site, e a tela tem de aguentar.
  const semFim = "W".repeat(60);
  await novaNegociacao(page, `Cliente ${semFim}`, { ...CRETA, modelo: `Creta Attitude 1.6 16V Flex Aut. ${semFim}` });
  const cotar = new URL(page.url()).pathname;
  await page.goto(cotar.replace(/cotar$/, "editar"));
  await page.getByLabel("Modelo", { exact: true }).fill(CRETA.modelo);
  await page.getByRole("button", { name: /^Salvar/ }).click();
  await expect(page).not.toHaveURL(/editar$/);
  await page.goto(cotar);
  // A linha mais larga do Histórico: vencida e sem plano escolhido. Ela fica na primeira página.
  await page.getByLabel("Data da cotação").fill("2026-11-20");
  await page.getByRole("button", { name: "Gerar cotação" }).click();
  await expect(page.getByText("Cotação gerada.")).toBeVisible();
  await page.goto(cotar);
  await page.getByRole("button", { name: "Gerar cotação" }).click();
  await expect(page.getByText("Cotação gerada.")).toBeVisible();
  const cotacao = new URL(page.url()).pathname;
  const telas = [
    "/cote", "/", "/vendas", "/vendas?periodo=trimestre&medida=valor", "/negociacoes", "/negociacoes?busca=Ninguem+Com+Esse+Nome", "/negociacoes/nova", cotar, cotar.replace(/\/cotar$/, ""),
    cotar.replace(/\/cotar$/, "/editar"), cotacao, "/cotacoes", "/perfil",
    ...["regionais", "bases", "servicos", "adicionais", "planos", "planos/principal", "tabelas",
      "tabelas/sudeste-2026-09-30", "usuarios", "conferencia"].map((t) => `/configuracao/${t}`),
  ];
  const largas: string[] = [];
  const comZoom = new Set<string>();
  for (const largura of [1024, 768, 390, 320]) {
    await page.setViewportSize({ width: largura, height: 844 });
    for (const tela of telas) {
      await page.goto(tela);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (sobra > 0) largas.push(`${tela} em ${largura}px: ${sobra}px`);
      const fora = await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll("main .cartao > table")].map((t) => {
        const cartao = t.parentElement!;
        return t.getBoundingClientRect().right - cartao.getBoundingClientRect().right + parseFloat(getComputedStyle(cartao).paddingRight);
      })));
      if (fora > 1) largas.push(`${tela} em ${largura}px: a tabela passa ${Math.round(fora)}px do cartão`);
      // Letra menor que 16px num campo faz o iPhone dar zoom ao tocar, e a tela sai do lugar.
      for (const campo of await page.evaluate(() =>
        [...document.querySelectorAll<HTMLInputElement>("main :is(input:not([type=radio], [type=checkbox], [type=hidden]), select, textarea)")]
          .filter((c) => c.tabIndex >= 0 && parseFloat(getComputedStyle(c).fontSize) < 16)
          .map((c) => c.getAttribute("aria-label") ?? c.name),
      )) comZoom.add(`${tela}: ${campo}`);
    }
  }
  expect(largas).toEqual([]);
  expect([...comZoom]).toEqual([]);

  // O menu do celular abre, leva à tela e fecha.
  await page.getByRole("button", { name: /menu/i }).click();
  await page.getByRole("link", { name: "Funil" }).click();
  await expect(page.getByRole("heading", { name: "Funil" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Histórico e propostas" })).toBeHidden();
});
