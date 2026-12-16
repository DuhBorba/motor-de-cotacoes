import { ehDataValida, somarDias } from "./datas";
import { aplicarCupom, ehCentavosValido, percentualEmBps } from "./dinheiro";
import { normalizar } from "./normalizar";
import type {
  Adicional,
  Catalogo,
  Categoria,
  CodigoErro,
  EntradaCotacao,
  ListaDeVeiculos,
  PlanoCotado,
  Regional,
  ResultadoCotacao,
  ResultadoErro,
  ResultadoForaDaTabela,
  TabelaDePrecos,
  TipoVeiculo,
} from "./tipos";

export const CUPONS = [5, 10, 15] as const;
export const DIAS_DE_VALIDADE = 7;
const TIPOS: readonly TipoVeiculo[] = ["carro", "moto", "caminhao"];

const MENSAGENS: Record<Exclude<CodigoErro, "entrada_invalida">, string> = {
  base_inexistente: "Essa base não existe.",
  uf_obrigatoria: "Escolha o estado de circulação.",
  uf_sem_regional: "Esse estado não é atendido por nenhuma regional.",
  regional_fora_da_base: "A sua base não atende a regional desse estado.",
  sem_tabela_vigente: "Não há tabela de preços em vigor para essa regional nessa data.",
  sem_plano_na_faixa: "Nenhum plano tem preço para essa faixa de valor.",
  plano_indisponivel: "O plano escolhido não está disponível para esse veículo.",
  adicionais_conflitantes: "Dois adicionais marcados não podem ir juntos no mesmo plano.",
};

function erro(codigo: Exclude<CodigoErro, "entrada_invalida">): ResultadoErro {
  return { status: "erro", codigo, mensagem: MENSAGENS[codigo] };
}

function entradaInvalida(mensagem: string): ResultadoErro {
  return { status: "erro", codigo: "entrada_invalida", mensagem };
}

function validarEntrada(e: EntradaCotacao): ResultadoErro | null {
  if (!ehDataValida(e.data)) return entradaInvalida("Data da cotação inválida.");
  if (!TIPOS.includes(e.tipo)) return entradaInvalida("Tipo de veículo inválido.");
  if (typeof e.marca !== "string" || typeof e.modelo !== "string") {
    return entradaInvalida("Informe a marca e o modelo do veículo.");
  }
  if (!ehCentavosValido(e.valor_fipe_centavos)) {
    return entradaInvalida("Valor FIPE inválido.");
  }
  if (e.ano_modelo != null && !Number.isInteger(e.ano_modelo)) {
    return entradaInvalida("Ano do modelo inválido.");
  }
  if (e.cupom_pct != null && !CUPONS.some((c) => c === e.cupom_pct)) {
    return entradaInvalida("O cupom precisa ser de 5, 10 ou 15%.");
  }
  for (const valor of Object.values(e.adesoes ?? {})) {
    if (valor != null && !ehCentavosValido(valor)) {
      return entradaInvalida("A adesão combinada precisa ser zero ou mais.");
    }
  }
  return null;
}

/** R1 a R3: a regional sai do estado, e a base precisa atender a regional. */
export function acharRegional(
  catalogo: Pick<Catalogo, "regionais" | "bases">,
  baseId: string,
  uf: string | null | undefined,
): Regional | ResultadoErro {
  const base = catalogo.bases.find((b) => b.id === baseId);
  if (!base) return erro("base_inexistente");

  const estado = (uf ?? "").trim().toUpperCase();
  if (!estado) {
    const unica = base.regionais.length === 1 ? base.regionais[0] : null;
    const regional = catalogo.regionais.find((r) => r.id === unica);
    return regional ?? erro("uf_obrigatoria");
  }

  const regional = catalogo.regionais.find((r) =>
    r.ufs.some((u) => u.toUpperCase() === estado),
  );
  if (!regional) return erro("uf_sem_regional");
  if (!base.regionais.includes(regional.id)) return erro("regional_fora_da_base");
  return regional;
}

/** R4: as duas pontas da vigência valem; em sobreposição, vence a mais recente. */
export function acharTabela<
  T extends Pick<TabelaDePrecos, "regional" | "vigente_de" | "vigente_ate">,
