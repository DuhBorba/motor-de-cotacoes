import "server-only";

import type { Caminho, Periodo, VendasDoDia } from "@/lib/periodo";
import type { Banco } from "./catalogo";

type Soma = { vendas: number; perdidas: number; mensalidades: number; adesoes: number };
type Veiculo = { marca: string | null; modelo: string | null };
export type PainelDeVendas = {
  agora: Soma; antes: Soma;
  dias: VendasDoDia[]; dias_antes: VendasDoDia[];
  caminho: Caminho & { chegaram_antes: number };
  origens: { origem: "site" | "vendedor"; chegaram: number; fecharam: number }[];
  equipe: {
    id: string; nome: string; vendas: number; mensalidades: number; perdidas: number;
    abertas: number; paradas: number;
  }[];
  planos: { nome: string; vendas: number; mensalidades: number }[];
  estados: { uf: string | null; vendas: number; mensalidades: number }[];
  motivos: { motivo: string; total: number }[];
  ultimas: (Veiculo & {
    id: string; cliente_nome: string; vendedor: string; etapa_desde: string; plano: string; mensalidade: number;
  })[];
  abertas: number; paradas: number;
  mais_paradas: (Veiculo & {
    id: string; cliente_nome: string; etapa: "novo_lead" | "cotacao" | "em_negociacao";
    vendedor: string; whatsapp: string | null; mexida_em: string;
  })[];
};
export type FiltrosDoPainel = { vendedor?: string; base?: string; tipo?: string; origem?: string };

/** Os números da tela Vendas. O banco só responde ao administrador. */
export async function lerPainel(banco: Banco, p: Periodo, filtros: FiltrosDoPainel = {}): Promise<PainelDeVendas> {
  const { data, error } = await banco.rpc("painel_de_vendas", {
    p_de: p.de, p_ate: p.ate, p_antes_de: p.antesDe, p_antes_ate: p.antesAte,
    p_vendedor: filtros.vendedor, p_base: filtros.base, p_tipo: filtros.tipo, p_origem: filtros.origem,
  });
  if (error) throw new Error(error.message);
  return data as unknown as PainelDeVendas;
}
