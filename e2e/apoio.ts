import { existsSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import pg from "pg";

if (existsSync(".env.acessos")) process.loadEnvFile(".env.acessos");
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
// Estes testes criam e apagam cadastros. Só rodam contra o Supabase local.
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(process.env.SUPABASE_URL ?? "")) {
  throw new Error("Os testes de tela só rodam com o Supabase local no .env.local.");
}

type Papel = "ADMIN" | "VENDEDOR";
const sessoes = new Map<Papel, Awaited<ReturnType<ReturnType<Page["context"]>["cookies"]>>>();

/** Entra pela tela na primeira vez e reaproveita a sessão nas seguintes. */
export async function entrar(page: Page, papel: Papel) {
  const sessao = sessoes.get(papel);
  if (sessao) {
    await page.context().addCookies(sessao);
    await page.goto("/");
  } else {
    await page.goto("/entrar");
    await page.getByLabel("E-mail").fill(process.env[`${papel}_EMAIL`] ?? "");
    await page.getByLabel("Senha", { exact: true }).fill(process.env[`${papel}_SENHA`] ?? "");
    await page.getByRole("button", { name: "Entrar" }).click();
  }
  await expect(page.getByRole("heading", { name: /^Olá/ })).toBeVisible();
  sessoes.set(papel, await page.context().cookies());
}

export type Veiculo = {
  tipo?: "Carro ou utilitário" | "Moto" | "Caminhão";
  uf: string; marca: string; modelo: string; ano: number; fipe: string;
};

export const ROTA_DA_FIPE = "**/api/fipe?*";

/** Cadastra digitando o veículo à mão, sem chamar a FIPE. Para na tela de cotar. */
export async function novaNegociacao(page: Page, cliente: string, v: Veiculo) {
  await page.route(ROTA_DA_FIPE, (r) => r.fulfill({ json: { opcoes: [] } }));
  await page.goto("/negociacoes/nova");
  await page.getByLabel("Nome").fill(cliente);
  await page.getByLabel("Celular com WhatsApp").fill("11955550142");
  if (v.tipo) await page.getByRole("radio", { name: v.tipo }).click();
  await page.getByLabel("Estado onde circula").selectOption({ label: v.uf });
  await page.getByRole("button", { name: "Digitar o veículo à mão" }).click();
  await page.getByLabel("Marca").fill(v.marca);
  await page.getByLabel("Modelo", { exact: true }).fill(v.modelo);
  await page.getByLabel("Ano do modelo").fill(String(v.ano));
  await page.getByLabel("Valor FIPE").fill(v.fipe);
  await page.getByRole("button", { name: "Ver planos e preços" }).click();
  await expect(page).toHaveURL(/\/cotar$/);
}

/** Comando direto no Supabase local, com a senha padrão e pública dele. Serve para encher uma tela. */
export async function noBanco(sql: string, valores: unknown[] = []) {
  const c = new pg.Client("postgresql://postgres:postgres@127.0.0.1:55322/postgres");
  await c.connect();
  try {
    await c.query(sql, valores);
  } finally {
    await c.end();
  }
}

export const CRETA: Veiculo = {
  uf: "São Paulo", marca: "Hyundai", modelo: "Creta Attitude 1.6 16V Flex Aut.", ano: 2018,
  fipe: "77.829,00",
};
