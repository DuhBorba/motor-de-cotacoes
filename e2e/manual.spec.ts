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

  // Esta usa a FIPE de verdade.
  await page.unroute(ROTA_DA_FIPE);
  await page.goto("/negociacoes/nova");
  await page.getByLabel("Nome").fill("Marina Duarte");
  await page.getByLabel("Celular com WhatsApp").fill("11955550142");
  await page.getByLabel("Estado onde circula").selectOption({ label: "São Paulo" });
  const escolher = async (campo: string, busca: string, opcao: string) => {
    const caixa = page.getByRole("combobox", { name: campo, exact: true });
    await caixa.click();
    await caixa.fill(busca);
    await page.getByRole("option", { name: opcao }).first().click();
  };
  await escolher("Marca", "hyundai", "Hyundai");
  await escolher("Modelo", "creta att", "Creta Attitude 1.6 16V Flex Aut.");
  await escolher("Ano do modelo", "2018", "2018");
  await page.getByText(/Tabela de .+ Dá para corrigir/).waitFor();
  await foto(page, "02-cliente-e-veiculo");
  await page.getByRole("button", { name: "Ver planos e preços" }).click();

  const principal = page.getByRole("region", { name: "Plano Principal" });
  await principal.getByRole("radio", { name: "Escolher Principal" }).click();
  await principal.getByLabel(/Vidros em geral/).check();
  await page.getByRole("radio", { name: "10%" }).click();
  await foto(page, "03-planos-e-precos");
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
  await page.goto("/");
  await foto(page, "07-inicio");

  const adm = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await entrar(adm, "ADMIN");
  await adm.goto("/configuracao/tabelas/sudeste-2026-09-30");
  await foto(adm, "08-tabela-de-precos");
  await adm.goto("/configuracao/conferencia");
  await foto(adm, "09-conferencia");
});
