import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { CRETA, ROTA_DA_FIPE, entrar, novaNegociacao } from "./apoio";
import { reais } from "../src/lib/formatos.ts";

/** A tela diz o que falta e o que fazer agora, antes de a pessoa errar o clique. */
const unico = (nome: string) => `${nome} ${Date.now().toString(36)}`;
const FOTOS = process.env.FOTOS;

test("o cadastro diz o que falta, e o clique leva ao campo", async ({ page }) => {
  await entrar(page, "VENDEDOR");
  await page.route(ROTA_DA_FIPE, (r) => r.fulfill({ json: { opcoes: [] } }));
  await page.goto("/negociacoes/nova");
  await expect(page.locator("[aria-current=step]")).toContainText("Cliente e veículo");
  const botao = page.getByRole("button", { name: "Ver planos e preços" });
  await expect(page.getByText("Falta preencher: nome, celular, estado, marca, modelo e ano.")).toBeVisible();
  await expect(botao).toHaveCSS("cursor", "not-allowed");
  if (FOTOS) await page.screenshot({ path: `${FOTOS}/falta.png`, fullPage: true });

  await page.getByLabel("Nome").fill("Marina Duarte");
  await page.getByLabel("Celular com WhatsApp").fill("119555");
  await expect(page.getByText("Falta preencher: estado, marca, modelo e ano. Confira: celular.")).toBeVisible();
  await botao.click();
  await expect(page.getByLabel("Celular com WhatsApp")).toBeFocused();
});

test("a negociação manda a proposta no próprio passo, para o celular corrigido", async ({ page, browser }) => {
  await entrar(page, "VENDEDOR");
  const cliente = unico("Cliente do Passo");
  await novaNegociacao(page, cliente, CRETA);
  await expect(page.locator("[aria-current=step]")).toContainText("Planos e preços");
  const negociacao = page.url().replace(/\/cotar$/, "");
  await page.getByRole("button", { name: "Gerar cotação" }).click();
  await expect(page.getByText("Cotação gerada.")).toBeVisible();
  await expect(page.locator("[aria-current=step]")).toContainText("Enviar a proposta");
  const cotacao = page.url().replace(/\?.*$/, "");
  const proposta = (await page.getByRole("link", { name: "Ver a proposta" }).getAttribute("href")) ?? "";

  // O vendedor digitou o número errado e corrigiu depois de cotar.
  await page.goto(`${negociacao}/editar`);
  await page.getByLabel("Celular com WhatsApp").fill("11955550163");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(cliente);
  const enviar = page.getByRole("link", { name: "Enviar a proposta", exact: true });
  const zap = decodeURIComponent((await enviar.getAttribute("href")) ?? "");
  expect(zap).toContain("https://wa.me/5511955550163");
  expect(zap).toContain(proposta);
  if (FOTOS) await page.screenshot({ path: `${FOTOS}/passo-enviar.png`, fullPage: true });
  await page.goto(cotacao);
  await expect(page.getByRole("link", { name: "Enviar no WhatsApp" })).toHaveAttribute("href", /5511955550163/);

  // O cliente abriu: o passo muda de enviar para chamar.
  const celular = await (await browser.newContext()).newPage();
  await celular.goto(proposta);
  await celular.waitForTimeout(800);
  await celular.close();
  await page.goto(negociacao);
  await expect(page.getByText("O cliente já abriu a proposta: chame agora.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Chamar no WhatsApp" })).toHaveCount(1);
  if (FOTOS) await page.screenshot({ path: `${FOTOS}/passo-chamar.png`, fullPage: true });

  const anotar = page.getByRole("button", { name: "Anotar" });
  await expect(anotar).toBeDisabled();
  await page.getByLabel("Anotação").fill("Pediu para ligar às 15h");
  await anotar.click();
  await expect(page.getByRole("listitem").filter({ hasText: "Pediu para ligar às 15h" })).toBeVisible();
  await expect(anotar).toBeDisabled();

  // Vendida: o histórico para de dizer "a escolher" e mostra o valor fechado.
  await page.locator(".pilula", { hasText: "Venda" }).click();
  await page.getByRole("dialog").getByRole("radio", { name: /Principal/ }).check();
  await page.getByRole("button", { name: "Fechar a venda" }).click();
  await expect(page.getByText("Fechou por")).toBeVisible();
  await expect(page.getByRole("link", { name: /Enviar a proposta/ })).toHaveCount(0);
  await page.goto(`/cotacoes?busca=${encodeURIComponent(cliente)}`);
  const linha = page.getByRole("row").filter({ hasText: cliente });
  await expect(linha).toContainText("Vendida");
  await expect(linha).toContainText("R$ 329,05");
  if (FOTOS) await page.screenshot({ path: `${FOTOS}/historico.png`, fullPage: true });
  await linha.getByRole("link", { name: /^Abrir/ }).click();
  await expect(page.getByRole("region", { name: "Plano Principal" })).toContainText("Vendido");
});

