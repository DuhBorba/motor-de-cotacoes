/**
 * Cada teste tenta furar uma regra chamando a API direto, sem passar pela tela.
 * Se a tela sumisse, estas regras continuariam de pé.
 */
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { cotar, somarDias, type EntradaCotacao } from "@/motor";
import { lerCatalogo } from "@/servidor/catalogo";
import { anonimo, comoDono, criarPessoa, entrar, servico, type Pessoa } from "../apoio/banco";

let ana: Pessoa; // vendedora
let beto: Pessoa; // outro vendedor
let admin: Pessoa;

const hoje = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

const VEICULO = {
  cliente_nome: "Cliente de Teste",
  cliente_celular: "11999990000",
  tipo: "carro",
  marca: "Hyundai",
  modelo: "Creta Attitude 1.6 16V Flex Aut.",
  ano_modelo: 2018,
  valor_fipe_centavos: 7782900,
  uf: "SP",
};

async function novaNegociacao(dono: Pessoa): Promise<string> {
  const id = randomUUID();
  const { error } = await dono.banco.from("negociacoes").insert({ id, ...VEICULO });
  if (error) throw new Error(error.message);
  return id;
}

async function gravarCotacao(
  dono: Pessoa,
  negociacao: string,
  mudar: Partial<EntradaCotacao> = {},
  chave = randomUUID(),
) {
  const entrada = {
    ...VEICULO, tipo: "carro" as const, data: hoje(), base: "ligados-internos",
    plano: "principal", ...mudar,
  };
  const resultado = cotar(await lerCatalogo(dono.banco, entrada), entrada);
  const { data, error } = await servico
    .rpc("gravar_cotacao", {
      p_negociacao: negociacao, p_autor: dono.id, p_chave_envio: chave,
      p_data: entrada.data, p_retrato: { resultado },
    })
    .single();
  if (error) throw new Error(error.message);
  return data;
}

const etapaDe = async (id: string) =>
  (await servico.from("negociacoes").select("etapa").eq("id", id).single()).data?.etapa;

beforeAll(async () => {
  [ana, beto, admin] = await Promise.all([
    criarPessoa("vendedor"), criarPessoa("vendedor"), criarPessoa("admin"),
  ]);
});

describe("sem login", () => {
  it("nenhuma tabela entrega linha, nem aceita escrita", async () => {
    const tabelas = await comoDono(async (c) => {
      const r = await c.query<{ nome: string }>(
        "select tablename as nome from pg_tables where schemaname = 'public'",
      );
      return r.rows.map((l) => l.nome);
    });
    expect(tabelas.length).toBeGreaterThan(20);
    for (const tabela of tabelas) {
      const { data, error } = await anonimo.from(tabela as "regionais").select("*").limit(1);
      expect(error?.code, tabela).toBe("42501");
      expect(data, tabela).toBeNull();
    }
    const escrita = await anonimo.from("regionais").insert({ id: "invasor", nome: "Invasor" });
    expect(escrita.error?.code).toBe("42501");
  });

  it("nenhuma função executa", async () => {
    const abertas = await comoDono((c) =>
      c.query(
        `select p.oid::regprocedure::text as funcao from pg_proc p
          where p.pronamespace in ('public'::regnamespace, 'privado'::regnamespace)
            and has_function_privilege('anon', p.oid, 'execute')`,
      ),
    );
    expect(abertas.rows).toEqual([]);
  });

  it("ninguém se cadastra sozinho", async () => {
    const { error } = await anonimo.auth.signUp({
      email: `invasor-${randomUUID()}@exemplo.com.br`, password: randomUUID(),
    });
    expect(error).not.toBeNull();
  });
});