>(tabelas: T[], regionalId: string, data: string): T | null {
  let escolhida: T | null = null;
  for (const t of tabelas) {
    if (t.regional !== regionalId) continue;
    if (t.vigente_de > data) continue;
    if (t.vigente_ate !== null && t.vigente_ate < data) continue;
    if (!escolhida || t.vigente_de > escolhida.vigente_de) escolhida = t;
  }
  return escolhida;
}

type CategoriaAchada = { categoria: Categoria; ano_minimo: number | null };

/** R5 a R8: versão exata vence família; família mais longa vence a mais curta. */
export function acharCategoria(
  categorias: Categoria[],
  lista: ListaDeVeiculos | undefined,
  veiculo: Pick<EntradaCotacao, "tipo" | "marca" | "modelo">,
): CategoriaAchada | null {
  const candidatas = categorias
    .filter((c) => c.tipo_veiculo === veiculo.tipo)
    .sort((a, b) => a.desempate - b.desempate);

  // Caminhão vai direto, sem consultar lista (R5).
  if (veiculo.tipo === "caminhao") {
    return candidatas[0] ? { categoria: candidatas[0], ano_minimo: null } : null;
  }

  const marca = normalizar(veiculo.marca);
  const modelo = normalizar(veiculo.modelo);
  if (!marca || !modelo || !lista) return null;

  let melhorFamilia: (CategoriaAchada & { tamanho: number }) | null = null;
  // As candidatas já estão na ordem do desempate: a primeira versão igual vence,
  // e família só troca a melhor quando for ESTRITAMENTE mais longa.
  for (const categoria of candidatas) {
    for (const item of lista[categoria.id] ?? []) {
      if (normalizar(item.marca) !== marca) continue;
      if (item.versoes.some((v) => normalizar(v) === modelo)) {
        return { categoria, ano_minimo: item.ano_minimo };
      }
      for (const familia of item.familias) {
        const inicio = normalizar(familia);
        if (!inicio || !modelo.startsWith(inicio)) continue;
        if (!melhorFamilia || inicio.length > melhorFamilia.tamanho) {
          melhorFamilia = {
            categoria,
            ano_minimo: item.ano_minimo,
            tamanho: inicio.length,
          };
        }
      }
    }
  }
  return melhorFamilia;
}

/** R21. A exclusão vale nos dois sentidos, mesmo cadastrada só de um lado. */
function temConflito(marcados: string[], adicionais: Map<string, Adicional>): boolean {
  return marcados.some((a) =>
    marcados.some((b) => a !== b && adicionais.get(a)?.conflita_com.includes(b)),
  );
}

