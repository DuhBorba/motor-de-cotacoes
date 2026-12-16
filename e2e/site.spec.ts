import { randomInt } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { entrar } from "./apoio";

/** O cliente cota sozinho na página pública e cai na lista do vendedor. */
const unico = (nome: string) => `${nome} ${Date.now().toString(36)}`;
const fone = () => `119${randomInt(10_000_000, 99_999_999)}`;
const CRETA = ["Hyundai", "Creta Attitude 1.6 16V Flex Aut.", "2018 Flex"];

/** Cada cliente chega de um endereço diferente, para um teste não gastar o limite do outro. */
async function comoCliente(page: Page, largura = 390) {
  const contexto = await page.context().browser()!.newContext({
    viewport: { width: largura, height: 844 }, locale: "pt-BR",
    extraHTTPHeaders: { "x-real-ip": `teste-${randomInt(1e12)}` },
  });
  const r = await contexto.request.get("/api/site/fipe?tipo=carro");
  expect((await r.json()).opcoes, "feche o servidor da porta 3000: o teste precisa da FIPE de mentira").toHaveLength(2);
  return contexto.newPage();
}
async function escolherVeiculo(p: Page, opcoes: string[], uf = "São Paulo") {
  for (const [i, campo] of ["Marca", "Modelo", "Ano do modelo"].entries()) {
    await p.getByRole("combobox", { name: campo, exact: true }).click();
    await p.getByRole("option", { name: opcoes[i] }).click();
  }
  await p.getByLabel("Estado onde ele circula").selectOption({ label: uf });
}
async function identificar(p: Page, nome: string, celular = fone()) {
  await p.getByLabel("Seu nome").fill(nome);
  await p.getByLabel("Seu WhatsApp").fill(celular);
  await p.getByLabel(/Aceito que um vendedor/).check();
}
const linkDoVendedor = async (page: Page) => {
  await page.goto("/perfil");
  return (await page.getByRole("link", { name: "Ver a página" }).getAttribute("href"))!;
};
const semSobra = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test("o cliente cota pelo link do vendedor e cai na lista dele, preenchido", async ({ page }) => {
  await entrar(page, "VENDEDOR");
  const link = await linkDoVendedor(page);
  const nome = unico("Lívia Campos");

  const p = await comoCliente(page);
  const problemas: string[] = [];
  p.on("pageerror", (e) => problemas.push(e.message));
  p.on("console", (m) => m.type() === "error" && problemas.push(m.text()));
  await p.goto(link);
  await expect(p.getByText(/^Atendimento de /)).toBeVisible();
  await escolherVeiculo(p, CRETA);
  await expect(p.getByText("Valor na FIPE de dezembro de 2026")).toBeVisible();
  await p.getByRole("button", { name: "Continuar" }).click();
  await expect(p.getByRole("heading", { name: "Para quem é a proposta?" })).toBeFocused();
  await expect(p.getByText("Passo 2 de 2")).toBeInViewport();
  expect(await semSobra(p), "o passo 2 não rola para o lado").toBeLessThanOrEqual(0);
  await identificar(p, nome, "11955550177");
  await p.getByRole("button", { name: "Ver os meus preços" }).click();

  // O mesmo preço do caso P01, sem ninguém da equipe no meio.
  await expect(p).toHaveURL(/\/p\/[0-9a-f-]{36}$/);
  await expect(p.getByRole("region", { name: "Plano Essencial" })).toContainText("R$ 275,05");
  await expect(p.getByRole("region", { name: "Plano Principal" })).toContainText("R$ 329,05");
  expect(problemas).toEqual([]);

  await page.goto("/");
  const chegaram = page.locator("section", { has: page.getByRole("heading", { name: "Chegaram pelo site" }) });
  await expect(chegaram).toBeVisible();
  await page.goto("/negociacoes");
  const ficha = page.getByRole("region", { name: "Cotação", exact: true }).getByRole("listitem").filter({ hasText: nome });
  await expect(ficha).toContainText("Veio do site");
  await ficha.getByRole("link", { name: nome }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(nome);
  for (const dado of ["(11) 95555-0177", "Creta Attitude 1.6 16V Flex Aut.", "R$ 77.829,00", "São Paulo", "Aceitou o contato em"]) {
    await expect(page.locator("dl")).toContainText(dado);
  }
  await expect(page.getByText("O cliente chegou pelo site")).toBeVisible();
  const zap = decodeURIComponent((await page.getByRole("link", { name: "Conversar" }).getAttribute("href")) ?? "");
  expect(zap).toContain("https://wa.me/5511955550177");
  expect(zap).toContain("Recebi o seu pedido de cotação do Hyundai Creta");
});

test("sem link pessoal, a moto também sai com preço", async ({ page }) => {
  const p = await comoCliente(page, 1280);
  await p.goto("/");
  await p.getByRole("radio", { name: "Moto" }).click();
  await escolherVeiculo(p, ["HONDA", "BIZ 125/125i Flex", "2022 Flex"]);
  await p.getByRole("button", { name: "Continuar" }).click();
  await identificar(p, unico("Cliente da Moto"));
  await p.getByRole("button", { name: "Ver os meus preços" }).click();
  await expect(p.getByRole("region", { name: "Plano Motocicleta" })).toBeVisible();
});

test("fora da tabela: o cliente sabe o motivo e o vendedor recebe o contato", async ({ page }) => {
  await entrar(page, "VENDEDOR");
  const nome = unico("Cliente do X2");
  const p = await comoCliente(page);
  await p.goto(await linkDoVendedor(page));
  await escolherVeiculo(p, ["BMW", "X2 SDRIVE 20i 2.0/2.0 TB A. Flex 16V Aut", "2021 Flex"]);
  await p.getByRole("button", { name: "Continuar" }).click();
  await identificar(p, nome);
  await p.getByRole("button", { name: "Ver os meus preços" }).click();
  await expect(p.getByText("Pedido recebido")).toBeVisible();
  await expect(p.getByText("O valor do veículo passa do limite da nossa tabela.")).toBeVisible();
  await page.goto("/negociacoes");
  await expect(page.getByRole("listitem").filter({ hasText: nome })).toContainText("Fora da tabela");
});

test("FIPE fora do ar: o cliente digita, não vê preço e o vendedor confere", async ({ page }) => {
  await entrar(page, "VENDEDOR");
  const nome = unico("Cliente Sem Fipe");
  const p = await comoCliente(page);
  await p.goto(await linkDoVendedor(page));
  await escolherVeiculo(p, [...CRETA.slice(0, 2), "2019 Flex"]);
  await expect(p.getByText(/A tabela FIPE não respondeu agora/)).toBeVisible();
  await p.getByLabel("Marca").fill("Hyundai");
  await p.getByLabel("Modelo", { exact: true }).fill("Creta 2019");
  await p.getByLabel("Ano do modelo").fill("2019");
  await p.getByLabel("Quanto vale hoje").fill("80.000,00");
  await p.getByRole("button", { name: "Continuar" }).click();
  await identificar(p, nome);
  await p.getByRole("button", { name: "Ver os meus preços" }).click();
  await expect(p.getByText("Pedido recebido")).toBeVisible();
  await page.goto("/negociacoes");
  const ficha = page.getByRole("region", { name: "Novo lead", exact: true }).getByRole("listitem").filter({ hasText: nome });
  await expect(ficha).toContainText("Veio do site");
  await ficha.getByRole("link", { name: nome }).click();
  await expect(page.getByText(/o cliente digitou o veículo/)).toBeVisible();
});

test("campo em branco e falta do aceite são avisados, sem enviar nada", async ({ page }) => {
  const p = await comoCliente(page);
  await p.goto("/cote");
  await p.getByRole("button", { name: "Continuar" }).click();
  await expect(p.getByText("Escolha a marca.")).toBeVisible();
  await expect(p.getByText("Escolha o estado.")).toBeVisible();
  await escolherVeiculo(p, CRETA);
  await p.getByRole("button", { name: "Continuar" }).click();
  let envios = 0;
  p.on("request", (r) => r.method() === "POST" && envios++);
  await p.getByRole("button", { name: "Ver os meus preços" }).click();
  for (const aviso of ["Escreva o seu nome.", "Escreva o celular com DDD.", "Marque para ver os preços."]) {
    await expect(p.getByText(aviso)).toBeVisible();
  }
  expect(envios).toBe(0);
});

test("pedido adulterado não muda o preço, robô não entra e repetição tem teto", async ({ page }) => {
  const p = await comoCliente(page);
  await p.goto("/cote");
  await escolherVeiculo(p, CRETA);
  await p.getByRole("button", { name: "Continuar" }).click();
  await identificar(p, unico("Cliente Esperto"));

  // Um robô preenche o campo que ninguém vê.
  await p.locator("input[name=empresa]").evaluate((campo: HTMLInputElement) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(campo, "Robô Ltda");
    campo.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await p.getByRole("button", { name: "Ver os meus preços" }).click();
  await expect(p.getByText("Recarregue a página e tente de novo.")).toBeVisible();
  await p.locator("input[name=empresa]").evaluate((campo: HTMLInputElement) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(campo, "");
    campo.dispatchEvent(new Event("input", { bubbles: true }));
  });

  // Quem mexe no pedido tenta mandar o próprio valor do veículo e da mensalidade.
  let pedido = { url: "", cabecalhos: {} as Record<string, string>, corpo: "" };
  await p.route("**/cote", async (rota) => {
    const r = rota.request();
    if (r.method() !== "POST") return rota.continue();
    const corpo = r.postData()!.replace('"modo":"fipe"', '"modo":"fipe","valor_fipe_centavos":100,"mensalidade_centavos":1');
    expect(corpo).toContain('"mensalidade_centavos":1');
    pedido = { url: r.url(), cabecalhos: await r.allHeaders(), corpo };
    return rota.continue({ postData: corpo });
  });
  await p.getByRole("button", { name: "Ver os meus preços" }).click();
  await expect(p.getByRole("region", { name: "Plano Principal" })).toContainText("R$ 329,05");
  const token = p.url().split("/").pop()!;

  // O mesmo envio repetido devolve a mesma proposta, até o teto de 10 por hora.
  const cabecalhos = Object.fromEntries(
    Object.entries(pedido.cabecalhos).filter(([nome]) => !nome.startsWith(":") && nome !== "content-length"),
  );
  const repetir = async () =>
    (await p.context().request.post(pedido.url, { headers: cabecalhos, data: pedido.corpo })).text();
  for (let i = 2; i <= 10; i++) expect(await repetir(), `envio ${i}`).toContain(token);
  expect(await repetir()).toContain("muitos pedidos seguidos");
});