describe("guardas do banco", () => {
  it("quem está logado só executa as funções abertas de propósito", async () => {
    const abertas = await comoDono((c) =>
      c.query<{ funcao: string }>(
        `select p.oid::regproc::text as funcao from pg_proc p
          where p.pronamespace in ('public'::regnamespace, 'privado'::regnamespace)
            and has_function_privilege('authenticated', p.oid, 'execute')
          order by 1`,
      ),
    );
    expect(abertas.rows.map((l) => l.funcao)).toEqual([
      // Quem vende: conferem dono e situação por dentro.
      "anotar_negociacao",
      // Configuração: conferem administrador por dentro.
      "duplicar_tabela",
      "mover_negociacao",
      // Vendas da equipe: confere administrador por dentro.
      "painel_de_vendas",
      // Apoio das policies, sem parâmetro.
      "privado.exigir_admin",
      "privado.sou_admin",
      "privado.sou_ativo",
      "resumo_do_inicio",
      "salvar_adicional",
      "salvar_base",
      "salvar_composicao",
      "salvar_faixas",
      "salvar_plano",
      "salvar_regional",
      "salvar_tabela",
    ]);
  });

  it("toda tabela tem RLS ligada", async () => {
    const sem = await comoDono((c) =>
      c.query(
        `select oid::regclass::text as tabela from pg_class
          where relnamespace in ('public'::regnamespace, 'privado'::regnamespace)
            and relkind in ('r', 'p') and not relrowsecurity`,
      ),
    );
    expect(sem.rows).toEqual([]);
  });

  it("tabela e função que ainda vão nascer já nascem fechadas", async () => {
    await comoDono(async (c) => {
      await c.query("begin");
      await c.query("create table public.cobaia (id int)");
      await c.query("create function public.cobaia_fn() returns int language sql as 'select 1'");
      const r = await c.query(`select
        (select relrowsecurity from pg_class where oid = 'public.cobaia'::regclass) as rls,
        has_table_privilege('anon', 'public.cobaia', 'select') as anon_le,
        has_function_privilege('anon', 'public.cobaia_fn()', 'execute') as anon_executa,
        has_function_privilege('authenticated', 'public.cobaia_fn()', 'execute') as logado_executa`);
      await c.query("rollback");
      expect(r.rows[0]).toEqual({
        rls: true, anon_le: false, anon_executa: false, logado_executa: false,
      });
    });
  });

  it("função de contexto nunca fica solta na policy", async () => {
    const soltas = await comoDono((c) =>
      c.query(
        `select tablename, policyname from pg_policies
          where schemaname = 'public'
            and regexp_replace(coalesce(qual, '') || ' ' || coalesce(with_check, ''),
                  'SELECT (privado\\.sou_(ativo|admin)|auth\\.uid)\\(\\)', '', 'g')
                ~ '(sou_ativo|sou_admin|auth\\.uid)\\('`,
      ),
    );
    expect(soltas.rows).toEqual([]);
  });
});

describe("vendedor não alcança o que é de outro", () => {
  it("não vê, não edita, não move e não anota a negociação alheia", async () => {
    const id = await novaNegociacao(ana);
    const cot = await gravarCotacao(ana, id);

    expect((await beto.banco.from("negociacoes").select("id").eq("id", id)).data).toEqual([]);
    expect((await beto.banco.from("cotacoes").select("id").eq("id", cot.id)).data).toEqual([]);
    expect(
      (await beto.banco.from("negociacao_eventos").select("id").eq("negociacao_id", id)).data,
    ).toEqual([]);
    const edicao = await beto.banco
      .from("negociacoes").update({ cliente_nome: "Roubada" }).eq("id", id).select();
    expect(edicao.data).toEqual([]);
    const mover = await beto.banco.rpc("mover_negociacao", {
      p_negociacao: id, p_etapa: "perdida", p_motivo: "sabotagem",
    });
    expect(mover.error?.message).toBe("Negociação não encontrada.");
    const nota = await beto.banco.rpc("anotar_negociacao", { p_negociacao: id, p_texto: "oi" });
    expect(nota.error?.message).toBe("Negociação não encontrada.");
    expect(await etapaDe(id)).toBe("cotacao");
  });

  it("administrador vê a de todos", async () => {
    const id = await novaNegociacao(ana);
    expect((await admin.banco.from("negociacoes").select("id").eq("id", id)).data).toHaveLength(1);
  });

  it("não cria negociação em nome de outro", async () => {
    const { error } = await ana.banco
      .from("negociacoes")
      .insert({ ...VEICULO, vendedor_id: beto.id });
    expect(error?.code).toBe("42501");
  });
});

