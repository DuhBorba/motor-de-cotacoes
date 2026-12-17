import { expect, test, type Locator, type Page } from "@playwright/test";
import { CRETA, ROTA_DA_FIPE, entrar, novaNegociacao } from "./apoio";

const unico = (nome: string) => `${nome} ${Date.now().toString(36)}`;
const janela = (page: Page) => page.getByRole("dialog");

async function salvarJanela(page: Page) {
  await janela(page).getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(janela(page)).toBeHidden();
}
async function apagarNaJanela(page: Page) {
  await janela(page).getByRole("button", { name: "Apagar", exact: true }).click();
  await janela(page).getByRole("button", { name: "Sim, apagar" }).click();
  await expect(janela(page)).toBeHidden();
}

test("plano criado do zero pelo administrador chega à proposta, e a proposta não muda quando ele some", async ({ page }) => {
  test.setTimeout(150_000);
  await entrar(page, "ADMIN");
  const servico = unico("Lavagem mensal");
  const adicional = unico("Rastreador extra");
  const plano = unico("Plano Completo");

  await page.goto("/configuracao/servicos");
  await page.getByRole("button", { name: "Novo serviço" }).click();
  await janela(page).getByLabel("Nome").fill(servico);
  await janela(page).getByLabel("Tipo").selectOption({ index: 1 });
  await salvarJanela(page);
  await expect(page.getByRole("button", { name: `Editar ${servico}` })).toBeVisible();

  await page.goto("/configuracao/adicionais");
  await page.getByRole("button", { name: "Novo adicional" }).click();
  await janela(page).getByLabel("Nome").fill(adicional);
  await janela(page).getByLabel("Preço por mês").fill("12,34");
  await janela(page).getByRole("checkbox", { name: "Vidros em geral: 75%" }).click();
  await salvarJanela(page);
  await expect(page.getByRole("row", { name: new RegExp(`^${adicional}`) })).toContainText("Vidros em geral: 75%");

  await page.goto("/configuracao/planos");
  await page.getByRole("button", { name: "Novo plano" }).click();
  await janela(page).getByLabel("Nome").fill(plano);
  await janela(page).getByLabel("Frase de apoio").fill("Feito no teste");
  await janela(page).getByRole("button", { name: "Criar e montar o plano" }).click();
  await expect(page.getByRole("heading", { name: `Plano ${plano}` })).toBeVisible();
  const enderecoDoPlano = page.url();
  for (const s of ["Colisão", servico]) await page.getByLabel("Incluir serviço").selectOption({ label: s });
  await page.getByRole("button", { name: `Subir ${servico}` }).click();
  await page.getByLabel(`Detalhe de ${servico}`).fill("uma por mês");
  for (const a of ["Vidros em geral: 75%", adicional]) await page.getByLabel("Incluir adicional").selectOption({ label: a });
  await page.getByLabel(/^Copiar também para/).check();
  await page.getByRole("button", { name: "Salvar composição" }).click();
  await expect(page.getByText("Salvo em todas as regionais.")).toBeVisible();

  // Preço novo entra por uma tabela nova, sem mexer no passado.
  await page.goto("/configuracao/tabelas");
  await page.getByRole("button", { name: "Nova tabela" }).click();
  await janela(page).getByLabel("Copiar de").selectOption("nordeste-2026-09-30");
  await janela(page).getByLabel("Nome").fill(unico("Tabela do teste"));
  await janela(page).getByRole("button", { name: "Criar tabela" }).click();
  await expect(page.getByRole("heading", { name: /^Tabela do teste/ })).toBeVisible();
  const enderecoDaTabela = page.url();
  let cotacao = "";
  try {
    await page.getByLabel(`${plano} na faixa 8`).fill("400,00");
    await page.getByRole("button", { name: "Salvar faixas" }).click();
    await expect(page.getByText("Faixas salvas.")).toBeVisible();

    await novaNegociacao(page, unico("Cliente da Bahia"), { ...CRETA, uf: "Bahia" });
    const cartao = page.getByRole("region", { name: `Plano ${plano}` });
    await expect(cartao).toContainText("R$ 400,00");
    await cartao.getByRole("radio", { name: `Escolher ${plano}` }).click();
    await cartao.getByLabel(new RegExp(adicional)).check();
    await expect(cartao).toContainText("R$ 412,34");
    await expect(cartao.getByLabel(/Vidros em geral/), "adicional que não combina fica travado").toBeDisabled();
    await page.getByRole("button", { name: "Gerar cotação" }).click();
    await expect(page.getByText("Cotação gerada.")).toBeVisible();
    cotacao = (await page.getByRole("link", { name: "Ver a proposta" }).getAttribute("href")) ?? "";
  } finally {
    await page.goto(enderecoDaTabela);
    await page.getByRole("button", { name: "Apagar", exact: true }).click();
    await page.getByRole("button", { name: "Sim, apagar" }).click();
    await expect(page).toHaveURL(/\/configuracao\/tabelas$/);
    await page.goto("/configuracao/tabelas/nordeste-2026-09-30");
    await page.getByLabel("Vale até").fill("");
    await page.getByRole("button", { name: "Salvar dados" }).click();
    await expect(page.getByText("Dados salvos.")).toBeVisible();
    await page.goto(enderecoDoPlano);
    await page.getByRole("button", { name: "Apagar", exact: true }).click();
    await page.getByRole("button", { name: "Sim, apagar" }).click();
    await expect(page).toHaveURL(/\/configuracao\/planos$/);
    await page.goto("/configuracao/adicionais");
    await page.getByRole("button", { name: `Editar ${adicional}` }).click();
    await apagarNaJanela(page);
    await page.goto("/configuracao/servicos");
    await page.getByRole("button", { name: `Editar ${servico}` }).click();
    await apagarNaJanela(page);
  }

  // Nada do que a proposta mostra existe mais no cadastro. Ela continua inteira.
  await page.goto(cotacao);
  const naProposta = page.getByRole("region", { name: `Plano ${plano}` });
  await expect(naProposta).toContainText("R$ 412,34");
  // Com três planos, o serviço novo tem a própria linha: só este plano cobre.
  const linha = page.getByRole("region", { name: "O que muda de um plano para o outro" }).getByRole("row", { name: servico });
  await expect(linha.getByRole("cell", { name: "Não inclui" })).toHaveCount(2);
  await expect(linha.getByRole("cell", { name: "Uma por mês" })).toHaveCount(1);
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const cortadas = await page.locator(".comparacao td, .comparacao th").evaluateAll((celulas) =>
      celulas.filter((c) => c.scrollWidth > c.clientWidth + 1).map((c) => c.textContent));
    expect(cortadas, `texto cortado em ${width}px`).toEqual([]);
    if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/tres-${width}.png`, fullPage: true });
  }
  await page.goto("/configuracao/conferencia");
  await expect(page.getByText("10 de 10 casos batem ao centavo.")).toBeVisible();
});

test("regional e base: criar, editar e apagar", async ({ page }) => {
  await entrar(page, "ADMIN");
  const regional = unico("Regional Teste");
  await page.goto("/configuracao/regionais");
  await page.getByRole("button", { name: "Nova regional" }).click();
  await janela(page).getByLabel("Nome").fill(regional);
  await salvarJanela(page);
  await page.getByRole("button", { name: `Editar ${regional}` }).click();
  await janela(page).getByLabel("Nome").fill(`${regional} B`);
  await salvarJanela(page);
  await expect(page.getByRole("heading", { name: `${regional} B` })).toBeVisible();

  const base = unico("Base Teste");
  await page.goto("/configuracao/bases");
  await page.getByRole("button", { name: "Nova base" }).click();
  await janela(page).getByLabel("Nome").fill(base);
  await janela(page).getByLabel("Público").selectOption({ label: "Externo" });
  await janela(page).getByRole("checkbox", { name: "Sul", exact: true }).click();
  await salvarJanela(page);
  await page.getByRole("button", { name: `Editar ${base}` }).click();
  await apagarNaJanela(page);
  await expect(page.getByText(base)).toHaveCount(0);

  // Base com gente dentro não some: o botão já nasce travado e diz o que fazer.
  await page.getByRole("button", { name: "Editar Ligados Internos" }).click();
  await expect(janela(page).getByRole("button", { name: "Apagar", exact: true })).toBeDisabled();
  await expect(janela(page).getByText(/Tem \d+ pessoas? nessa base\. Mude a base delas em Usuários/)).toBeVisible();
  await expect(janela(page)).toHaveCSS("text-align", "left");
  await expect(janela(page)).toHaveCSS("white-space", "normal");
  if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/base.png` });

  await page.goto("/configuracao/regionais");
  await page.getByRole("button", { name: `Editar ${regional} B` }).click();
  await apagarNaJanela(page);
  await expect(page.getByText(regional)).toHaveCount(0);
});

