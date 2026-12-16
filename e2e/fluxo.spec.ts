import { expect, test } from "@playwright/test";
import { CRETA, entrar, novaNegociacao } from "./apoio";

const unico = (nome: string) => `${nome} ${Date.now().toString(36)}`;

test("do cliente à proposta aberta sem login, e a venda no funil", async ({ page, browser }) => {
  const problemas: string[] = [];
  page.on("pageerror", (e) => problemas.push(e.message));
  page.on("console", (m) => m.type() === "error" && problemas.push(m.text()));

  await entrar(page, "VENDEDOR");
  const cliente = unico("Marina Duarte");
  await novaNegociacao(page, cliente, CRETA);

  // Caso P01, ao centavo, na tela.
  const essencial = page.getByRole("region", { name: "Plano Essencial" });
  const principal = page.getByRole("region", { name: "Plano Principal" });
  await expect(essencial).toContainText("R$ 275,05");
  await expect(principal).toContainText("R$ 329,05");
  await expect(page.getByText("R$ 5.448,03 (7% da FIPE)")).toBeVisible();

  await principal.getByRole("radio", { name: "Escolher Principal" }).click();
  await principal.getByLabel(/Vidros em geral/).check();
  await page.getByRole("radio", { name: "10%" }).click();
  await expect(principal).toContainText("R$ 350,15"); // (329,05 + 60) × 0,9 = 350,145
  await principal.getByLabel("Adesão combinada").fill("199,90");
  await page.getByRole("button", { name: "Gerar cotação" }).click();

  await expect(page.getByText("Cotação gerada.")).toBeVisible();
  const link = await page.getByRole("link", { name: "Ver a proposta" }).getAttribute("href");
  const zap = await page.getByRole("link", { name: "Enviar no WhatsApp" }).getAttribute("href");
  expect(zap).toContain("https://wa.me/5511955550142");
  expect(decodeURIComponent(zap ?? "")).toContain(link);

  // O cliente: outro navegador, sem sessão, no celular.
  const doCliente = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const proposta = await doCliente.newPage();
  await proposta.goto(link ?? "");
  await expect(proposta.getByRole("heading", { name: /^Proposta nº \d{6}$/ })).toBeVisible();
  await expect(proposta.getByText(cliente)).toBeVisible();
  const planoNaProposta = proposta.getByRole("region", { name: "Plano Principal" });
  await expect(planoNaProposta).toContainText("Escolhido");
  await expect(planoNaProposta).toContainText("R$ 350,15");
  await expect(planoNaProposta).toContainText("Vidros em geral: 75%");
  await expect(proposta.getByText("R$ 199,90 no Principal")).toBeVisible();
  // O telefone do cliente não vai para uma página que qualquer um com o link abre.
  await expect(proposta.getByText("95555-0142")).toHaveCount(0);
  const sobra = await proposta.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra, "a proposta não rola para o lado no celular").toBeLessThanOrEqual(0);
  await proposta.waitForTimeout(800);
  await doCliente.close();

  await page.reload();
  await expect(page.getByText(/O cliente abriu a proposta uma vez/)).toBeVisible();

  await page.goto("/negociacoes");
  const coluna = (nome: string) => page.getByRole("region", { name: nome, exact: true });
  await expect(coluna("Cotação").getByText(cliente)).toBeVisible();
  await coluna("Cotação").getByText(cliente).hover();
  await page.getByLabel(`Mover ${cliente} para`).selectOption("em_negociacao");
  await expect(coluna("Em negociação").getByText(cliente)).toBeVisible();
  await page.getByLabel(`Mover ${cliente} para`).selectOption("venda");
  await page.getByRole("button", { name: "Fechar a venda" }).click();
  await expect(coluna("Venda").getByText(cliente)).toBeVisible();
  await expect(coluna("Venda")).toContainText("R$ 350,15 por mês");

  expect(problemas).toEqual([]);
});

test("acima do teto mostra o motivo, grava e não oferece proposta", async ({ page }) => {
  await entrar(page, "VENDEDOR");
  await novaNegociacao(page, unico("Cliente do Teto"), {
    uf: "São Paulo", marca: "BMW", modelo: "X2 SDRIVE 20i 2.0/2.0 TB A. Flex 16V Aut", ano: 2021,
    fipe: "167.368,00",
  });
  await expect(page.getByText("O valor FIPE passa do teto dessa categoria.")).toBeVisible();
  await expect(page.getByText(/O teto é de R\$ 150.000,00/)).toBeVisible();
  await page.getByRole("button", { name: "Gravar fora da tabela" }).click();
  await expect(page.getByText("Esse veículo não tem proposta para enviar.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver a proposta" })).toHaveCount(0);
});

