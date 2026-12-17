import { expect, test, type Locator, type Page } from "@playwright/test";
import { CRETA, entrar, novaNegociacao } from "./apoio";

const FOTOS = process.env.FOTOS;

/** Segura a resposta do servidor para dar tempo de olhar a espera. Devolve como soltar. */
async function segurar(page: Page, quais: (metodo: string, url: URL, rsc: boolean) => boolean) {
  let soltar = () => {};
  const solto = new Promise<void>((ok) => { soltar = ok; });
  const pedidos: string[] = [];
  await page.route("**/*", async (rota) => {
    const r = rota.request();
    const cabecalhos = r.headers();
    if (!quais(r.method(), new URL(r.url()), !!cabecalhos["rsc"] && !cabecalhos["next-router-prefetch"])) {
      return rota.fallback();
    }
    pedidos.push(r.url());
    await solto;
    await rota.fallback();
  });
  return { soltar, pedidos };
}

async function correndo(dentro: Locator) {
  const faixa = dentro.locator(".correndo");
  await expect(faixa).toHaveCSS("opacity", "1");
  await expect(faixa).toHaveCSS("animation-name", "correr");
}

test("endereço errado mostra a página de erro, com volta, e os scripts dela rodam", async ({ page }) => {
  const barrados: string[] = [];
  page.on("console", (m) => { if (/Content Security Policy/.test(m.text())) barrados.push(m.text()); });
  for (const errado of ["/endereco-errado", "/cote/ana/outra", "/p/proposta-que-nao-existe"]) {
    const resposta = await page.goto(errado);
    expect(resposta?.status(), errado).toBe(404);
    await expect(page.getByRole("heading", { name: "Esta via não tem saída" })).toBeVisible();
  }
  await page.getByRole("link", { name: "Ir para a página principal" }).click();
  await expect(page.locator("main.via-pagina")).toBeVisible();
  expect(barrados).toEqual([]);

  // Tela que existe continua indo para o login, e o logo de lá também volta.
  await page.goto("/negociacoes/qualquer");
  await expect(page).toHaveURL(/\/entrar$/);
  await page.getByRole("link", { name: "Via: página principal" }).click();
  await expect(page.locator("main.via-pagina")).toBeVisible();

  // Para quem entrou, o registro que não existe aparece dentro do sistema, com o menu.
  await entrar(page, "VENDEDOR");
  for (const tela of ["negociacoes", "cotacoes"]) {
    const resposta = await page.goto(`/${tela}/00000000-0000-4000-8000-000000000000`);
    expect(resposta?.status(), tela).toBe(404);
    await expect(page.getByRole("heading", { name: "Não encontramos esse registro" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Funil", exact: true })).toBeVisible();
  }
  if (FOTOS) await page.screenshot({ path: `${FOTOS}/registro.png` });
  expect(barrados).toEqual([]);
});

for (const movimento of ["no-preference", "reduce"] as const) {
  test(`o botão trava e mostra a espera sem mudar de tamanho (${movimento})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: movimento });
    await page.goto("/entrar");
    const { soltar, pedidos } = await segurar(page, (metodo) => metodo === "POST");
    await page.getByLabel("E-mail").fill("ninguem@via.local");
    await page.getByLabel("Senha", { exact: true }).fill("senha-errada");
    const botao = page.locator("form button[type=submit]");
    const antes = await botao.boundingBox();
    await botao.dblclick();
    await expect(botao).toBeDisabled();
    await expect(botao).toHaveAccessibleName("Aguarde...");
    await correndo(botao);
    expect(await botao.boundingBox()).toEqual(antes);
    await page.getByLabel("E-mail").press("Enter");
    if (FOTOS) await page.screenshot({ path: `${FOTOS}/entrar-${movimento}.png` });
    expect(pedidos).toHaveLength(1);
    soltar();
    await expect(botao).toBeEnabled();
    await expect(botao).toHaveAccessibleName("Entrar");
  });
}

test("link que abre tela e troca de etapa também mostram a espera", async ({ page }) => {
  await entrar(page, "VENDEDOR");
  await novaNegociacao(page, "Cliente da Espera", CRETA);
  const negociacao = new URL(page.url()).pathname.replace(/\/cotar$/, "");

  await page.goto("/");
  let preso = await segurar(page, (_, url, rsc) => rsc && url.pathname === "/negociacoes/nova");
  const nova = page.getByRole("main").getByRole("link", { name: "Nova negociação" });
  await nova.click();
  await correndo(nova);
  if (FOTOS) await page.screenshot({ path: `${FOTOS}/link.png` });
  preso.soltar();
  await expect(page).toHaveURL(/\/negociacoes\/nova$/);

  preso = await segurar(page, (_, url, rsc) => rsc && url.pathname === "/cotacoes");
  const menu = page.getByRole("link", { name: "Histórico e propostas" });
  await menu.click();
  await correndo(menu);
  if (FOTOS) await page.screenshot({ path: `${FOTOS}/menu.png` });
  preso.soltar();
  await expect(page).toHaveURL(/\/cotacoes$/);

  // Sem cotação, o que ainda não dá para escolher já aparece travado, com o motivo.
  await page.goto(negociacao);
  const etapas = page.getByRole("radiogroup", { name: "Etapa da negociação" });
  const radio = (nome: string) => etapas.getByRole("radio", { name: nome });
  for (const nome of ["Cotação", "Em negociação", "Venda"]) {
    await expect(radio(nome)).toBeDisabled();
    await expect(radio(nome)).toHaveCSS("cursor", "not-allowed");
  }
  await expect(radio("Perdida")).toBeEnabled();
  await expect(etapas.getByTitle("Venda: falta gerar a cotação")).toBeVisible();
  await expect(page.getByText("Próximo passo: Gere a cotação.")).toBeVisible();
  if (FOTOS) await page.screenshot({ path: `${FOTOS}/etapas-lead.png` });

  await page.goto(`${negociacao}/cotar`);
  await page.getByRole("button", { name: "Gerar cotação" }).click();
  await expect(page.getByText("Cotação gerada.")).toBeVisible();
  await page.goto(negociacao);
  await expect(radio("Novo lead")).toBeDisabled();
  await expect(radio("Cotação")).toBeChecked();
  if (FOTOS) await page.screenshot({ path: `${FOTOS}/etapas-cotacao.png` });
  for (const width of FOTOS ? [390, 320] : []) {
    await page.setViewportSize({ width, height: 700 });
    await page.screenshot({ path: `${FOTOS}/etapas-${width}.png` });
  }
  if (FOTOS) await page.setViewportSize({ width: 1280, height: 720 });

  preso = await segurar(page, (metodo) => metodo === "POST");
  const etapa = page.locator(".pilula", { hasText: "Em negociação" });
  await etapa.click();
  await correndo(etapa);
  await expect(etapa.getByRole("radio")).toBeChecked();
  if (FOTOS) await page.screenshot({ path: `${FOTOS}/etapa.png` });
  preso.soltar();
  await expect(page.getByText("Próximo passo: Se o cliente aceitou")).toBeVisible();
  await page.reload();
  await expect(radio("Em negociação")).toBeChecked();
  if (FOTOS) await page.screenshot({ path: `${FOTOS}/etapas-negociando.png` });
});

test("sair mostra a espera", async ({ page }) => {
  // Entra pela tela: a sessão guardada serve aos outros testes, e sair acabaria com ela.
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(process.env.VENDEDOR_EMAIL ?? "");
  await page.getByLabel("Senha", { exact: true }).fill(process.env.VENDEDOR_SENHA ?? "");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: /^Olá/ })).toBeVisible();

  const preso = await segurar(page, (metodo) => metodo === "POST");
  await page.getByRole("button", { name: "Sair" }).click();
  const sair = page.getByRole("button", { name: "Saindo..." });
  await expect(sair).toBeDisabled();
  await correndo(sair);
  if (FOTOS) await page.screenshot({ path: `${FOTOS}/sair.png` });
  preso.soltar();
  await expect(page).toHaveURL(/\/entrar$/);
});