describe("vendedor não escolhe preço, etapa nem papel", () => {
  it("não grava cotação pela API, nem pela função do servidor", async () => {
    const id = await novaNegociacao(ana);
    const direto = await ana.banco.from("cotacoes").insert({
      negociacao_id: id, vendedor_id: ana.id, chave_envio: randomUUID(), data: hoje(),
      valida_ate: somarDias(hoje(), 7), status: "ok", regional_id: "sudeste", tabela_id: "x",
      retrato: { resultado: { planos: [{ mensalidade_final_centavos: 1 }] } },
    });
    expect(direto.error?.code).toBe("42501");
    const funcao = await ana.banco.rpc("gravar_cotacao", {
      p_negociacao: id, p_autor: ana.id, p_chave_envio: randomUUID(), p_data: hoje(),
      p_retrato: {},
    });
    expect(funcao.error?.code).toBe("42501");
  });

  it("não muda etapa nem valor de venda com update direto", async () => {
    const id = await novaNegociacao(ana);
    for (const mudanca of [
      { etapa: "venda" }, { venda_mensalidade_centavos: 1 }, { vendedor_id: beto.id },
    ]) {
      const { error } = await ana.banco.from("negociacoes").update(mudanca).eq("id", id);
      expect(error?.code, JSON.stringify(mudanca)).toBe("42501");
    }
  });

  it("não vira administrador nem troca de base", async () => {
    for (const mudanca of [{ papel: "admin" }, { base_id: "parceiros-a" }, { ativo: true }]) {
      const { error } = await ana.banco.from("perfis").update(mudanca).eq("id", ana.id);
      expect(error?.code, JSON.stringify(mudanca)).toBe("42501");
    }
    const nome = await ana.banco.from("perfis").update({ nome: "Ana Nova" }).eq("id", ana.id);
    expect(nome.error).toBeNull();
  });

  it("não vê o perfil dos colegas", async () => {
    const { data } = await ana.banco.from("perfis").select("id");
    expect(data).toEqual([{ id: ana.id }]);
  });

  it("não mexe na Configuração, nem direto nem pelas funções", async () => {
    const antes = await servico.from("adicionais").select("*").eq("id", "vidros_75").single();
    const insere = await ana.banco.from("regionais").insert({ id: "minha", nome: "Minha" });
    expect(insere.error?.code).toBe("42501");
    await ana.banco.from("adicionais").update({ preco_centavos: 1 }).eq("id", "vidros_75");
    await ana.banco.from("faixa_mensalidades").update({ centavos: 1 }).gt("faixa_id", 0);
    await ana.banco.from("planos").delete().eq("id", "essencial");
    const depois = await servico.from("adicionais").select("*").eq("id", "vidros_75").single();
    expect(depois.data).toEqual(antes.data);
    expect((await servico.from("planos").select("id")).data).toHaveLength(3);
    const umCentavo = await servico.from("faixa_mensalidades").select("*").eq("centavos", 1);
    expect(umCentavo.data).toEqual([]);

    const chamadas = [
      ana.banco.rpc("salvar_regional", { p_id: "sul", p_nome: "X", p_ufs: [] }),
      ana.banco.rpc("salvar_base", { p_id: "x-x", p_nome: "X X", p_publico: "interno", p_regionais: [] }),
      ana.banco.rpc("salvar_faixas", { p_tabela: "sul-2026-09-30", p_categoria: "carro", p_faixas: [] }),
      ana.banco.rpc("importar_catalogo", { p: {} }),
    ];
    for (const { error } of await Promise.all(chamadas)) expect(error?.code).toBe("42501");
  });
});

describe("usuário desativado", () => {
  it("perde o acesso na hora, mesmo com a sessão ainda aberta", async () => {
    const saiu = await criarPessoa("admin");
    const id = await novaNegociacao(saiu);
    expect((await saiu.banco.from("regionais").select("id")).data).toHaveLength(5);
    await servico.from("perfis").update({ ativo: false }).eq("id", saiu.id);
    expect((await saiu.banco.from("regionais").select("id")).data).toEqual([]);
    expect((await saiu.banco.from("negociacoes").select("id")).data).toEqual([]);
    const mover = await saiu.banco.rpc("mover_negociacao", {
      p_negociacao: id, p_etapa: "perdida", p_motivo: "tchau",
    });
    expect(mover.error?.message).toBe("Acesso negado.");
  });
});