test("data antiga usa a tabela daquele dia (P08)", async ({ page }) => {
  await entrar(page, "VENDEDOR");
  await novaNegociacao(page, unico("Cliente de Setembro"), {
    uf: "São Paulo", marca: "Mercedes-Benz", modelo: "CLA-200 Urban 1.6 TB 16V/Flex Aut.",
    ano: 2014, fipe: "92361",
  });
  const principal = page.getByRole("region", { name: "Plano Principal" });
  await expect(principal).toContainText("R$ 497,40");
  await page.getByLabel("Data da cotação").fill("2026-09-25");
  await expect(principal).toContainText("R$ 482,40");
  await expect(page.getByText(/válida até 02\/10\/2026/)).toBeVisible();
});

test("sem login, nada do sistema abre", async ({ page, request }) => {
  // A raiz é a página do cliente, com a mesma política de segurança das outras.
  const raiz = await page.goto("/");
  expect(new URL(page.url()).pathname).toBe("/");
  expect(raiz?.headers()["content-security-policy"]).toContain("'strict-dynamic'");
  await expect(page.getByRole("heading", { name: "Quanto custa proteger o seu veículo?" })).toBeVisible();
  for (const rota of ["/negociacoes", "/cotacoes", "/configuracao/planos", "/perfil"]) {
    await page.goto(rota);
    await expect(page, rota).toHaveURL(/\/entrar$/);
  }
  expect((await request.get("/api/fipe?tipo=carro")).status()).toBe(401);
  expect((await request.get("/api/veiculos?tipo=carro")).status()).toBe(401);
  // A consulta pública da FIPE só aceita carro e moto, e só código numérico.
  for (const busca of ["tipo=caminhao", "tipo=carro&marca=../../x", "tipo=carro&marca=26&modelo=1%2F2"]) {
    expect((await request.get(`/api/site/fipe?${busca}`)).status(), busca).toBe(400);
  }
  expect((await request.get("/cote/nao-existe")).status()).toBe(200); // link quebrado ainda atende
  const inexistente = await request.get("/p/00000000-0000-4000-8000-000000000000");
  expect(inexistente.status()).toBe(404);
});

test("a raiz troca de página quando a pessoa entra e quando sai", async ({ page }) => {
  const doCliente = page.getByRole("heading", { name: "Quanto custa proteger o seu veículo?" });
  await page.goto("/");
  await page.getByRole("link", { name: "Área da equipe" }).click();
  await page.getByRole("link", { name: "Voltar para a página principal" }).click();
  await expect(doCliente).toBeVisible();
  await page.getByRole("link", { name: "Área da equipe" }).click();
  await page.getByLabel("E-mail").fill(process.env.VENDEDOR_EMAIL ?? "");
  await page.getByLabel("Senha", { exact: true }).fill(process.env.VENDEDOR_SENHA ?? "");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: /^Olá/ })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/");
  await page.reload();
  await expect(page.getByRole("heading", { name: /^Olá/ })).toBeVisible();
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await page.getByRole("link", { name: "Voltar para a página principal" }).click();
  await expect(doCliente).toBeVisible();
});

test("dez senhas erradas travam aquele e-mail, e só ele", async ({ page }) => {
  const tentar = async (email: string) => {
    await page.goto("/entrar");
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Senha", { exact: true }).fill("senha-errada");
    await page.getByRole("button", { name: "Entrar" }).click();
  };
  const alvo = `alvo-${Date.now()}@exemplo.com.br`;
  for (let i = 0; i < 10; i++) {
    await tentar(alvo);
    await expect(page.getByText("E-mail ou senha não conferem.")).toBeVisible();
  }
  await tentar(alvo);
  await expect(page.getByText(/^Muitas tentativas/)).toBeVisible();
  await tentar(`outro-${alvo}`);
  await expect(page.getByText("E-mail ou senha não conferem.")).toBeVisible();
});

test("o JavaScript da página não lê o cookie da sessão", async ({ page }) => {
  await entrar(page, "VENDEDOR");
  const daSessao = (await page.context().cookies()).filter((c) => c.name.startsWith("sb-"));
  expect(daSessao.length).toBeGreaterThan(0);
  for (const c of daSessao) {
    expect(c, c.name).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax" });
  }
  expect(await page.evaluate(() => document.cookie)).not.toContain("sb-");
});
