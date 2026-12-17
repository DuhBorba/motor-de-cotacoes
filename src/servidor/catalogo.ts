import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  normalizar,
  type Catalogo,
  type EntradaCotacao,
  type Faixa,
  type ListaDeVeiculos,
  type Participacao,
} from "@/motor";
import type { Database } from "./banco.types";
import type { Pessoa } from "./sessao";

export type Banco = SupabaseClient<Database>;

type FaixaDoBanco = {
  categoria_id: string;
  fipe_de_centavos: number;
  fipe_ate_centavos: number;
  adesao_centavos: number | null;
  participacao_tipo: string;
  participacao_centavos: number | null;
  participacao_bps: number | null;
  cobra_rastreador: boolean;
  faixa_mensalidades: { plano_id: string; centavos: number }[];
};

export function faixaDoBanco(f: FaixaDoBanco): Faixa {
  const participacao: Participacao =
    f.participacao_tipo === "percentual"
      ? { tipo: "percentual", bps: f.participacao_bps as number }
      : { tipo: "fixa", centavos: f.participacao_centavos as number };
  return {
    categoria: f.categoria_id,
    fipe_de_centavos: f.fipe_de_centavos,
    fipe_ate_centavos: f.fipe_ate_centavos,
    adesao_centavos: f.adesao_centavos,
    participacao,
    cobra_rastreador: f.cobra_rastreador,
    mensalidades: Object.fromEntries(
      f.faixa_mensalidades.map((m) => [m.plano_id, m.centavos]),
    ),
  };
}

function dados<T>(resposta: { data: T | null; error: { message: string } | null }): T {
  if (resposta.error) throw new Error(`Falha ao ler o catálogo: ${resposta.error.message}`);
  return resposta.data as T;
}

const porPosicao = (a: { posicao: number }, b: { posicao: number }) => a.posicao - b.posicao;

/**
 * Lê do banco só o pedaço do catálogo que uma cotação usa, no formato do motor:
 * as tabelas da regional do estado e as listas da marca do veículo. Tudo em
 * paralelo, com o direito de quem está logado.
 */