describe("cliente que chega pelo site", () => {
  const { cliente_nome, uf, tipo, marca, modelo, ano_modelo, valor_fipe_centavos } = VEICULO;
  const CRETA = { tipo, marca, modelo, ano_modelo, valor_fipe_centavos, digitado: false };
  const fone = () => `119${Math.floor(1e7 + Math.random() * 9e7)}`;
  const codigoDe = async (p: Pessoa) =>
    (await servico.from("perfis").select("codigo_do_link").eq("id", p.id).single()).data!.codigo_do_link;
  type Pedido = { id?: string; codigo?: string; celular?: string; uf?: string; veiculo?: object | null };
  const receber = async ({ id = randomUUID(), codigo = "", celular = fone(), veiculo = null, ...resto }: Pedido = {}) => {
    const { data, error } = await servico
      .rpc("receber_do_site", {
        p_id: id, p_codigo: codigo,
        p_contato: { cliente_nome, cliente_celular: celular, uf: resto.uf ?? uf },
        ...(veiculo && { p_veiculo: veiculo as typeof CRETA }),
      })
      .single();
    if (error) throw new Error(error.message);
    return data;
  };
  const doCelular = async (celular: string) =>
    (await servico.from("negociacoes").select("id, marca, modelo, vendedor_id").eq("cliente_celular", celular).order("criada_em")).data!;

  it("quem está logado não chama a função do site nem se passa por ele", async () => {
    const pedido = { p_id: randomUUID(), p_codigo: "", p_contato: { cliente_nome, cliente_celular: fone(), uf } };
    expect((await ana.banco.rpc("receber_do_site", pedido)).error?.code).toBe("42501");
    expect((await anonimo.rpc("receber_do_site", pedido)).error?.code).toBe("42501");
    const agora = new Date().toISOString();
    const criar = await ana.banco.from("negociacoes").insert({ ...VEICULO, origem: "site", aceite_em: agora });
    expect(criar.error?.code).toBe("42501");
    const id = await novaNegociacao(ana);
    for (const mudanca of [{ origem: "site" }, { aceite_em: agora }]) {
      const { error } = await ana.banco.from("negociacoes").update(mudanca).eq("id", id);
      expect(error?.code, JSON.stringify(mudanca)).toBe("42501");
    }
    const link = await ana.banco.from("perfis").update({ codigo_do_link: "00000000" }).eq("id", ana.id);
    expect(link.error?.code).toBe("42501");
  });

  it("sem o aceite do contato, nem a chave de serviço grava", async () => {
    const { error } = await servico.from("negociacoes").insert({ ...VEICULO, vendedor_id: ana.id, origem: "site" });
    expect(error?.code).toBe("23514");
  });

  it("o contato já está na lista do vendedor antes de existir veículo", async () => {
    const { negociacao, vendedor } = await receber({ codigo: await codigoDe(ana) });
    expect(vendedor).toBe(ana.id);
    const lead = await ana.banco.from("negociacoes").select("origem, etapa, cliente_nome, marca").eq("id", negociacao).single();
    expect(lead.data).toEqual({ origem: "site", etapa: "novo_lead", cliente_nome, marca: null });
    expect((await beto.banco.from("negociacoes").select("id").eq("id", negociacao)).data).toEqual([]);
  });

  it("sem veículo não há cotação, e só o site cria negociação assim", async () => {
    const { negociacao } = await receber({ codigo: await codigoDe(ana) });
    await expect(gravarCotacao(ana, negociacao)).rejects.toThrow("negociacoes_veiculo_inteiro");
    expect(await etapaDe(negociacao)).toBe("novo_lead");
    const vazia = await ana.banco.from("negociacoes").insert({ cliente_nome, cliente_celular: fone(), uf });
    expect(vazia.error?.code).toBe("23514");
    const id = await novaNegociacao(ana);
    const apagar = await ana.banco
      .from("negociacoes").update({ tipo: null, marca: null, modelo: null, valor_fipe_centavos: null }).eq("id", id);
    expect(apagar.error?.code).toBe("23514");
    const metade = await ana.banco.from("negociacoes").update({ marca: "Fiat" }).eq("id", negociacao);
    expect(metade.error?.code).toBe("23514");
  });

  it("o veículo completa o mesmo contato, e o vendedor pode completar por ele", async () => {
    const [id, celular] = [randomUUID(), fone()];
    const antes = await receber({ id, celular });
    const depois = await receber({ id, celular, veiculo: CRETA });
    expect(depois).toEqual(antes);
    expect(await doCelular(celular)).toEqual([{ id, marca, modelo, vendedor_id: antes.vendedor }]);

    const { negociacao } = await receber({ codigo: await codigoDe(ana) });
    const completar = await ana.banco
      .from("negociacoes").update({ tipo, marca, modelo, ano_modelo, valor_fipe_centavos }).eq("id", negociacao);
    expect(completar.error).toBeNull();
    await gravarCotacao(ana, negociacao);
    expect(await etapaDe(negociacao)).toBe("cotacao");
  });

  it("corrigir o telefone no passo 1 não cria outro contato", async () => {
    const [id, errado, certo] = [randomUUID(), fone(), fone()];
    await receber({ id, celular: errado });
    await receber({ id, celular: certo });
    expect(await doCelular(errado)).toEqual([]);
    expect(await doCelular(certo)).toHaveLength(1);
  });

  it("outro veículo do mesmo cliente é outra negociação, com o mesmo vendedor", async () => {
    const celular = fone();
    const primeira = await receber({ celular, veiculo: CRETA });
    const segunda = await receber({ celular, veiculo: { ...CRETA, modelo: "HB20" } });
    expect(segunda.vendedor).toBe(primeira.vendedor);
    expect((await doCelular(celular)).map((n) => n.modelo)).toEqual([modelo, "HB20"]);
  });

  it("o link pessoal vale mais que o vendedor anterior", async () => {
    const celular = fone();
    expect((await receber({ codigo: await codigoDe(beto), celular, veiculo: CRETA })).vendedor).toBe(beto.id);
    expect((await receber({ codigo: await codigoDe(ana), celular, veiculo: CRETA })).vendedor).toBe(ana.id);
  });

  it("cliente que já tem vendedor volta para o mesmo, se ele atende o estado", async () => {
    const celular = fone();
    await receber({ codigo: await codigoDe(beto), celular });
    for (let i = 0; i < 3; i++) expect((await receber({ celular })).vendedor).toBe(beto.id);
    // Voltar sem escolher o veículo continua o mesmo contato, não empilha três.
    expect(await doCelular(celular)).toHaveLength(1);

    // Uma base só do Sudeste: cliente do Paraná não fica com quem não pode cotar para ele.
    const base = `so-sudeste-${randomUUID().slice(0, 8)}`;
    await servico.from("bases").insert({ id: base, nome: base, publico: "interno" });
    await servico.from("base_regionais").insert({ base_id: base, regional_id: "sudeste" });
    const daBase = await criarPessoa("vendedor", { base_id: base });
    const outro = fone();
    await receber({ codigo: await codigoDe(daBase), celular: outro });
    expect((await receber({ celular: outro, uf: "SP" })).vendedor).toBe(daBase.id);
    expect((await receber({ celular: outro, uf: "PR" })).vendedor).not.toBe(daBase.id);
    await servico.from("perfis").update({ base_id: "ligados-internos", ativo: false }).eq("id", daBase.id);
    expect((await servico.from("bases").delete().eq("id", base)).error).toBeNull();
  });

  it("três clientes no mesmo segundo caem em três vendedores", async () => {
    await criarPessoa("vendedor");
    const quem = await Promise.all([receber(), receber(), receber()]);
    expect(new Set(quem.map((q) => q.vendedor)).size).toBe(3);
  });

  it("link de quem saiu cai na fila, e nunca em quem está desativado", async () => {
    const saiu = await criarPessoa("vendedor");
    const codigo = await codigoDe(saiu);
    const celular = fone();
    expect((await receber({ codigo, celular })).vendedor).toBe(saiu.id);
    await servico.from("perfis").update({ ativo: false }).eq("id", saiu.id);
    expect((await receber({ codigo, celular })).vendedor).not.toBe(saiu.id);
  });

  it("enviar duas vezes cria um cliente só, e o id de outro não encosta no dele", async () => {
    const [id, celular] = [randomUUID(), fone()];
    const [x, y] = await Promise.all([
      receber({ id, celular, veiculo: CRETA }), receber({ id, celular, veiculo: CRETA }),
    ]);
    expect(x).toEqual(y);
    expect(await doCelular(celular)).toHaveLength(1);

    const deAna = await novaNegociacao(ana);
    for (const alheio of [id, deAna]) {
      const intruso = await receber({ id: alheio, veiculo: { ...CRETA, modelo: "Invadido" } });
      expect(intruso.negociacao).not.toBe(alheio);
      const { data } = await servico.from("negociacoes").select("modelo").eq("id", alheio).single();
      expect(data?.modelo).toBe(modelo);
    }
  });

  it("o preço da página é o menor das tabelas em vigor", async () => {
    const { data } = await servico.rpc("vitrine_do_site");
    const planos = data as { id: string; desde_centavos: number; servicos: string[] }[];
    const menores = await comoDono((c) =>
      c.query<{ plano_id: string; menor: number }>(
        `select m.plano_id, min(m.centavos)::int as menor from faixa_mensalidades m
           join faixas f on f.id = m.faixa_id join tabelas_preco t on t.id = f.tabela_id
          where $1::date between t.vigente_de and coalesce(t.vigente_ate, 'infinity')
          group by 1 order by 1`,
        [hoje()],
      ),
    );
    expect(planos.map((p) => [p.id, p.desde_centavos]).sort()).toEqual(menores.rows.map((m) => [m.plano_id, m.menor]));
    for (const p of planos) expect(p.servicos.length, p.id).toBeGreaterThan(0);
  });
});

