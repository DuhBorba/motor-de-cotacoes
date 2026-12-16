import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { bancoDaSessao, bancoDoServico } from "./banco";

export type Pessoa = {
  id: string;
  nome: string;
  email: string;
  whatsapp: string | null;
  papel: "admin" | "vendedor";
  /** O fim do link pessoal, `/cote/<código>`. */
  codigo_do_link: string;
  base: { id: string; nome: string };
};

/**
 * Quem está logado, conferido no servidor: o token é verificado e o perfil vem do
 * banco a cada requisição. Usuário desativado cai aqui na hora.
 */
export const pessoaLogada = cache(async (): Promise<Pessoa | null> => {
  const banco = await bancoDaSessao();
  const { data: token } = await banco.auth.getClaims();
  const id = token?.claims.sub;
  if (!id) return null;
  // O token vale uma hora mesmo depois de a sessão ser encerrada. Quem sabe se ela ainda
  // existe é o servidor de login, consultado junto com o perfil para não somar espera.
  const [sessao, { data: p }] = await Promise.all([
    banco.auth.getUser(),
    banco
      .from("perfis")
      .select("id, nome, email, whatsapp, papel, ativo, codigo_do_link, base_id, bases(nome)")
      .eq("id", id)
      .maybeSingle(),
  ]);
  if (sessao.error || !p?.ativo) return null;
  return {
    id: p.id,
    nome: p.nome,
    email: p.email,
    whatsapp: p.whatsapp,
    papel: p.papel === "admin" ? "admin" : "vendedor",
    codigo_do_link: p.codigo_do_link,
    base: { id: p.base_id, nome: p.bases?.nome ?? p.base_id },
  };
});

/** Primeira linha de toda página e de toda action do sistema. */
export async function exigirPessoa(): Promise<Pessoa> {
  return (await pessoaLogada()) ?? redirect("/entrar");
}

/** Primeira linha de tudo que é Configuração. */
export async function exigirAdmin(): Promise<Pessoa> {
  const pessoa = await exigirPessoa();
  if (pessoa.papel !== "admin") redirect("/");
  return pessoa;
}

/**
 * IP de quem chama. Na Vercel, `x-real-ip` é escrito pela plataforma e não pode ser
 * forjado. `x-forwarded-for` cru aceita qualquer texto, então não serve para limite.
 */
export async function ipDeQuemChama(): Promise<string> {
  return (await headers()).get("x-real-ip") ?? "local";
}

/** true enquanto houver saldo. Se o contador falhar, recusa: limite não é enfeite. */
export async function dentroDoLimite(
  chave: string,
  maximo: number,
  janelaSegundos: number,
): Promise<boolean> {
  const { data, error } = await bancoDoServico().rpc("consumir_limite", {
    p_chave: chave,
    p_maximo: maximo,
    p_janela_segundos: janelaSegundos,
  });
  if (error) console.error("Limite de uso indisponível:", error.message);
  return data === true;
}

export async function zerarLimite(chave: string): Promise<void> {
  const { error } = await bancoDoServico().from("limites_de_uso").delete().eq("chave", chave);
  if (error) console.error("Limite de uso não foi zerado:", error.message);
}
