import "server-only";

import { unstable_cache } from "next/cache";
import { NOME_DA_MARCA } from "@/componentes/marca";
import { linkWhatsApp } from "@/lib/formatos";
import { bancoDoServico } from "./banco";
import { FipeIndisponivel, type ConsultaNaFipe } from "./fipe";
import { enderecoDoApp } from "./proposta";
import { dentroDoLimite } from "./sessao";

export type PlanoDaVitrine = {
  id: string; nome: string; descricao: string; tipo: string;
  desde_centavos: number; servicos: string[];
};

/** Planos da página pública. Cinco minutos de cópia: visita em massa não chega ao banco. */
export const vitrine = unstable_cache(
  async (): Promise<PlanoDaVitrine[]> => {
    const { data, error } = await bancoDoServico().rpc("vitrine_do_site");
    if (error) throw new Error(error.message);
    return data as unknown as PlanoDaVitrine[];
  },
  ["vitrine-do-site"],
  { revalidate: 300 },
);

const UM_DIA = 86_400;

/**
 * Toda busca na FIPE que nasce na página pública passa por aqui, seja da lista, seja da cotação.
 * A FIPE aceita 500 buscas por dia para todo mundo: o site faz no máximo 300 novas, e as outras
 * 200 ficam para a equipe. Só a que deu certo fica guardada e deixa de contar.
 */
export async function buscaDoSite<T>(
  { tipo, marca = "", modelo = "", ano = "" }: ConsultaNaFipe, buscar: () => Promise<T>,
): Promise<T> {
  const chave = `fipe-busca:${tipo}/${marca}/${modelo}/${ano}`;
  const { data: repetida } = await bancoDoServico()
    .from("limites_de_uso").select("chave").eq("chave", chave)
    .gt("janela_inicio", new Date(Date.now() - UM_DIA * 1000).toISOString()).maybeSingle();
  if (repetida) return buscar();
  if (!(await dentroDoLimite("fipe-site-no-dia", 300, UM_DIA))) throw new FipeIndisponivel();
  const achado = await buscar();
  await dentroDoLimite(chave, 1, UM_DIA);
  return achado;
}

export const CodigoDoLink = /^[0-9a-f]{8}$/;

/** O link que o vendedor divulga. Quem cota por ele cai na lista desse vendedor. */
export const linkParaCotar = (codigo: string) => `${enderecoDoApp()}/cote/${codigo}`;

/** O primeiro contato com quem chegou pelo site, já escrito no WhatsApp do vendedor. */
export const chamarClienteDoSite = (
  n: { cliente_nome: string; cliente_celular: string; marca: string | null; modelo: string | null }, vendedor: string,
) =>
  linkWhatsApp(
    n.cliente_celular,
    `Olá, ${n.cliente_nome.split(" ")[0]}! Aqui é ${vendedor}, da ${NOME_DA_MARCA}. ` +
      (n.marca
        ? `Recebi o seu pedido de cotação do ${n.marca} ${n.modelo} pelo site. Posso ajudar com alguma dúvida?`
        : "Vi que você começou uma cotação no nosso site. Qual é o veículo que você quer proteger?"),
  );

/** Quem divulgou o link. Só o primeiro nome sai para a página. */
export async function donoDoLink(codigo: string): Promise<{ codigo: string; nome: string } | null> {
  if (!CodigoDoLink.test(codigo)) return null;
  const { data } = await bancoDoServico()
    .from("perfis").select("nome").eq("codigo_do_link", codigo).eq("ativo", true).maybeSingle();
  return data ? { codigo, nome: data.nome.split(" ")[0] } : null;
}
