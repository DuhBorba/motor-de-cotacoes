/**
 * Tipos do motor de cotação.
 *
 * O catálogo tem o MESMO formato do `dados.json` do teste. Assim os casos de
 * conferência rodam direto no arquivo, e o serviço que lê o banco só precisa
 * remontar esse formato.
 */

export type TipoVeiculo = "carro" | "moto" | "caminhao";

export type Regional = { id: string; nome: string; ufs: string[] };
export type Base = { id: string; nome: string; regionais: string[] };
export type Categoria = {
  id: string;
  nome: string;
  tipo_veiculo: string;
  desempate: number;
};
export type Servico = { id: string; nome: string };
export type Adicional = { id: string; nome: string; conflita_com: string[] };

export type Composicao = {
  servicos: { servico: string; detalhe?: string | null }[];
  adicionais: { adicional: string; preco_centavos: number }[];
};

export type Plano = {
  id: string;
  nome: string;
  descricao: string;
  ordem: number;
  regionais: string[];
  composicao: Record<string, Composicao | undefined>;
};

export type Participacao =
  | { tipo: "fixa"; centavos: number }
  | { tipo: "percentual"; bps: number };

export type Faixa = {
  categoria: string;
  fipe_de_centavos: number;
  fipe_ate_centavos: number;
  adesao_centavos: number | null;
  participacao: Participacao;
  cobra_rastreador: boolean;
  mensalidades: Record<string, number | undefined>;
};

export type TabelaDePrecos = {
  id: string;
  regional: string;
  nome: string;
  vigente_de: string;
  vigente_ate: string | null;
  adesao_padrao_centavos: number;
  lista_de_veiculos: string;
  faixas: Faixa[];
};

export type MarcaDaLista = {
  marca: string;
  ano_minimo: number | null;
  familias: string[];
  versoes: string[];
};

/** Categoria -> marcas cobertas naquela categoria. */
export type ListaDeVeiculos = Record<string, MarcaDaLista[] | undefined>;

export type Catalogo = {
  regionais: Regional[];
  bases: Base[];
  categorias: Categoria[];
  servicos: Servico[];
  adicionais: Adicional[];
  planos: Plano[];
  tabelas: TabelaDePrecos[];
  listas_de_veiculos: Record<string, ListaDeVeiculos | undefined>;
};

export type EntradaCotacao = {
  data: string;
  base: string;
  uf?: string | null;
  tipo: TipoVeiculo;
  marca: string;
  modelo: string;
  ano_modelo?: number | null;
  valor_fipe_centavos: number;
  plano?: string | null;
  adicionais?: Record<string, string[] | undefined> | null;
  adesoes?: Record<string, number | null | undefined> | null;
  cupom_pct?: number | null;
};

export type CodigoErro =
  | "entrada_invalida"
  | "base_inexistente"
  | "uf_obrigatoria"
  | "uf_sem_regional"
  | "regional_fora_da_base"
  | "sem_tabela_vigente"
  | "sem_plano_na_faixa"
  | "plano_indisponivel"
  | "adicionais_conflitantes";

export type MotivoForaDaTabela =
  | "nao_coberto"
  | "ano_nao_coberto"
  | "sem_faixa"
  | "acima_do_teto";

export type ResultadoErro = {
  status: "erro";
  codigo: CodigoErro;
  mensagem: string;
};

export type ResultadoForaDaTabela = {
  status: "fora_da_tabela";
  regional: string;
  tabela: string;
  categoria: string | null;
  motivo: MotivoForaDaTabela;
  mensagem: string;
  teto_centavos: number | null;
  cobre_desde: number | null;
  valida_ate: string;
};

export type AdicionalCotado = {
  adicional: string;
  nome: string;
  preco_centavos: number;
  marcado: boolean;
  conflita_com: string[];
};

export type PlanoCotado = {
  plano: string;
  nome: string;
  descricao: string;
  selecionado: boolean;
  servicos: { nome: string; detalhe: string | null }[];
  adicionais: AdicionalCotado[];
  adicionais_marcados: string[];
  mensalidade_original_centavos: number;
  adicionais_centavos: number;
  mensalidade_final_centavos: number;
  adesao_original_centavos: number;
  adesao_final_centavos: number;
};

export type ResultadoOk = {
  status: "ok";
  regional: string;
  tabela: string;
  categoria: string;
  faixa: [number, number];
  participacao: {
    tipo: "fixa" | "percentual";
    bps: number | null;
    valor_centavos: number;
  };
  cobra_rastreador: boolean;
  adesao_original_centavos: number;
  adesao_final_centavos: number;
  cupom_pct: number | null;
  planos: PlanoCotado[];
  valida_ate: string;
};

export type ResultadoCotacao =
  | ResultadoErro
  | ResultadoForaDaTabela
  | ResultadoOk;