describe("cotação é retrato", () => {
  it("nem a chave de serviço altera ou apaga", async () => {
    const id = await novaNegociacao(ana);
    const cot = await gravarCotacao(ana, id);
    const muda = await servico.from("cotacoes").update({ retrato: {} }).eq("id", cot.id);
    expect(muda.error).not.toBeNull();
    const apaga = await servico.from("cotacoes").delete().eq("id", cot.id);
    expect(apaga.error).not.toBeNull();
    // O dono do banco também esbarra no trigger.
    await expect(
      comoDono((c) => c.query("update public.cotacoes set retrato = '{}' where id = $1", [cot.id])),
    ).rejects.toThrow("Cotação gerada não muda");
    await expect(
      comoDono((c) => c.query("truncate public.cotacoes cascade")),
    ).rejects.toThrow("Cotação gerada não muda");
  });

  it("mudar a tabela não muda a cotação velha, e a nova sai com o preço novo", async () => {
    const id = await novaNegociacao(ana);
    const velha = await gravarCotacao(ana, id, { adicionais: { principal: ["vidros_75"] } });
    const precoDe = async (cotacao: string) => {
      const { data } = await servico.from("cotacoes").select("retrato").eq("id", cotacao).single();
      const r = data!.retrato as { resultado: { planos: { plano: string; adicionais_centavos: number }[] } };
      return r.resultado.planos.find((p) => p.plano === "principal")!.adicionais_centavos;
    };
    expect(await precoDe(velha.id)).toBe(6000);
    const salvar = (preco: number) =>
      admin.banco.rpc("salvar_adicional", {
        p_id: "vidros_75", p_nome: "Vidros em geral: 75%", p_preco_centavos: preco,
        p_conflitos: [], p_aplicar_nos_planos: true,
      });
    expect((await salvar(7777)).error).toBeNull();
    try {
      const nova = await gravarCotacao(ana, id, { adicionais: { principal: ["vidros_75"] } });
      expect(await precoDe(nova.id)).toBe(7777);
      expect(await precoDe(velha.id)).toBe(6000);
    } finally {
      expect((await salvar(6000)).error).toBeNull();
    }
  });

  it("dois cliques no mesmo botão geram uma cotação só", async () => {
    const id = await novaNegociacao(ana);
    const chave = randomUUID();
    const [a, b] = await Promise.all([
      gravarCotacao(ana, id, {}, chave), gravarCotacao(ana, id, {}, chave),
    ]);
    expect(a.id).toBe(b.id);
    const { count } = await servico
      .from("cotacoes").select("id", { count: "exact", head: true }).eq("negociacao_id", id);
    expect(count).toBe(1);
  });
});

