import "server-only";

import {
  acharTabela, type Catalogo, type ResultadoForaDaTabela, type ResultadoOk, type TipoVeiculo,
} from "@/motor";
import type { Database } from "./banco.types";
import type { Retrato } from "./retrato";

type Linha = Database["public"]["Tables"]["negociacoes"]["Row"];
type Veiculo = { tipo: TipoVeiculo; marca: string; modelo: string; valor_fipe_centavos: number };
type Negociacao = Veiculo & Pick<
  Linha, "cliente_nome" | "cliente_celular" | "cliente_email" | "placa" | "ano_modelo" | "uf"
>;

/** null quando o cliente do site parou no contato: sem veículo não há o que cotar. */
export function comVeiculo<N extends Linha>(n: N): (N & Veiculo) | null {
  const { tipo, marca, modelo, valor_fipe_centavos } = n;
  if (!tipo || !marca || !modelo || !valor_fipe_centavos) return null;
  return { ...n, tipo: tipo as TipoVeiculo, marca, modelo, valor_fipe_centavos };
}

/** O retrato da cotação (R26), igual para a equipe e para o site. */
export function montarRetrato({ catalogo, resultado, data, base: idDaBase, negociacao: n, cotadoPor, vendedor }: {
  catalogo: Catalogo;
  resultado: ResultadoOk | ResultadoForaDaTabela;
  data: string;
  base: string;
  negociacao: Negociacao;
  cotadoPor: Retrato["cotado_por"];
  vendedor: Retrato["vendedor"];
}): Retrato | null {
  const regional = catalogo.regionais.find((r) => r.id === resultado.regional);
  const tabela = acharTabela(catalogo.tabelas, resultado.regional, data);
  const base = catalogo.bases.find((b) => b.id === idDaBase);
  const categoria = catalogo.categorias.find((c) => c.id === resultado.categoria);
  if (!regional || !tabela || !base) return null;
  return {
    versao: 1,
    cotado_por: cotadoPor,
    vendedor,
    base: { id: base.id, nome: base.nome },
    regional: { id: regional.id, nome: regional.nome },
    tabela: {
      id: tabela.id, nome: tabela.nome,
      vigente_de: tabela.vigente_de, vigente_ate: tabela.vigente_ate,
    },
    categoria: categoria ? { id: categoria.id, nome: categoria.nome } : null,
    cliente: { nome: n.cliente_nome, celular: n.cliente_celular, email: n.cliente_email },
    veiculo: {
      placa: n.placa, tipo: n.tipo, marca: n.marca, modelo: n.modelo,
      ano_modelo: n.ano_modelo, valor_fipe_centavos: n.valor_fipe_centavos, uf: n.uf,
    },
    resultado,
  };
}
