import "server-only";

import { z } from "zod";
import { lerReais } from "@/lib/formatos";
import type { TipoVeiculo } from "@/motor";

/**
 * Tabela FIPE pela API pública. Resposta de terceiro é hostil: endereço do servidor, códigos
 * conferidos, tempo máximo e formato validado. O cache de um dia existe porque o limite
 * é de 500 consultas por dia, e o preço só muda uma vez por mês.
 */
const RAIZ = process.env.FIPE_URL || "https://fipe.parallelum.com.br/api/v2";
const TIPO: Record<TipoVeiculo, string> = {
  carro: "cars",
  moto: "motorcycles",
  caminhao: "trucks",
};
const UM_DIA = 86_400;

const Lista = z
  .array(z.object({ code: z.string().max(20), name: z.string().min(1).max(200) }))
  .max(5000);
const Preco = z.object({
  price: z.string().max(40),
  brand: z.string().min(1).max(80),
  model: z.string().min(1).max(160),
  modelYear: z.number().int(),
  referenceMonth: z.string().max(40),
});

export class FipeIndisponivel extends Error {}

async function buscar<T>(caminho: string, formato: z.ZodType<T>): Promise<T> {
  try {
    const token = process.env.FIPE_TOKEN;
    const r = await fetch(`${RAIZ}${caminho}`, {
      headers: token ? { "X-Subscription-Token": token } : {},
      signal: AbortSignal.timeout(7000),
      next: { revalidate: UM_DIA },
    });
    if (!r.ok) throw new Error(`situação ${r.status}`);
    return formato.parse(await r.json());
  } catch (e) {
    console.warn("FIPE indisponível:", caminho, e instanceof Error ? e.message : "");
    throw new FipeIndisponivel();
  }
}

const Codigo = z.string().regex(/^\d{1,8}$/);
export const VeiculoNaFipe = z.object({
  marca: Codigo, modelo: Codigo, ano: z.string().regex(/^\d{1,5}-\d{1,2}$/),
});
const Consulta = VeiculoNaFipe.partial().extend({ tipo: z.enum(["carro", "moto", "caminhao"]) });
export type ConsultaNaFipe = z.infer<typeof Consulta>;
export const lerConsulta = (filtros: URLSearchParams) =>
  Consulta.safeParse(Object.fromEntries(filtros));

/** marcas -> modelos -> anos -> preço, conforme o que vier preenchido. */
export async function consultarFipe({ tipo, marca, modelo, ano }: ConsultaNaFipe) {
  if (marca && modelo && ano) return { preco: await precoDaFipe(tipo, marca, modelo, ano) };
  if (marca && modelo) return { opcoes: await anosDaFipe(tipo, marca, modelo) };
  return { opcoes: marca ? await modelosDaFipe(tipo, marca) : await marcasDaFipe(tipo) };
}

export type Opcao = { codigo: string; nome: string };
const opcoes = (lista: z.infer<typeof Lista>): Opcao[] =>
  lista.map((i) => ({ codigo: i.code, nome: i.name }));

export async function marcasDaFipe(tipo: TipoVeiculo) {
  return opcoes(await buscar(`/${TIPO[tipo]}/brands`, Lista));
}

export async function modelosDaFipe(tipo: TipoVeiculo, marca: string) {
  return opcoes(await buscar(`/${TIPO[tipo]}/brands/${marca}/models`, Lista));
}

export async function anosDaFipe(tipo: TipoVeiculo, marca: string, modelo: string) {
  const lista = opcoes(
    await buscar(`/${TIPO[tipo]}/brands/${marca}/models/${modelo}/years`, Lista),
  );
  return lista.map((a) => ({ ...a, nome: a.nome.replace(/^32000\b/, "Zero km") }));
}

export async function precoDaFipe(
  tipo: TipoVeiculo,
  marca: string,
  modelo: string,
  ano: string,
) {
  const p = await buscar(
    `/${TIPO[tipo]}/brands/${marca}/models/${modelo}/years/${ano}`,
    Preco,
  );
  const centavos = lerReais(p.price);
  if (centavos === null) throw new FipeIndisponivel();
  return {
    marca: p.brand,
    modelo: p.model,
    ano: p.modelYear,
    valor_fipe_centavos: centavos,
    referencia: p.referenceMonth,
  };
}