describe("funil", () => {
  const mover = (id: string, etapa: string, extra = {}) =>
    ana.banco.rpc("mover_negociacao", { p_negociacao: id, p_etapa: etapa, ...extra });

  it("não pula etapa sem cotação", async () => {
    const id = await novaNegociacao(ana);
    for (const etapa of ["cotacao", "em_negociacao", "venda", "inventada"]) {
      expect((await mover(id, etapa)).error, etapa).not.toBeNull();
    }
    expect(await etapaDe(id)).toBe("novo_lead");
  });

  it("gerar a cotação avança o lead, e a venda copia o valor do retrato", async () => {
    const id = await novaNegociacao(ana);
    const cot = await gravarCotacao(ana, id, { cupom_pct: 10 });
    expect(await etapaDe(id)).toBe("cotacao");
    expect((await mover(id, "em_negociacao")).error).toBeNull();
    expect((await mover(id, "venda")).error?.message).toBe("Escolha a cotação que o cliente fechou.");
    expect(
      (await mover(id, "venda", { p_cotacao: cot.id, p_plano: "motocicleta" })).error?.message,
    ).toBe("Escolha o plano que o cliente fechou.");
    expect((await mover(id, "venda", { p_cotacao: cot.id, p_plano: "principal" })).error).toBeNull();
    const { data } = await ana.banco.from("negociacoes").select("*").eq("id", id).single();
    expect(data).toMatchObject({
      etapa: "venda", venda_cotacao_id: cot.id, venda_plano_id: "principal",
      venda_mensalidade_centavos: 29615, venda_adesao_centavos: 24999,
    });
    await expect(gravarCotacao(ana, id)).rejects.toThrow("já virou venda");
  });

  it("não fecha venda com cotação de outra negociação nem com proposta vencida", async () => {
    const [id, outra] = [await novaNegociacao(ana), await novaNegociacao(ana)];
    const deOutra = await gravarCotacao(ana, outra);
    const vencida = await gravarCotacao(ana, id, { data: "2026-10-01" });
    expect(
      (await mover(id, "venda", { p_cotacao: deOutra.id, p_plano: "principal" })).error?.message,
    ).toBe("Escolha a cotação que o cliente fechou.");
    expect(
      (await mover(id, "venda", { p_cotacao: vencida.id, p_plano: "principal" })).error?.message,
    ).toContain("venceu");
  });

  it("perdida exige motivo, e cotar de novo traz de volta", async () => {
    const id = await novaNegociacao(ana);
    expect((await mover(id, "perdida")).error).not.toBeNull();
    expect((await mover(id, "perdida", { p_motivo: "Achou caro" })).error).toBeNull();
    await gravarCotacao(ana, id);
    expect(await etapaDe(id)).toBe("cotacao");
    expect((await mover(id, "novo_lead")).error).not.toBeNull();
  });

  it("veículo fora da tabela grava o motivo e não avança para venda", async () => {
    const id = await novaNegociacao(ana);
    const cot = await gravarCotacao(ana, id, { valor_fipe_centavos: 16736800, plano: null });
    const { data } = await ana.banco.from("cotacoes").select("status, motivo").eq("id", cot.id).single();
    expect(data).toEqual({ status: "fora_da_tabela", motivo: "acima_do_teto" });
    expect((await mover(id, "em_negociacao")).error?.message).toContain("cotação com plano");
  });
});