test("arrastar o cartão muda a etapa, e perdida exige o motivo", async ({ page }) => {
  // Solta no alto da coluna: rolar a página com o botão apertado pegaria o cartão errado.
  const noAlto = { targetPosition: { x: 60, y: 40 } };
  await page.setViewportSize({ width: 1366, height: 4000 });
  await entrar(page, "VENDEDOR");
  const cliente = unico("Cliente Arrastado");
  await novaNegociacao(page, cliente, CRETA);
  await page.goto("/negociacoes");
  const coluna = (nome: string) => page.getByRole("region", { name: nome, exact: true });
  const cartao = page.getByRole("listitem").filter({ hasText: cliente });

  // Sem cotação não avança: enquanto a ficha está na mão, a coluna já diz por quê.
  const mover = page.getByLabel(`Mover ${cliente} para`);
  await expect(mover.getByRole("option", { name: "Venda (falta gerar a cotação)" })).toBeDisabled();
  await expect(mover.getByRole("option", { name: "Perdida" })).toBeEnabled();
  await cartao.hover();
  await page.mouse.down();
  await coluna("Em negociação").hover({ position: noAlto.targetPosition });
  for (const nome of ["Cotação", "Em negociação", "Venda"]) {
    await expect(coluna(nome).getByText("Falta gerar a cotação")).toBeVisible();
  }
  await expect(coluna("Perdida").getByText("Falta gerar a cotação")).toHaveCount(0);
  if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/funil.png`, clip: { x: 0, y: 0, width: 1366, height: 760 } });
  await page.mouse.up();
  await expect(coluna("Novo lead").getByText(cliente)).toBeVisible();

  await cartao.getByRole("link").first().click();
  await page.waitForURL(/\/negociacoes\/[0-9a-f-]{36}$/);
  await page.goto(`${page.url()}/cotar`);
  await page.getByRole("button", { name: "Gerar cotação" }).click();
  await expect(page.getByText("Cotação gerada.")).toBeVisible();
  await page.goto("/negociacoes");
  await cartao.dragTo(coluna("Em negociação"), noAlto);
  await expect(coluna("Em negociação").getByText(cliente)).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(coluna("Em negociação").getByText(cliente), "gravou no banco").toBeVisible();

  await cartao.dragTo(coluna("Perdida"), noAlto);
  await janela(page).getByRole("button", { name: /perdida/i }).click();
  await expect(janela(page), "sem motivo não fecha").toBeVisible();
  await janela(page).getByLabel(/^Achou caro/).first().click();
  await janela(page).getByRole("button", { name: /perdida/i }).click();
  await expect(coluna("Perdida").getByText(cliente)).toBeVisible();
});

test("perfil: nome e WhatsApp novos, senha trocada", async ({ page, browser }) => {
  test.setTimeout(90_000);
  await entrar(page, "ADMIN");
  await page.goto("/configuracao/usuarios");
  const email = `perfil-${Date.now()}@exemplo.com.br`;
  await page.getByRole("button", { name: "Novo usuário" }).click();
  await janela(page).getByLabel("E-mail").fill(email);
  await janela(page).getByLabel("Nome").fill("Paula Perfil");
  await janela(page).getByLabel("WhatsApp").fill("11955550177");
  await janela(page).getByLabel("Base").selectOption({ label: "Parceiros B" });
  await janela(page).getByRole("button", { name: "Criar e ver a senha" }).click();
  const senha = (await janela(page).locator(".font-mono").innerText()).trim();

  const dela = await (await browser.newContext()).newPage();
  const login = async (s: string) => {
    await dela.goto("/entrar");
    await dela.getByLabel("E-mail").fill(email);
    await dela.getByLabel("Senha", { exact: true }).fill(s);
    await dela.getByRole("button", { name: "Entrar" }).click();
  };
  await login(senha);
  await expect(dela.getByRole("heading", { name: "Olá, Paula" })).toBeVisible();
  await dela.goto("/perfil");
  await dela.getByLabel("Nome").fill("Paula Nova");
  await dela.getByLabel("WhatsApp").fill("11955550178");
  await dela.getByRole("button", { name: "Salvar" }).click();
  await expect(dela.getByText("Dados salvos.")).toBeVisible();
  await dela.reload();
  await expect(dela.getByLabel("WhatsApp")).toHaveValue("(11) 95555-0178");

  await dela.getByLabel("Senha atual").fill("errada-de-proposito");
  await dela.getByLabel("Senha nova").fill(`${senha}-nova`);
  await dela.getByRole("button", { name: "Trocar a senha" }).click();
  await expect(dela.getByText("A senha atual não confere.")).toBeVisible();
  // Outra pessoa com a mesma conta aberta em outro computador.
  const intruso = await (await browser.newContext()).newPage();
  await intruso.goto("/entrar");
  await intruso.getByLabel("E-mail").fill(email);
  await intruso.getByLabel("Senha", { exact: true }).fill(senha);
  await intruso.getByRole("button", { name: "Entrar" }).click();
  await expect(intruso.getByRole("heading", { name: "Olá, Paula" })).toBeVisible();

  await dela.getByLabel("Senha atual").fill(senha);
  await dela.getByLabel("Senha nova").fill(`${senha}-nova`);
  await dela.getByRole("button", { name: "Trocar a senha" }).click();
  await expect(dela.getByText("Senha trocada.")).toBeVisible();
  await intruso.goto("/negociacoes");
  await expect(intruso, "trocar a senha derruba as outras sessões").toHaveURL(/\/entrar$/);

  await dela.getByRole("button", { name: "Sair" }).click();
  await expect(dela).toHaveURL(/\/entrar/);
  await login(senha);
  await expect(dela.getByText(/não conferem|incorret|inválid/i)).toBeVisible();
  await login(`${senha}-nova`);
  await expect(dela.getByRole("heading", { name: "Olá, Paula" })).toBeVisible();
});

test("caminhão e placa: sem faixa na tabela, a tela explica", async ({ page }) => {
  await entrar(page, "VENDEDOR");
  await novaNegociacao(page, unico("Cliente do Caminhão"), {
    tipo: "Caminhão", uf: "Paraná", marca: "Volvo", modelo: "FH 540 6x4", ano: 2020, fipe: "500.000,00",
  });
  await expect(page.getByRole("button", { name: "Gravar fora da tabela" })).toBeVisible();
});

test("marca digitada pelo apelido: a tela oferece o nome da FIPE e o carro é coberto", async ({ page }) => {
  await entrar(page, "VENDEDOR");
  await page.route(ROTA_DA_FIPE, (r) => r.fulfill({ json: { opcoes: [] } }));
  await page.goto("/negociacoes/nova");
  await page.getByLabel("Nome").fill(unico("Cliente do Onix"));
  await page.getByLabel("Celular com WhatsApp").fill("11955550142");
  await page.getByLabel("Estado onde circula").selectOption({ label: "Paraná" });
  await page.getByRole("button", { name: "Digitar o veículo à mão" }).click();
  await page.getByLabel("Marca").fill("Chevrolet");
  await page.getByRole("button", { name: "GM - CHEVROLET" }).click();
  await expect(page.getByLabel("Marca")).toHaveValue("GM - CHEVROLET");
  await page.getByLabel("Modelo", { exact: true }).fill("Onix Hatch 1.0 12V Flex 5p Mec.");
  await page.getByLabel("Ano do modelo").fill("2020");
  await page.getByLabel("Valor FIPE").fill("64.120,00");
  await page.getByRole("button", { name: "Ver planos e preços" }).click();
  await expect(page.getByRole("region", { name: "Plano Principal" })).toBeVisible();
});

const colar = (campo: Locator, texto: string) =>
  campo.evaluate((e, t) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text", t);
    e.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
  }, texto);

test("o campo de dinheiro põe os pontos a cada tecla, sem perder o lugar do cursor", async ({ page }) => {
  await entrar(page, "VENDEDOR");
  await page.route(ROTA_DA_FIPE, (r) => r.fulfill({ json: { opcoes: [] } }));
  await page.goto("/negociacoes/nova");
  await page.getByRole("button", { name: "Digitar o veículo à mão" }).click();
  const valor = page.getByLabel("Valor FIPE");
  await valor.pressSequentially("77829");
  await expect(valor).toHaveValue("77.829");
  await valor.pressSequentially(",5");
  await expect(valor).toHaveValue("77.829,5");

  // No meio do número: escreve e apaga onde a pessoa está, passando pelo ponto.
  await valor.fill("77.829");
  for (let i = 0; i < 3; i++) await valor.press("ArrowLeft");
  await valor.press("Backspace");
  await valor.press("Backspace");
  await expect(valor).toHaveValue("7.829");
  await valor.pressSequentially("12");
  await expect(valor).toHaveValue("712.829");

  await valor.fill("");
  await valor.pressSequentially("43432432432432432432");
  await expect(valor).toHaveValue("434.324.324");
  await colar(valor, "77829.50");
  await expect(valor).toHaveValue("77.829,50");
  if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/digitado.png`, fullPage: true });
});

