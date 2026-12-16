import { randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import pg from "pg";
import type { Database } from "@/servidor/banco.types";
import type { Banco } from "@/servidor/catalogo";

process.loadEnvFile(".env.local");
const url = process.env.SUPABASE_URL ?? "";
const publica = process.env.SUPABASE_PUBLISHABLE_KEY ?? "";
const secreta = process.env.SUPABASE_SECRET_KEY ?? "";

// Estes testes criam usuários e cotações que não dá para apagar. Só no banco local.
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url)) {
  throw new Error("Os testes de banco só rodam contra o Supabase local.");
}

const semSessao = { auth: { persistSession: false, autoRefreshToken: false } };
export const servico: Banco = createClient<Database>(url, secreta, semSessao);
export const anonimo: Banco = createClient<Database>(url, publica, semSessao);

export type Pessoa = { id: string; email: string; senha: string; banco: Banco };

export async function entrar(email: string, senha: string): Promise<Banco> {
  const banco = createClient<Database>(url, publica, semSessao);
  const { error } = await banco.auth.signInWithPassword({ email, password: senha });
  if (error) throw new Error(error.message);
  return banco;
}

export async function criarPessoa(
  papel: "admin" | "vendedor",
  opcoes: { base_id?: string; ativo?: boolean } = {},
): Promise<Pessoa> {
  const email = `teste-${randomUUID()}@exemplo.com.br`;
  const senha = randomBytes(12).toString("base64url");
  const { data, error } = await servico.auth.admin.createUser({
    email,
    password: senha,
    email_confirm: true,
  });
  if (error) throw new Error(error.message);
  const perfil = await servico.from("perfis").insert({
    id: data.user.id,
    email,
    nome: `Teste ${papel}`,
    papel,
    base_id: opcoes.base_id ?? "ligados-internos",
    ativo: opcoes.ativo ?? true,
  });
  if (perfil.error) throw new Error(perfil.error.message);
  return { id: data.user.id, email, senha, banco: await entrar(email, senha) };
}

/** Conexão direta, com a senha padrão e pública do Supabase local. */
export async function comoDono<T>(usar: (c: pg.Client) => Promise<T>): Promise<T> {
  const c = new pg.Client("postgresql://postgres:postgres@127.0.0.1:55322/postgres");
  await c.connect();
  try {
    return await usar(c);
  } finally {
    await c.end();
  }
}