describe("configuração pelo administrador", () => {
  it("estado muda de regional e continua em uma só", async () => {
    const salvar = (id: string, nome: string, ufs: string[]) =>
      admin.banco.rpc("salvar_regional", { p_id: id, p_nome: nome, p_ufs: ufs });
    try {
      expect((await salvar("sul", "Sul", ["PR", "RS", "SC", "SP"])).error).toBeNull();
      const { data } = await servico.from("regional_ufs").select("regional_id").eq("uf", "SP");
      expect(data).toEqual([{ regional_id: "sul" }]);
    } finally {
      await salvar("sul", "Sul", ["PR", "RS", "SC"]);
      await salvar("sudeste", "Sudeste", ["ES", "MG", "RJ", "SP"]);
    }
  });

  it("cadastro em uso não é apagado, mesmo sem passar pela tela", async () => {
    const apagar = async (tabela: "bases" | "regionais" | "servicos" | "planos", id: string) =>
      (await admin.banco.from(tabela).delete().eq("id", id)).error?.code;
    const { data: base } = await servico.from("perfis").select("base_id").limit(1).single();
    const { data: servicoUsado } = await servico.from("plano_servicos").select("servico_id").limit(1).single();
    expect(await apagar("bases", base!.base_id)).toBe("23503");
    expect(await apagar("servicos", servicoUsado!.servico_id)).toBe("23503");
    expect(await apagar("regionais", "sudeste")).toBe("23503");
    expect(await apagar("planos", "principal")).toBe("23503");
  });

  it("recusa faixa sobreposta e desfaz tudo", async () => {
    const faixa = (de: number, ate: number) => ({
      fipe_de_centavos: de, fipe_ate_centavos: ate, adesao_centavos: null,
      participacao: { tipo: "fixa", centavos: 100 }, cobra_rastreador: false,
      mensalidades: { essencial: 100 },
    });
    const { error } = await admin.banco.rpc("salvar_faixas", {
      p_tabela: "sul-2026-09-30", p_categoria: "carro",
      p_faixas: [faixa(0, 1000), faixa(1000, 2000)],
    });
    expect(error?.code).toBe("23P01");
    const { count } = await servico
      .from("faixas").select("id", { count: "exact", head: true })
      .eq("tabela_id", "sul-2026-09-30").eq("categoria_id", "carro");
    expect(count).toBe(15);
  });

  it("duplicar a tabela cria outra vigência e encerra a anterior", async () => {
    const nova = `norte-teste-${Date.now()}`;
    try {
      const { error } = await admin.banco.rpc("duplicar_tabela", {
        p_origem: "norte-2026-09-30", p_id: nova, p_regional: "norte", p_nome: "Norte 2027",
        p_vigente_de: "2027-01-01", p_encerrar_origem: true,
      });
      expect(error).toBeNull();
      const { data } = await servico
        .from("tabelas_preco").select("id, vigente_ate, faixas(count)").eq("regional_id", "norte")
        .order("vigente_de");
      expect(data).toMatchObject([
        { id: "norte-2026-09-30", vigente_ate: "2026-12-31", faixas: [{ count: 50 }] },
        { id: nova, vigente_ate: null, faixas: [{ count: 50 }] },
      ]);
    } finally {
      await servico.from("tabelas_preco").delete().eq("id", nova);
      await servico.from("tabelas_preco").update({ vigente_ate: null }).eq("id", "norte-2026-09-30");
    }
  });
});

