import { expect, test } from "@playwright/test";
import { CRETA, entrar, novaNegociacao } from "./apoio";

/** Os números da equipe: o administrador filtra e lê, e o vendedor não chega nem pelo endereço. */
const FOTOS = process.env.FOTOS;
const cliente = `Cliente do Painel ${Date.now().toString(36)}`;

test("a venda de hoje aparece no painel, com filtro no endereço", async ({ page }) => {
  await entrar(page, "VENDEDOR");
  await novaNegociacao(page, cliente, CRETA);
  const negociacao = page.url().replace(/\/cotar$/, "");
  await page.getByRole("button", { name: "Gerar cotação" }).click();
  await expect(page.getByText("Cotação gerada.")).toBeVisible();
  await page.goto(negociacao);
  await page.locator(".pilula", { hasText: "Venda" }).click();
  await page.getByRole("dialog").getByRole("radio", { name: /Principal/ }).check();
  await page.getByRole("button", { name: "Fechar a venda" }).click();
  await expect(page.getByText("Fechou por")).toBeVisible();

  await page.context().clearCookies();
  await entrar(page, "ADMIN");
  await expect(page.getByRole("region", { name: "Vendas do mês" })).toContainText("Quem mais vendeu");
  await page.getByRole("link", { name: "Vendas", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vendas");
  await expect(page.getByRole("region", { name: "Vendas por dia" })).toBeVisible();
  if (FOTOS) await page.screenshot({ path: `${FOTOS}/vendas.png`, fullPage: true });

  await page.locator(".pilula", { hasText: "Hoje" }).click();
  await expect(page).toHaveURL(/periodo=hoje/);
  await expect(page.getByRole("region", { name: "Últimas vendas" })).toContainText(cliente);

  // Clicar no nome filtra a tela inteira, e o endereço guarda o filtro.
  await page.getByRole("region", { name: "Quem vendeu" }).getByRole("link", { name: "Vitor Vendedor" }).click();
  await expect(page).toHaveURL(/vendedor=/);
  await expect(page.getByLabel("Vendedor", { exact: true })).not.toHaveValue("");
  await page.getByLabel("Tipo de veículo").selectOption({ label: "Caminhões" });
  await expect(page.getByRole("region", { name: "Fechamento do período" })).toContainText("R$ 0,00");
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(page).not.toHaveURL(/vendedor=|tipo=/);
  await expect(page.getByRole("region", { name: "Últimas vendas" })).toContainText(cliente);
});

test("o gráfico responde ao mouse e ao teclado, e os números saem em tabela", async ({ page }) => {
  await entrar(page, "ADMIN");
  await page.goto("/vendas?periodo=semana");
  const quadro = page.getByRole("region", { name: "Vendas por dia" });
  const grafico = quadro.getByRole("group", { name: /^Gráfico/ });
  await grafico.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(quadro.getByRole("status")).toContainText(/\d+ vendas?/);
  await page.keyboard.press("Tab");
  await expect(quadro.getByRole("status")).toHaveCount(0);
  await quadro.locator(".grafico-coluna").last().hover();
  await expect(quadro.getByRole("status")).toContainText(/\d+ vendas?/);
  await quadro.getByText("Ver os números").click();
  await expect(quadro.getByRole("table")).toContainText("Mensalidades");

  await page.locator(".pilula", { hasText: "Dinheiro" }).click();
  await expect(page.getByRole("region", { name: "Mensalidades vendidas por dia" })).toBeVisible();
});

test("datas escolhidas, e as tortas não passam", async ({ page }) => {
  await entrar(page, "ADMIN");
  await page.goto("/vendas");
  await page.locator(".pilula", { hasText: "Escolher datas" }).click();
  await page.getByLabel("De", { exact: true }).fill("2026-12-10");
  await page.getByLabel("Até", { exact: true }).fill("2026-12-01");
  await expect(page.getByText("A data final precisa vir depois da inicial.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Ver esse período" })).toBeDisabled();
  await page.getByLabel("De", { exact: true }).fill("2025-03-01");
  await page.getByLabel("Até", { exact: true }).fill("2025-03-20");
  await page.getByRole("button", { name: "Ver esse período" }).click();
  await expect(page.getByRole("region", { name: "Fechamento do período" })).toContainText("1 a 20 de março de 2025");
  await expect(page.getByRole("region", { name: "Últimas vendas" }).or(page.getByText("Nenhuma venda nesse período.")).first()).toBeVisible();
  // Endereço mexido à mão não derruba a tela.
  await page.goto("/vendas?periodo=datas&de=x&ate=y&vendedor=1&base=%27%3B&medida=9");
  await expect(page.locator(".pilula", { hasText: "Este mês" }).getByRole("radio")).toBeChecked();
});

test("o vendedor não vê a tela nem o atalho", async ({ page }) => {
  await entrar(page, "VENDEDOR");
  await expect(page.getByRole("link", { name: "Vendas", exact: true })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Vendas do mês" })).toHaveCount(0);
  await page.goto("/vendas");
  await expect(page.getByRole("heading", { name: /^Olá/ })).toBeVisible();
});

test("no celular, nada passa da borda", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await entrar(page, "ADMIN");
  for (const rota of ["/", "/vendas", "/vendas?periodo=trimestre&medida=valor", "/vendas?periodo=hoje"]) {
    await page.goto(rota);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), rota).toBeLessThanOrEqual(0);
  }
});
