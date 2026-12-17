import { expect, test } from "@playwright/test";
import { CRETA, ROTA_DA_FIPE, entrar, novaNegociacao } from "./apoio";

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