describe("limite de uso", () => {
  it("corta depois do máximo e não é chamável por quem está logado", async () => {
    const p = { p_chave: `teste:${randomUUID()}`, p_maximo: 2, p_janela_segundos: 60 };
    const respostas = [];
    for (let i = 0; i < 3; i++) respostas.push((await servico.rpc("consumir_limite", p)).data);
    expect(respostas).toEqual([true, true, false]);
    expect((await ana.banco.rpc("consumir_limite", p)).error?.code).toBe("42501");
  });

  it("o endereço de quem visitou some depois de dois dias, e o de hoje continua contando", async () => {
    const hoje = `teste:${randomUUID()}`;
    const antigas = Array.from({ length: 7 }, () => `teste:${randomUUID()}`);
    const contar = (p_chave: string) =>
      servico.rpc("consumir_limite", { p_chave, p_maximo: 1, p_janela_segundos: 86_400 });
    await contar(hoje);
    // Mais velhas que qualquer outra linha do banco: são as primeiras da fila.
    await servico.from("limites_de_uso").insert(antigas.map((chave) => ({ chave, janela_inicio: "2020-01-01T00:00:00Z" })));
    for (let i = 0; i < 2; i++) await contar(`teste:${randomUUID()}`);
    const { data } = await servico.from("limites_de_uso").select("chave").in("chave", antigas);
    expect(data).toEqual([]);
    expect((await contar(hoje)).data).toBe(false);
  });
});

it("senha errada não entra", async () => {
  await expect(entrar(ana.email, "errada-errada")).rejects.toThrow();
});