export async function lerCatalogo(
  banco: Banco,
  veiculo: { marca: string; uf?: string | null },
): Promise<Catalogo> {
  const campos =
    "id, regional_id, nome, vigente_de, vigente_ate, adesao_padrao_centavos, lista_id, " +
    "faixas(categoria_id, fipe_de_centavos, fipe_ate_centavos, adesao_centavos, " +
    "participacao_tipo, participacao_centavos, participacao_bps, cobra_rastreador, " +
    "faixa_mensalidades(plano_id, centavos))";
  const uf = veiculo.uf?.trim().toUpperCase();

  const [regionais, bases, categorias, servicos, adicionais, conflitos, planos, tabelas, marcas] =
    await Promise.all([
      banco.from("regionais").select("id, nome, regional_ufs(uf)").then(dados),
      banco.from("bases").select("id, nome, base_regionais(regional_id)").then(dados),
      banco.from("categorias").select("id, nome, tipo_veiculo, desempate").then(dados),
      banco.from("servicos").select("id, nome").then(dados),
      banco.from("adicionais").select("id, nome").then(dados),
      banco.from("adicional_conflitos").select("adicional_a, adicional_b").then(dados),
      banco
        .from("planos")
        .select(
          "id, nome, descricao, ordem, plano_regionais(regional_id), " +
            "plano_servicos(regional_id, servico_id, posicao, detalhe), " +
            "plano_adicionais(regional_id, adicional_id, posicao, preco_centavos)",
        )
        .returns<PlanoDoBanco[]>()
        .then(dados),
      (uf
        ? banco
            .from("tabelas_preco")
            .select(`${campos}, regionais!inner(regional_ufs!inner(uf))`)
            .eq("regionais.regional_ufs.uf", uf)
        : banco.from("tabelas_preco").select(campos)
      )
        .returns<TabelaDoBanco[]>()
        .then(dados),
      banco
        .from("lista_marcas")
        .select("lista_id, categoria_id, marca, ano_minimo, familias, versoes")
        .eq("marca_norm", normalizar(veiculo.marca))
        .then(dados),
    ]);

  const listas: Record<string, ListaDeVeiculos> = {};
  for (const t of tabelas) listas[t.lista_id] ??= {};
  for (const m of marcas) {
    const lista = listas[m.lista_id];
    if (!lista) continue;
    (lista[m.categoria_id] ??= []).push({
      marca: m.marca,
      ano_minimo: m.ano_minimo,
      familias: m.familias,
      versoes: m.versoes,
    });
  }

  return {
    regionais: regionais.map((r) => ({
      id: r.id,
      nome: r.nome,
      ufs: r.regional_ufs.map((u) => u.uf),
    })),
    bases: bases.map((b) => ({
      id: b.id,
      nome: b.nome,
      regionais: b.base_regionais.map((r) => r.regional_id),
    })),
    categorias,
    servicos,
    adicionais: adicionais.map((a) => ({
      ...a,
      conflita_com: conflitos.flatMap((c) =>
        c.adicional_a === a.id ? [c.adicional_b] : c.adicional_b === a.id ? [c.adicional_a] : [],
      ),
    })),
    planos: planos.map((p) => {
      const atendidas = p.plano_regionais.map((r) => r.regional_id);
      return {
        id: p.id,
        nome: p.nome,
        descricao: p.descricao,
        ordem: p.ordem,
        regionais: atendidas,
        composicao: Object.fromEntries(
          atendidas.map((regional) => [
            regional,
            {
              // O embed do PostgREST não garante ordem: a posição manda.
              servicos: p.plano_servicos
                .filter((s) => s.regional_id === regional)
                .sort(porPosicao)
                .map((s) => ({ servico: s.servico_id, detalhe: s.detalhe })),
              adicionais: p.plano_adicionais
                .filter((a) => a.regional_id === regional)
                .sort(porPosicao)
                .map((a) => ({ adicional: a.adicional_id, preco_centavos: a.preco_centavos })),
            },
          ]),
        ),
      };
    }),
    tabelas: tabelas.map((t) => ({
      id: t.id,
      regional: t.regional_id,
      nome: t.nome,
      vigente_de: t.vigente_de,
      vigente_ate: t.vigente_ate,
      adesao_padrao_centavos: t.adesao_padrao_centavos,
      lista_de_veiculos: t.lista_id,
      faixas: t.faixas.map(faixaDoBanco),
    })),
    listas_de_veiculos: listas,
  };
}

/** Um caso da Conferência, para repetir na tela. Só o administrador chega aqui. */
export async function lerCaso(
  banco: Banco, pessoa: Pessoa, id: string | string[] | undefined,
): Promise<{ id: string; titulo: string; entrada: EntradaCotacao } | null> {
  if (pessoa.papel !== "admin" || typeof id !== "string") return null;
  const { data } = await banco
    .from("casos_conferencia").select("id, titulo, entrada").eq("id", id).maybeSingle();
  return data && { ...data, entrada: data.entrada as unknown as EntradaCotacao };
}

type PlanoDoBanco = {
  id: string;
  nome: string;
  descricao: string;
  ordem: number;
  plano_regionais: { regional_id: string }[];
  plano_servicos: {
    regional_id: string;
    servico_id: string;
    posicao: number;
    detalhe: string | null;
  }[];
  plano_adicionais: {
    regional_id: string;
    adicional_id: string;
    posicao: number;
    preco_centavos: number;
  }[];
};

type TabelaDoBanco = {
  id: string;
  regional_id: string;
  nome: string;
  vigente_de: string;
  vigente_ate: string | null;
  adesao_padrao_centavos: number;
  lista_id: string;
  faixas: FaixaDoBanco[];
};