test("a proposta mostra lado a lado o que um plano cobre e o outro não", async ({ page, browser }) => {
  await entrar(page, "VENDEDOR");
  await novaNegociacao(page, unico("Cliente que Compara"), CRETA);
  const naCotacao = page.getByRole("region", { name: "O que muda de um plano para o outro" });
  await expect(naCotacao.getByRole("row", { name: /^Carro reserva/ })).toContainText("Não inclui");
  // Marcou o adicional: deixa de faltar, e a tela diz que é adicional.
  const essencial = page.getByRole("region", { name: "Plano Essencial" });
  await essencial.getByLabel(/Carro reserva: \+15 dias/).check();
  await expect(naCotacao.getByRole("row", { name: /^Carro reserva/ })).toContainText("+15 diasAdicional");
  await essencial.getByLabel(/Carro reserva: \+15 dias/).uncheck();
  if (FOTOS) await page.screenshot({ path: `${FOTOS}/comparar-cotar.png`, fullPage: true });
  await page.getByRole("button", { name: "Gerar cotação" }).click();
  const link = (await page.getByRole("link", { name: "Ver a proposta" }).getAttribute("href")) ?? "";

  const proposta = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await proposta.goto(link);
  const muda = proposta.getByRole("region", { name: "O que muda de um plano para o outro" });
  await expect(muda.getByRole("row")).toHaveCount(7);
  for (const [linha, doEssencial, doPrincipal] of [
    [/^Carro reserva/, "Não inclui", "Até 30 dias"],
    [/^Vidro lateral/, "Não inclui", "50%"],
    [/^Terceiros/, "Até R$30.000,00 de prejuízo", "Até R$100.000,00 de prejuízo"],
  ] as const) {
    const celulas = muda.getByRole("row", { name: linha }).getByRole("cell");
    await expect(celulas).toHaveText([doEssencial, doPrincipal]);
  }
  const comuns = proposta.getByRole("region", { name: "Os dois planos têm" });
  await expect(comuns.getByRole("listitem")).toHaveCount(15);
  if (FOTOS) await proposta.screenshot({ path: `${FOTOS}/comparar-1280.png`, fullPage: true });

  // No celular os planos continuam lado a lado, sem rolar para os lados.
  for (const width of [390, 320]) {
    await proposta.setViewportSize({ width, height: 800 });
    const [um, outro] = await muda.getByRole("row", { name: /^Terceiros/ }).locator("td")
      .evaluateAll((tds) => tds.map((td) => td.getBoundingClientRect().top));
    expect(um).toBe(outro);
    const sobra = await proposta.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(sobra, `${width}px`).toBeLessThanOrEqual(0);
    if (FOTOS) await proposta.screenshot({ path: `${FOTOS}/comparar-${width}.png`, fullPage: true });
  }
  await proposta.setViewportSize({ width: 1280, height: 900 });
  const pdf = await proposta.pdf({ preferCSSPageSize: true, format: "A4", path: FOTOS && `${FOTOS}/comparar.pdf` });
  expect(pdf.toString("latin1").match(/\/Type\s*\/Page(?!s)/g), "impressa, cabe em uma folha").toHaveLength(1);
});

