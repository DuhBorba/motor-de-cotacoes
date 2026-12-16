import "server-only";

import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { COOKIE_DA_SESSAO } from "@/lib/cookie-da-sessao";
import type { Database } from "./banco.types";
import type { Banco } from "./catalogo";

export function variavel(nome: string): string {
  const valor = process.env[nome];
  if (!valor) throw new Error(`Falta a variável de ambiente ${nome}.`);
  return valor;
}

/** Banco com o direito de quem está logado: a RLS vale. É o caminho normal. */
export async function bancoDaSessao(): Promise<Banco> {
  const pote = await cookies();
  return createServerClient<Database>(
    variavel("SUPABASE_URL"),
    variavel("SUPABASE_PUBLISHABLE_KEY"),
    {
      cookieOptions: COOKIE_DA_SESSAO,
      cookies: {
        getAll: () => pote.getAll(),
        setAll: (novos) => {
          try {
            for (const { name, value, options } of novos) pote.set(name, value, options);
          } catch {
            // Página não grava cookie. Quem renova a sessão é o src/proxy.ts.
          }
        },
      },
    },
  );
}

/**
 * Banco com a chave secreta: IGNORA a RLS. Só em cinco lugares, sempre depois de
 * conferir quem pede: gravar cotação, proposta pública por token, cotação pelo site,
 * usuários e limites.
 */
export function bancoDoServico(): Banco {
  return createClient<Database>(variavel("SUPABASE_URL"), variavel("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type Resposta<T = object> = ({ ok: true } & T) | { ok: false; erro: string };
export const falha = (erro: string): { ok: false; erro: string } => ({ ok: false, erro });

const POR_CODIGO: Record<string, string> = {
  "23505": "Já existe um cadastro igual a esse.",
  "23503": "Esse cadastro está em uso e não pode ser apagado.",
  "23P01": "Duas faixas dessa categoria cobrem o mesmo valor. Corrija e salve de novo.",
  "23514": "Algum campo está fora do formato.",
  "42501": "Você não tem permissão para isso.",
};

/** Traduz o erro do banco. O detalhe técnico fica no log, nunca na tela. */
export function falhaDoBanco(erro: { code?: string; message: string }) {
  // P0001 e P0002 são as mensagens que as nossas funções escrevem para a pessoa ler.
  if (erro.code === "P0001" || erro.code === "P0002") return falha(erro.message);
  const conhecida = POR_CODIGO[erro.code ?? ""];
  if (!conhecida) console.error("Erro do banco:", erro.code, erro.message);
  return falha(conhecida ?? "Não deu certo agora. Tente de novo em instantes.");
}