test("escolher na FIPE preenche o valor sozinho, e o preço sai", async ({ page }) => {
  await entrar(page, "VENDEDOR");
  // Respostas no formato da nossa rota, para o teste não gastar a cota diária da FIPE.
  await page.route(ROTA_DA_FIPE, (rota) => {
    const q = new URL(rota.request().url()).searchParams;
    const um = (codigo: string, nome: string) => ({ opcoes: [{ codigo, nome }] });
    return rota.fulfill({
      json: q.get("ano")
        ? { preco: { marca: "Hyundai", modelo: "Creta Attitude 1.6 16V Flex Aut.", ano: 2018, valor_fipe_centavos: 7_782_900, referencia: "dezembro de 2026" } }
        : q.get("modelo") ? um("2018-5", "2018 Flex")
        : q.get("marca") ? um("8001", "Creta Attitude 1.6 16V Flex Aut.")
        : um("26", "Hyundai"),
    });
  });
  await page.goto("/negociacoes/nova");
  await page.getByLabel("Nome").fill(unico("Cliente da FIPE"));
  await page.getByLabel("Celular com WhatsApp").fill("11955550142");
  await page.getByLabel("Estado onde circula").selectOption({ label: "São Paulo" });
  for (const [campo, opcao] of [["Marca", "Hyundai"], ["Modelo", "Creta Attitude 1.6 16V Flex Aut."], ["Ano do modelo", "2018 Flex"]]) {
    await page.getByRole("combobox", { name: campo, exact: true }).click();
    await page.getByRole("option", { name: opcao }).click();
  }
  const valor = page.getByLabel("Valor FIPE");
  await expect(valor).toHaveValue("77.829,00");
  // O que veio da tabela não muda sem querer, nem digitando nem colando.
  await expect(valor).not.toBeEditable();
  await valor.press("1");
  await colar(valor, "10.50");
  await expect(valor).toHaveValue("77.829,00");
  if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/fipe.png`, fullPage: true });
  await page.getByRole("button", { name: "Ver planos e preços" }).click();
  await expect(page.getByRole("region", { name: "Plano Principal" })).toContainText("R$ 329,05");
});

test("FIPE fora do ar não trava a venda: a tela passa para o modo digitado", async ({ page }) => {
  await entrar(page, "VENDEDOR");
  await page.route(ROTA_DA_FIPE, (r) => r.fulfill({ status: 503, json: { erro: "A FIPE não respondeu." } }));
  await page.goto("/negociacoes/nova");
  await expect(page.getByText(/A FIPE não respondeu agora/)).toBeVisible();
  await page.getByLabel("Modelo", { exact: true }).fill("Creta");
  await expect(page.getByLabel("Modelo", { exact: true })).toHaveValue("Creta");
});