test("dá para trocar o valor da FIPE sem perder o veículo, e voltar", async ({ page }) => {
  await entrar(page, "VENDEDOR");
  await page.goto("/negociacoes/nova");
  await page.getByLabel("Nome").fill(unico("Cliente do Outro Valor"));
  await page.getByLabel("Celular com WhatsApp").fill("11955550142");
  await page.getByLabel("Estado onde circula").selectOption({ label: "São Paulo" });
  for (const [campo, opcao] of [["Marca", "BMW"], ["Modelo", /^X2 SDRIVE/], ["Ano do modelo", "2021 Flex"]] as const) {
    await page.getByLabel(campo, { exact: true }).click();
    await page.getByRole("option", { name: opcao }).click();
  }
  const valor = page.getByLabel("Valor FIPE");
  await expect(valor).toHaveValue("167.368,00");
  await expect(valor).not.toBeEditable();

  await page.getByRole("button", { name: "Usar outro valor" }).click();
  await expect(valor).toBeFocused();
  await valor.fill("140.000,00");
  await expect(page.getByText(/Digitado por você\. A FIPE de dezembro de 2026 diz/)).toContainText("R$ 167.368,00");
  if (FOTOS) await page.screenshot({ path: `${FOTOS}/outro-valor.png`, fullPage: true });
  await page.getByRole("button", { name: "Voltar ao valor da FIPE" }).click();
  await expect(valor).toHaveValue("167.368,00");
  await expect(valor).not.toBeEditable();

  // O valor digitado é o que cota: 140 mil cabe na tabela, e o da FIPE passa do teto.
  await page.getByRole("button", { name: "Usar outro valor" }).click();
  await valor.fill("140.000,00");
  await page.getByRole("button", { name: "Ver planos e preços" }).click();
  await expect(page.getByRole("region", { name: "Plano Principal" })).toBeVisible();
});

test("cada caso da Conferência se repete na tela e dá o mesmo resultado", async ({ page }) => {
  test.setTimeout(120_000);
  const { casos } = JSON.parse(readFileSync("docs/teste/dados.json", "utf8")).casos_de_conferencia;
  await entrar(page, "ADMIN");
  for (const caso of casos) {
    await page.goto("/configuracao/conferencia");
    await page.getByRole("link", { name: `Repetir o caso ${caso.id} na tela` }).click();
    await page.getByRole("button", { name: "Ver planos e preços" }).click();
    await expect(page.getByText(`Caso ${caso.id} da Conferência.`)).toBeVisible();
    await expect(page.getByLabel("Data da cotação")).toHaveValue(caso.entrada.data);
    if (FOTOS) await page.screenshot({ path: `${FOTOS}/caso-${caso.id}.png`, fullPage: true });
    if (caso.esperado.status === "ok") {
      for (const p of caso.esperado.planos) {
        await expect(page.getByRole("region", { name: new RegExp(`^Plano ${p.plano}$`, "i") }))
          .toContainText(`${reais(p.mensalidade_final_centavos)} por mês`);
      }
    } else {
      await expect(page.getByText(caso.id === "P06"
        ? "Fora da tabela: acima do teto" : "Fora da tabela: sem plano para esse veículo")).toBeVisible();
      await expect(page.getByRole("button", { name: "Gravar fora da tabela" })).toBeEnabled();
    }
  }
});

test("o vendedor não abre um caso da Conferência pelo endereço", async ({ page }) => {
  await entrar(page, "VENDEDOR");
  await page.goto("/negociacoes/nova?caso=P06");
  await expect(page.getByLabel("Nome")).toHaveValue("");
});