export function cotar(catalogo: Catalogo, entrada: EntradaCotacao): ResultadoCotacao {
  const invalida = validarEntrada(entrada);
  if (invalida) return invalida;

  const regional = acharRegional(catalogo, entrada.base, entrada.uf);
  if ("status" in regional) return regional;

  const tabela = acharTabela(catalogo.tabelas, regional.id, entrada.data);
  if (!tabela) return erro("sem_tabela_vigente");

  const valida_ate = somarDias(entrada.data, DIAS_DE_VALIDADE);
  const foraDaTabela = (
    dados: Pick<ResultadoForaDaTabela, "categoria" | "motivo" | "mensagem"> &
      Partial<Pick<ResultadoForaDaTabela, "teto_centavos" | "cobre_desde">>,
  ): ResultadoForaDaTabela => ({
    status: "fora_da_tabela",
    regional: regional.id,
    tabela: tabela.id,
    teto_centavos: null,
    cobre_desde: null,
    valida_ate,
    ...dados,
  });

  const achada = acharCategoria(
    catalogo.categorias,
    catalogo.listas_de_veiculos[tabela.lista_de_veiculos],
    entrada,
  );
  if (!achada) {
    return foraDaTabela({
      categoria: null,
      motivo: "nao_coberto",
      mensagem: "Sem plano disponível para esse veículo.",
    });
  }
  const { categoria, ano_minimo } = achada;

  if (ano_minimo != null && entrada.ano_modelo != null && entrada.ano_modelo < ano_minimo) {
    return foraDaTabela({
      categoria: categoria.id,
      motivo: "ano_nao_coberto",
      mensagem: `Essa marca só é coberta a partir do ano ${ano_minimo}.`,
      cobre_desde: ano_minimo,
    });
  }

  const faixas = tabela.faixas.filter((f) => f.categoria === categoria.id);
  if (faixas.length === 0) {
    return foraDaTabela({
      categoria: categoria.id,
      motivo: "sem_faixa",
      mensagem: `Ainda não há tabela de preços para ${categoria.nome}.`,
    });
  }

  const valor = entrada.valor_fipe_centavos;
  const teto = Math.max(...faixas.map((f) => f.fipe_ate_centavos));
  if (valor > teto) {
    return foraDaTabela({
      categoria: categoria.id,
      motivo: "acima_do_teto",
      mensagem: "O valor FIPE passa do teto dessa categoria.",
      teto_centavos: teto,
    });
  }

  const faixa = faixas.find(
    (f) => f.fipe_de_centavos <= valor && valor <= f.fipe_ate_centavos,
  );
  if (!faixa) {
    // Só acontece se a Configuração deixar um buraco entre as faixas.
    return foraDaTabela({
      categoria: categoria.id,
      motivo: "sem_faixa",
      mensagem: "Nenhuma faixa da tabela cobre esse valor FIPE.",
    });
  }

  const planos = catalogo.planos
    .filter((p) => faixa.mensalidades[p.id] != null && p.regionais.includes(regional.id))
    .sort((a, b) => a.ordem - b.ordem);
  if (planos.length === 0) return erro("sem_plano_na_faixa");

  const escolhido = entrada.plano || null;
  if (escolhido && !planos.some((p) => p.id === escolhido)) {
    return erro("plano_indisponivel");
  }

  const servicos = new Map(catalogo.servicos.map((s) => [s.id, s]));
  const adicionais = new Map(catalogo.adicionais.map((a) => [a.id, a]));
  const cupom = entrada.cupom_pct ?? null;
  const adesaoDeTabela = faixa.adesao_centavos ?? tabela.adesao_padrao_centavos;

  const cotados: PlanoCotado[] = [];
  for (const plano of planos) {
    const composicao = plano.composicao[regional.id];
    const pedidos = new Set(entrada.adicionais?.[plano.id] ?? []);
    const oferecidos = (composicao?.adicionais ?? []).map((a) => ({
      adicional: a.adicional,
      nome: adicionais.get(a.adicional)?.nome ?? a.adicional,
      preco_centavos: a.preco_centavos,
      marcado: pedidos.has(a.adicional),
      conflita_com: adicionais.get(a.adicional)?.conflita_com ?? [],
    }));
    const marcados = oferecidos.filter((a) => a.marcado);
    const idsMarcados = marcados.map((a) => a.adicional);
    if (temConflito(idsMarcados, adicionais)) return erro("adicionais_conflitantes");

    const original = faixa.mensalidades[plano.id] as number;
    const somaAdicionais = marcados.reduce((soma, a) => soma + a.preco_centavos, 0);

    cotados.push({
      plano: plano.id,
      nome: plano.nome,
      descricao: plano.descricao,
      selecionado: plano.id === escolhido,
      servicos: (composicao?.servicos ?? []).map((s) => ({
        nome: servicos.get(s.servico)?.nome ?? s.servico,
        detalhe: s.detalhe || null,
      })),
      adicionais: oferecidos,
      adicionais_marcados: idsMarcados,
      mensalidade_original_centavos: original,
      adicionais_centavos: somaAdicionais,
      mensalidade_final_centavos: aplicarCupom(original + somaAdicionais, cupom),
      adesao_original_centavos: adesaoDeTabela,
      adesao_final_centavos: entrada.adesoes?.[plano.id] ?? adesaoDeTabela,
    });
  }

  const { participacao } = faixa;
  return {
    status: "ok",
    regional: regional.id,
    tabela: tabela.id,
    categoria: categoria.id,
    faixa: [faixa.fipe_de_centavos, faixa.fipe_ate_centavos],
    participacao: {
      tipo: participacao.tipo,
      bps: participacao.tipo === "percentual" ? participacao.bps : null,
      valor_centavos:
        participacao.tipo === "percentual"
          ? percentualEmBps(valor, participacao.bps)
          : participacao.centavos,
    },
    cobra_rastreador: faixa.cobra_rastreador,
    adesao_original_centavos: adesaoDeTabela,
    adesao_final_centavos:
      cotados.find((p) => p.selecionado)?.adesao_final_centavos ?? adesaoDeTabela,
    cupom_pct: cupom,
    planos: cotados,
    valida_ate,
  };
}
