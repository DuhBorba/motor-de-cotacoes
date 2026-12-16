import { expect, test, type Page } from "@playwright/test";
import { CRETA, entrar, novaNegociacao } from "./apoio";

const unico = (nome: string) => `${nome} ${Date.now().toString(36)}`;

async function precoDosVidros(page: Page, preco: string) {
  await page.goto("/configuracao/adicionais");
  await page.getByRole("button", { name: "Editar Vidros em geral: 75%" }).click();
  const janela = page.getByRole("dialog");
  await janela.getByLabel("Preço por mês").fill(preco);
  await janela.getByRole("button", { name: "Salvar" }).click();
  await expect(janela).toBeHidden();
}

test("os 10 casos batem na tela de Conferência", async ({ page }) => {
  await entrar(page, "ADMIN");
  await page.goto("/configuracao/conferencia");
  await expect(page.getByText("10 de 10 casos batem ao centavo.")).toBeVisible();
});

test("preço novo vale na próxima cotação e não mexe na que já saiu", async ({ page }) => {
  test.setTimeout(90_000);
  await entrar(page, "ADMIN");
  await novaNegociacao(page, unico("Cliente do Preço"), CRETA);
  const cotar = page.url();
  const principal = page.getByRole("region", { name: "Plano Principal" });
  await principal.getByRole("radio", { name: "Escolher Principal" }).click();
  await principal.getByLabel(/Vidros em geral/).check();
  await page.getByRole("button", { name: "Gerar cotação" }).click();
  await expect(page.getByText("Cotação gerada.")).toBeVisible();
  const antiga = page.url();
  await expect(page.getByText("R$ 389,05").first()).toBeVisible();

  try {
    await precoDosVidros(page, "75,50");
    await page.goto(cotar);
    await principal.getByLabel(/Vidros em geral/).check();
    await expect(principal).toContainText("R$ 404,55");
    await page.goto(antiga);
    await expect(page.getByText("R$ 389,05").first()).toBeVisible();
    await expect(page.getByText("R$ 404,55")).toHaveCount(0);
  } finally {
    await precoDosVidros(page, "60");
  }
  await page.goto("/configuracao/conferencia");
  await expect(page.getByText("10 de 10 casos batem ao centavo.")).toBeVisible();
});

test("mudar a faixa na tabela muda a cotação, e a Conferência acusa", async ({ page }) => {
  test.setTimeout(90_000);
  await entrar(page, "ADMIN");
  const mensalidade = async (valor: string) => {
    await page.goto("/configuracao/tabelas/sudeste-2026-09-30");
    await page.getByLabel("Principal na faixa 8").fill(valor);
    await page.getByRole("button", { name: "Salvar faixas" }).click();
    await expect(page.getByText("Faixas salvas.")).toBeVisible();
  };
  try {
    await mensalidade("330,00");
    await page.goto("/configuracao/conferencia");
    await expect(page.getByText("1 de 10 casos não batem.")).toBeVisible();
  } finally {
    await mensalidade("329,05");
  }
  await page.goto("/configuracao/conferencia");
  await expect(page.getByText("10 de 10 casos batem ao centavo.")).toBeVisible();
});

test("faixa sobreposta é recusada com explicação", async ({ page }) => {
  await entrar(page, "ADMIN");
  await page.goto("/configuracao/tabelas/norte-2026-09-30");
  await page.getByLabel("Começo da faixa 2").fill("10.000,00");
  await page.getByRole("button", { name: "Salvar faixas" }).click();
  await expect(page.getByText(/Duas faixas dessa categoria cobrem o mesmo valor/)).toBeVisible();
});

test("usuário novo entra, e perde o acesso na hora em que é desativado", async ({ page, browser }) => {
  test.setTimeout(90_000);
  await entrar(page, "ADMIN");
  await page.goto("/configuracao/usuarios");
  const nome = unico("Pessoa Nova");
  const email = `nova-${Date.now()}@exemplo.com.br`;
  await page.getByRole("button", { name: "Novo usuário" }).click();
  const janela = page.getByRole("dialog");
  await janela.getByLabel("E-mail").fill(email);
  await janela.getByLabel("Nome").fill(nome);
  await janela.getByLabel("WhatsApp").fill("11955550123");
  await janela.getByLabel("Base").selectOption({ label: "Parceiros A" });
  await janela.getByRole("button", { name: "Criar e ver a senha" }).click();
  const senha = (await janela.locator(".font-mono").innerText()).trim();
  await janela.getByRole("button", { name: "Pronto" }).click();

  const outro = await (await browser.newContext()).newPage();
  await outro.goto("/entrar");
  await outro.getByLabel("E-mail").fill(email);
  await outro.getByLabel("Senha", { exact: true }).fill(senha);
  await outro.getByRole("button", { name: "Entrar" }).click();
  await expect(outro.getByRole("heading", { name: "Olá, Pessoa" })).toBeVisible();

  await page.getByRole("button", { name: `Editar ${nome}` }).click();
  await janela.getByLabel("Acesso ativo").uncheck();
  await janela.getByRole("button", { name: "Salvar" }).click();
  await expect(janela).toBeHidden();
  await outro.goto("/negociacoes");
  await expect(outro).toHaveURL(/\/entrar$/);
});

test("vendedor não alcança a Configuração, nem repetindo a chamada do administrador", async ({ page, browser }) => {
  // O administrador gera uma senha. Guardamos a chamada exata que o navegador fez.
  await entrar(page, "ADMIN");
  await page.goto("/configuracao/usuarios");
  const alvo = page.getByRole("button", { name: /^Nova senha para Pessoa Nova/ }).first();
  await alvo.click();
  const pedido = page.waitForRequest((r) => r.method() === "POST" && Boolean(r.headers()["next-action"]));
  await page.getByRole("dialog").getByRole("button", { name: "Gerar senha" }).click();
  const capturado = await pedido;
  expect(await (await capturado.response())?.text()).toContain("senha");

  const contexto = await browser.newContext();
  const vendas = await contexto.newPage();
  await entrar(vendas, "VENDEDOR");
  await expect(vendas.getByText("Configuração", { exact: true })).toHaveCount(0);
  for (const rota of ["regionais", "planos", "tabelas", "usuarios", "conferencia"]) {
    await vendas.goto(`/configuracao/${rota}`);
    await expect(vendas, rota).toHaveURL("http://localhost:3000/");
  }

  const repetir = (quem: typeof contexto) =>
    quem.request.post("/configuracao/usuarios", {
      headers: {
        "next-action": capturado.headers()["next-action"],
        "content-type": capturado.headers()["content-type"],
        accept: "text/x-component",
        origin: "http://localhost:3000",
      },
      data: capturado.postDataBuffer() ?? "",
      maxRedirects: 0,
    });
  // Com o administrador a repetição funciona: prova que a chamada está bem montada.
  expect(await (await repetir(page.context())).text()).toMatch(/"senha"/);
  expect(await (await repetir(contexto)).text()).not.toMatch(/"senha"/);
  const semLogin = await browser.newContext();
  expect(await (await repetir(semLogin)).text()).not.toMatch(/"senha"/);
});
