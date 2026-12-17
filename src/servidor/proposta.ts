import "server-only";

import { z } from "zod";
import { dataBr, linkWhatsApp, numeroCotacao } from "@/lib/formatos";
import { NOME_DA_MARCA } from "@/componentes/marca";
import { bancoDoServico } from "./banco";
import { lerRetrato, type Retrato } from "./retrato";

/** Endereço público do app. Na Vercel sai do domínio de produção do projeto. */
export function enderecoDoApp(): string {
  const proprio = process.env.APP_URL?.replace(/\/+$/, "");
  if (proprio) return proprio;
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return vercel ? `https://${vercel}` : "http://localhost:3000";
}

export const linkDaProposta = (token: string) => `${enderecoDoApp()}/p/${token}`;

/** O contato vem da negociação, e não do retrato: quem corrigiu o celular espera que valha. */
export function mensagemDaProposta(
  r: Retrato, numero: number, token: string, cliente: { cliente_nome: string; cliente_celular: string },
): string {
  const { resultado } = r;
  return linkWhatsApp(
    cliente.cliente_celular,
    `Olá, ${cliente.cliente_nome.split(" ")[0]}! Aqui é ${r.vendedor.nome}, da ${NOME_DA_MARCA}. ` +
      `A proposta de proteção do seu ${r.veiculo.marca} ${r.veiculo.modelo} está pronta ` +
      `(nº ${numeroCotacao(numero)}, válida até ${dataBr(resultado.valida_ate)}): ${linkDaProposta(token)}`,
  );
}

/**
 * Proposta pública. Usa a chave de serviço porque quem abre não tem login: a porta é o
 * token, um UUID aleatório, e só sai cotação com plano.
 */
export async function propostaPorToken(token: string) {
  const lido = z.uuid().safeParse(token);
  if (!lido.success) return null;
  const { data } = await bancoDoServico()
    .from("cotacoes")
    .select("id, numero, data, valida_ate, criada_em, retrato")
    .eq("token", lido.data).eq("status", "ok")
    .maybeSingle();
  if (!data) return null;
  const retrato = lerRetrato(data.retrato);
  if (retrato.resultado.status !== "ok") return null;
  return { ...data, retrato, resultado: retrato.resultado };
}
