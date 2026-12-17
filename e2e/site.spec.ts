import { randomInt, randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { entrar, noBanco } from "./apoio";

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
async function escolherVeiculo(p: Page, opcoes: string[]) {
  for (const [i, campo] of ["Marca", "Modelo", "Ano do modelo"].entries()) {
    await p.getByRole("combobox", { name: campo, exact: true }).click();
    await p.getByRole("option", { name: opcoes[i] }).click();
  }
}
/** Passo 1. O contato é guardado ao clicar em Continuar. */
async function identificar(p: Page, nome: string, celular = fone()) {
  await p.getByLabel("Seu nome").fill(nome);
  await p.getByLabel("Seu WhatsApp").fill(celular);
  await p.getByLabel("Estado onde o veículo circula").selectOption({ label: "São Paulo" });
  await p.getByLabel(/Aceito que um vendedor/).check();
  await p.getByRole("button", { name: "Continuar" }).click();
  await expect(p.getByRole("heading", { name: "Qual é o veículo?" })).toBeFocused();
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
  await identificar(p, nome, "11955550177");
  await expect(p.getByText("Passo 2 de 2")).toBeInViewport();

  // Antes do veículo e do preço, o vendedor já tem o contato.
  await page.goto("/negociacoes");
  const novo = page.getByRole("region", { name: "Novo lead", exact: true }).getByRole("listitem").filter({ hasText: nome });
  await expect(novo).toContainText("Veio do site");
  await expect(novo).toContainText("Ainda não escolheu o veículo");

  await escolherVeiculo(p, CRETA);
  await expect(p.getByText("Valor na FIPE de dezembro de 2026")).toBeVisible();
  expect(await semSobra(p), "o passo 2 não rola para o lado").toBeLessThanOrEqual(0);
  await p.getByRole("button", { name: "Ver os meus preços" }).click();

  // O mesmo preço do caso P01, sem ninguém da equipe no meio.
  await expect(p).toHaveURL(/\/p\/[0-9a-f-]{36}$/);
  await expect(p.getByRole("region", { name: "Plano Essencial" })).toContainText("R$ 275,05");
  await expect(p.getByRole("region", { name: "Plano Principal" })).toContainText("R$ 329,05");
  expect(problemas).toEqual([]);

  await page.goto("/");
  const chegaram = page.locator("section", { has: page.getByRole("heading", { name: "Chegaram pelo site" }) });
  await expect(chegaram).toBeVisible();
  // A mesma ficha andou para Cotação: não ficou uma cópia em Novo lead.
  await page.goto("/negociacoes");
  const ficha = page.getByRole("listitem").filter({ hasText: nome });
  await expect(ficha).toHaveCount(1);
  await expect(page.getByRole("region", { name: "Cotação", exact: true }).getByText(nome)).toBeVisible();
  await expect(ficha).toContainText("Veio do site");
  await ficha.getByRole("link", { name: nome }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(nome);
  for (const dado of ["(11) 95555-0177", "Creta Attitude 1.6 16V Flex Aut.", "R$ 77.829,00", "São Paulo", "Aceitou o contato em"]) {
    await expect(page.locator("dl")).toContainText(dado);
  }
  await expect(page.getByText("O cliente chegou pelo site")).toBeVisible();
  const zap = decodeURIComponent((await page.getByRole("link", { name: "Chamar no WhatsApp" }).getAttribute("href")) ?? "");
  expect(zap).toContain("https://wa.me/5511955550177");
  expect(zap).toContain("Recebi o seu pedido de cotação do Hyundai Creta");
});

test("sem link pessoal, a moto também sai com preço", async ({ page }) => {
  const p = await comoCliente(page, 1280);
  // Pela página principal, sem o /cote no endereço.
  await p.goto("/");
  await p.getByRole("radiogroup", { name: "Veículo na pista" }).getByRole("radio", { name: "Moto" }).check();
  await identificar(p, unico("Cliente da Moto"));
  expect(new URL(p.url()).pathname).toBe("/");
  // A moto foi escolhida na pista, no meio da página: o formulário já chega com ela marcada.
  await expect(p.getByRole("radiogroup", { name: "Tipo do veículo" }).getByRole("radio", { name: "Moto" })).toBeChecked();
  await escolherVeiculo(p, ["HONDA", "BIZ 125/125i Flex", "2022 Flex"]);
  await p.getByRole("button", { name: "Ver os meus preços" }).click();
  await expect(p.getByRole("region", { name: "Plano Motocicleta" })).toBeVisible();
});

test("fora da tabela: o cliente sabe o motivo e o vendedor recebe o contato", async ({ page }) => {
  await entrar(page, "VENDEDOR");
  const nome = unico("Cliente do X2");
  const p = await comoCliente(page);
  await p.goto(await linkDoVendedor(page));
  await identificar(p, nome);
  await escolherVeiculo(p, ["BMW", "X2 SDRIVE 20i 2.0/2.0 TB A. Flex 16V Aut", "2021 Flex"]);
  await p.getByRole("button", { name: "Ver os meus preços" }).click();
  await expect(p.getByText("Pedido recebido")).toBeVisible();
  await expect(p.getByText("O valor do veículo passa do limite da nossa tabela.")).toBeVisible();
  await page.goto("/negociacoes");
  await expect(page.getByRole("listitem").filter({ hasText: nome })).toContainText("Fora da tabela");

  // Outro veículo do mesmo cliente não pede o contato de novo.
  await p.getByRole("button", { name: "Cotar outro veículo" }).click();
  await escolherVeiculo(p, CRETA);
  await p.getByRole("button", { name: "Ver os meus preços" }).click();
  await expect(p.getByRole("region", { name: "Plano Principal" })).toContainText("R$ 329,05");
  await page.reload();
  await expect(page.getByRole("listitem").filter({ hasText: nome })).toHaveCount(2);
});

test("FIPE fora do ar: o cliente digita, não vê preço e o vendedor confere", async ({ page }) => {
  await entrar(page, "VENDEDOR");
  const nome = unico("Cliente Sem Fipe");
  const p = await comoCliente(page);
  await p.goto(await linkDoVendedor(page));
  await identificar(p, nome);
  await escolherVeiculo(p, [...CRETA.slice(0, 2), "2019 Flex"]);
  await expect(p.getByText(/A tabela FIPE não respondeu agora/)).toBeVisible();
  await p.getByLabel("Marca").fill("Hyundai");
  await p.getByLabel("Modelo", { exact: true }).fill("Creta 2019");
  await p.getByLabel("Ano do modelo").fill("2019");
  await p.getByLabel("Quanto vale hoje").fill("80.000,00");
  await p.getByRole("button", { name: "Ver os meus preços" }).click();
  await expect(p.getByText("Pedido recebido")).toBeVisible();
  await page.goto("/negociacoes");
  const ficha = page.getByRole("region", { name: "Novo lead", exact: true }).getByRole("listitem").filter({ hasText: nome });
  await expect(ficha).toContainText("Veio do site");
  await ficha.getByRole("link", { name: nome }).click();
  await expect(page.getByText(/o cliente digitou o veículo/)).toBeVisible();
});

test("quem desiste no passo 2 já é um contato, e o vendedor completa o veículo", async ({ page }) => {
  await entrar(page, "VENDEDOR");
  const nome = unico("Cliente Desistente");
  const p = await comoCliente(page);
  await p.goto(await linkDoVendedor(page));
  await identificar(p, nome, "11955550188");
  await p.close();

  await page.goto("/negociacoes");
  await page.getByRole("link", { name: nome }).click();
  const zap = decodeURIComponent((await page.getByRole("link", { name: "Chamar no WhatsApp" }).getAttribute("href")) ?? "");
  expect(zap).toContain("Qual é o veículo que você quer proteger?");
  await page.getByRole("link", { name: "Completar o veículo" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Completar o veículo");
  await expect(page.getByLabel("Nome")).toHaveValue(nome);
  await page.getByRole("button", { name: "Digitar o veículo à mão" }).click();
  await page.getByLabel("Marca").fill("Hyundai");
  await page.getByLabel("Modelo", { exact: true }).fill(CRETA[1]);
  await page.getByLabel("Ano do modelo").fill("2018");
  await page.getByLabel("Valor FIPE").fill("77.829,00");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("region", { name: "Plano Principal" })).toContainText("R$ 329,05");
});

test("campo em branco e falta do aceite são avisados, sem enviar nada", async ({ page }) => {
  const p = await comoCliente(page);
  let envios = 0;
  p.on("request", (r) => r.method() === "POST" && envios++);
  await p.goto("/cote");
  await p.getByRole("button", { name: "Continuar" }).click();
  for (const aviso of ["Escreva o seu nome.", "Escreva o celular com DDD.", "Escolha o estado.", "Marque para ver os preços."]) {
    await expect(p.getByText(aviso)).toBeVisible();
  }
  expect(envios).toBe(0);
  await identificar(p, unico("Cliente Apressado"));
  envios = 0;
  await p.getByRole("button", { name: "Ver os meus preços" }).click();
  await expect(p.getByText("Escolha a marca.")).toBeVisible();
  expect(envios).toBe(0);
});

test("pedido adulterado não muda o preço, robô não entra e repetição tem teto", async ({ page }) => {
  const p = await comoCliente(page);
  await p.goto("/cote");
  // Um robô preenche o campo que ninguém vê.
  const armadilha = (texto: string) =>
    p.locator("input[name=empresa]").evaluate((campo: HTMLInputElement, valor) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(campo, valor);
      campo.dispatchEvent(new Event("input", { bubbles: true }));
    }, texto);
  await armadilha("Robô Ltda");
  await p.getByLabel("Seu nome").fill("Robô");
  await p.getByLabel("Seu WhatsApp").fill(fone());
  await p.getByLabel("Estado onde o veículo circula").selectOption({ label: "São Paulo" });
  await p.getByLabel(/Aceito que um vendedor/).check();
  await p.getByRole("button", { name: "Continuar" }).click();
  await expect(p.getByText("Recarregue a página e tente de novo.")).toBeVisible();
  await armadilha("");
  await identificar(p, unico("Cliente Esperto"));
  await escolherVeiculo(p, CRETA);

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

test("com o teto diário da FIPE gasto, nem a cotação direta busca veículo novo", async ({ page }) => {
  const p = await comoCliente(page);
  await p.goto("/cote");
  await identificar(p, unico("Cliente do Teto"));
  await escolherVeiculo(p, CRETA);
  const pedido = p.waitForRequest((r) => r.method() === "POST" && Boolean(r.headers()["next-action"]));
  await p.getByRole("button", { name: "Ver os meus preços" }).click();
  const feito = await pedido;
  await expect(p.getByRole("region", { name: "Plano Principal" })).toBeVisible();

  // O mesmo envio, com outro veículo, sem passar pela tela.
  const cabecalhos = Object.fromEntries(
    Object.entries(await feito.allHeaders()).filter(([nome]) => !nome.startsWith(":") && nome !== "content-length"),
  );
  const pedir = async (veiculo: object) => {
    const [enviado] = JSON.parse(feito.postData()!);
    const data = JSON.stringify([
      { ...enviado, id: randomUUID(), chave: randomUUID(), veiculo: { ...enviado.veiculo, ...veiculo } },
    ]);
    return (await p.context().request.post(feito.url(), { headers: cabecalhos, data })).text();
  };
  await noBanco("delete from public.limites_de_uso where chave like 'fipe-busca:carro/7/%'");
  await noBanco(
    `insert into public.limites_de_uso (chave, janela_inicio, total) values ('fipe-site-no-dia', now(), 300)
     on conflict (chave) do update set janela_inicio = now(), total = 300`,
  );
  try {
    const x2 = { marca: "7", modelo: "9001", ano: "2021-5" };
    expect(await pedir(x2)).toContain("semFipe");
    expect(await pedir(x2), "insistir não pode abrir a porta").toContain("semFipe");
    const lista = () => p.context().request.get(`/api/site/fipe?${new URLSearchParams({ tipo: "carro", ...x2 })}`);
    expect((await lista()).status()).toBe(503);
    expect((await lista()).status()).toBe(503);
    // O veículo que alguém já buscou hoje sai da cópia e continua com preço.
    expect(await pedir({})).toMatch(/"token":"[0-9a-f-]{36}"/);
  } finally {
    await noBanco("delete from public.limites_de_uso where chave = 'fipe-site-no-dia'");
  }
});
