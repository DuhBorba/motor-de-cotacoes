import "server-only";

import type { ResultadoForaDaTabela, ResultadoOk, TipoVeiculo } from "@/motor";
import type { Json } from "./banco.types";

/**
 * O que fica gravado em cada cotação (R26). Tudo por extenso: nome, texto e valor, para
 * a proposta continuar igual mesmo que o cadastro mude ou seja apagado.
 */
export type Retrato = {
  versao: 1;
  /** Sem id quando quem cotou foi o próprio cliente, no site. */
  cotado_por: { id: string | null; nome: string };
  vendedor: { nome: string; whatsapp: string | null };
  base: { id: string; nome: string };
  regional: { id: string; nome: string };
  tabela: { id: string; nome: string; vigente_de: string; vigente_ate: string | null };
  categoria: { id: string; nome: string } | null;
  cliente: { nome: string; celular: string; email: string | null };
  veiculo: {
    placa: string | null;
    tipo: TipoVeiculo;
    marca: string;
    modelo: string;
    ano_modelo: number | null;
    valor_fipe_centavos: number;
    uf: string | null;
  };
  resultado: ResultadoOk | ResultadoForaDaTabela;
};

// Só `gravar_cotacao` escreve o retrato, e só com o que `gerarCotacao` montou.
export const lerRetrato = (json: Json) => json as unknown as Retrato;
