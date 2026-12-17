import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { ROTA_DA_FIPE, entrar, novaNegociacao } from "./apoio";

/** Gera as imagens do docs/MANUAL.md num banco recém-criado. Só roda com MANUAL=1. */
test.skip(!process.env.MANUAL, "só com MANUAL=1");
test.use({ viewport: { width: 1280, height: 800 } });

const foto = async (page: Page, nome: string, inteira = false) => {
  await page.mouse.move(0, 0);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `docs/manual/${nome}.png`, fullPage: inteira });
};

test("imagens do manual", async ({ page, browser }) => {
  test.setTimeout(240_000);
  await page.goto("/entrar");
  await foto(page, "01-entrar");
  await entrar(page, "VENDEDOR");

  // Outras negociações, para o funil não aparecer vazio.
  const cliente = async (nome: string, v: Parameters<typeof novaNegociacao>[2], etapa?: string) => {
    await novaNegociacao(page, nome, v);
    const endereco = page.url().replace(/\/cotar$/, "");
    if (!etapa) return;
    await page.getByRole("button", { name: "Gerar cotação" }).click();
    await expect(page.getByText("Cotação gerada.")).toBeVisible();
    if (etapa === "cotacao") return;
    await page.goto("/negociacoes");
    await page.getByLabel(`Mover ${nome} para`).selectOption(etapa);
    if (etapa === "venda") {
      await page.getByRole("button", { name: "Fechar a venda" }).click();
      await expect(page.getByRole("region", { name: "Venda", exact: true }).getByText(nome)).toBeVisible();
    }
    await page.goto(endereco);
  };
  await cliente("Rafael Nunes", { uf: "Bahia", marca: "Fiat", modelo: "Argo Drive 1.0 6V Flex", ano: 2021, fipe: "62.450,00" });
  await cliente("Joana Prado", { uf: "Paraná", marca: "GM - Chevrolet", modelo: "Onix Hatch 1.0 12V Flex 5p Mec.", ano: 2020, fipe: "64.120,00" }, "em_negociacao");
  await cliente("Carlos Menezes", { tipo: "Moto", uf: "São Paulo", marca: "Honda", modelo: "Biz 125/125i Flex", ano: 2022, fipe: "16.890,00" }, "venda");

  // Daqui em diante, a FIPE de verdade. Primeiro o cliente que cota sozinho, pelo link do vendedor.
  await page.unroute(ROTA_DA_FIPE);
  const escolherEm = async (p: Page, campo: string, busca: string, opcao: string | RegExp) => {
    const caixa = p.getByRole("combobox", { name: campo, exact: true });
    await caixa.click();
    await caixa.fill(busca);
    await p.getByRole("option", { name: opcao }).first().click();
  };
  await page.goto("/perfil");
  const linkDeCotar = (await page.getByRole("link", { name: "Ver a página" }).getAttribute("href")) ?? "";
  const visitar = async (nome: string, celular: string) => {
    const v = await (await browser.newContext({ viewport: { width: 1280, height: 880 } })).newPage();
    await v.goto(linkDeCotar);
    await v.getByLabel("Seu nome").fill(nome);
    await v.getByLabel("Seu WhatsApp").fill(celular);
    await v.getByLabel("Estado onde o veículo circula").selectOption({ label: "Rio de Janeiro" });
    await v.getByLabel(/Aceito que um vendedor/).check();
    return v;
  };
  const visita = await visitar("Lívia Campos", "21955550177");
  await foto(visita, "10-cliente-cota-sozinho");
  await visita.getByRole("button", { name: "Continuar" }).click();
  await escolherEm(visita, "Marca", "hyundai", "Hyundai");
  await escolherEm(visita, "Modelo", "hb20 comf 1.0 flex", "HB20 Comf./C.Plus/C.Style 1.0 Flex 12V");
  await escolherEm(visita, "Ano do modelo", "2018", "2018");
  await visita.getByText(/^Valor na FIPE de/).waitFor();
  await visita.getByRole("button", { name: "Ver os meus preços" }).click();
  await expect(visita.getByRole("region", { name: "Plano Principal" })).toBeVisible();
  // Outro cliente deixa o contato e para antes do veículo.
  const parou = await visitar("Otávio Lemos", "21955550199");
  await parou.getByRole("button", { name: "Continuar" }).click();
  await expect(parou.getByText("Passo 2 de 2")).toBeVisible();

  await page.goto("/negociacoes/nova");
  await page.getByLabel("Nome").fill("Marina Duarte");
  await page.getByLabel("Celular com WhatsApp").fill("11955550142");
  await page.getByLabel("Estado onde circula").selectOption({ label: "São Paulo" });
  await escolherEm(page, "Marca", "hyundai", "Hyundai");
  await escolherEm(page, "Modelo", "creta att", "Creta Attitude 1.6 16V Flex Aut.");
  await escolherEm(page, "Ano do modelo", "2018", "2018");
  await page.getByRole("button", { name: "Usar outro valor" }).waitFor();
  await foto(page, "02-cliente-e-veiculo");
  await page.getByRole("button", { name: "Ver planos e preços" }).click();

  const principal = page.getByRole("region", { name: "Plano Principal" });
  await principal.getByRole("radio", { name: "Escolher Principal" }).click();
  await principal.getByLabel(/Vidros em geral/).check();
  await page.getByRole("radio", { name: "10%" }).click();
  await foto(page, "03-planos-e-precos");
  const muda = page.getByRole("region", { name: "O que muda de um plano para o outro" });
  await muda.scrollIntoViewIfNeeded();
  await muda.screenshot({ path: "docs/manual/12-o-que-muda.png" });
  await page.getByRole("button", { name: "Gerar cotação" }).click();
  await expect(page.getByText("Cotação gerada.")).toBeVisible();
  await foto(page, "04-enviar-a-proposta");
  const link = (await page.getByRole("link", { name: "Ver a proposta" }).getAttribute("href")) ?? "";

  const celular = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
  await celular.goto(link);
  await celular.waitForTimeout(1200);
  await foto(celular, "05-proposta-no-celular");

  await page.goto("/negociacoes");
  await foto(page, "06-funil");
  await page.getByRole("link", { name: "Marina Duarte" }).click();
  await page.getByText("Próximo passo:").waitFor();
  await foto(page, "11-etapas");
  await page.goto("/");
  await foto(page, "07-inicio");

  const adm = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await entrar(adm, "ADMIN");
  await adm.goto("/configuracao/tabelas/sudeste-2026-09-30");
  await foto(adm, "08-tabela-de-precos");
  await adm.goto("/configuracao/conferencia");
  await foto(adm, "09-conferencia");
  // Por último, porque as vendas de exemplo mudariam as outras imagens.
  execSync("npm run vendas:exemplo", { stdio: "inherit" });
  await adm.goto("/vendas");
  await adm.getByRole("heading", { name: "Paradas para cobrar" }).waitFor();
  await foto(adm, "13-vendas", true);
});
