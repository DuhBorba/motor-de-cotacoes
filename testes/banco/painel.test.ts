/** Os números da tela Vendas: quem pode ver, e se a soma está certa. */
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import type { Periodo } from "@/lib/periodo";
import { lerPainel } from "@/servidor/painel";
import { anonimo, comoDono, criarPessoa, servico, type Pessoa } from "../apoio/banco";

let admin: Pessoa;
let ana: Pessoa;
let beto: Pessoa;
// Um mês antigo, longe das vendas que os outros testes criam hoje.
const JANEIRO: Periodo = {
  chave: "datas", de: "2025-01-01", ate: "2025-01-31", antesDe: "2024-12-01", antesAte: "2024-12-31",
  nome: "", nomeAntes: "",
};
const PARAMETROS = { p_de: JANEIRO.de, p_ate: JANEIRO.ate, p_antes_de: JANEIRO.antesDe, p_antes_ate: JANEIRO.antesAte };

/** Venda ou perda com a data que a gente quer, direto no banco. A tela nunca faz isso. */
async function fechar(quem: Pessoa, quando: string, mudar: {
  mensalidade?: number; motivo?: string; uf?: string; tipo?: string; origem?: string; abriu?: boolean;
}) {
  const { mensalidade, motivo, uf = "SP", tipo = "carro", origem = "vendedor", abriu = false } = mudar;
  const id = randomUUID();
  const cotacao = randomUUID();
  await comoDono(async (c) => {
    await c.query("begin");
    await c.query(
      `insert into public.negociacoes (id, vendedor_id, cliente_nome, cliente_celular, tipo, marca, modelo,
         ano_modelo, valor_fipe_centavos, uf, origem, aceite_em, criada_em, etapa_desde, etapa, motivo_perda)
       values ($1, $2, 'Cliente do Painel', '11900000000', $3, 'Marca', 'Modelo', 2020, 5000000, $4, $5, $6, $6, $6, $7, $8)`,
      [id, quem.id, tipo, uf, origem, quando, motivo ? "perdida" : "cotacao", motivo ?? null],
    );
    await c.query(
      `insert into public.cotacoes (id, negociacao_id, vendedor_id, chave_envio, criada_em, data, valida_ate, status,
         regional_id, tabela_id, retrato)
       values ($1, $2, $3, gen_random_uuid(), $4, '2025-01-01', '2025-01-08', 'ok', 'sudeste', 'x', '{}')`,
      [cotacao, id, quem.id, quando],
    );
    if (abriu) await c.query("insert into public.proposta_visitas (cotacao_id) values ($1)", [cotacao]);
    if (mensalidade) {
      await c.query(
        `update public.negociacoes set etapa = 'venda', venda_cotacao_id = $2, venda_plano_id = 'principal',
           venda_mensalidade_centavos = $3, venda_adesao_centavos = 24999 where id = $1`,
        [id, cotacao, mensalidade],
      );
    }
    await c.query("commit");
  });
  return id;
}

beforeAll(async () => {
  [admin, ana, beto] = await Promise.all([
    criarPessoa("admin"), criarPessoa("vendedor"), criarPessoa("vendedor", { base_id: "parceiros-b" }),
  ]);
  await fechar(ana, "2025-01-10T12:00:00Z", { mensalidade: 20000, abriu: true });
  await fechar(ana, "2025-01-10T15:00:00Z", { mensalidade: 30000, uf: "BA", tipo: "moto", origem: "site" });
  await fechar(ana, "2025-01-12T15:00:00Z", { motivo: "Achou caro" });
  await fechar(beto, "2025-01-20T15:00:00Z", { mensalidade: 10000 });
  await fechar(ana, "2024-12-05T15:00:00Z", { mensalidade: 70000 });
  // 23h30 de 31 de janeiro em Brasília já é fevereiro em UTC: é venda de janeiro.
  await fechar(beto, "2025-02-01T02:30:00Z", { mensalidade: 5000 });
  // 23h30 de 31 de dezembro em Brasília já é janeiro em UTC: é venda de dezembro.
  await fechar(beto, "2025-01-01T02:30:00Z", { mensalidade: 900 });
});

describe("quem vê o painel de vendas", () => {
  it("o vendedor não vê nem chamando a função direto", async () => {
    const { data, error } = await ana.banco.rpc("painel_de_vendas", PARAMETROS);
    expect(data).toBeNull();
    expect(error?.code).toBe("42501");
  });
  it("o vendedor não vê nem pedindo só o dele", async () => {
    const { error } = await ana.banco.rpc("painel_de_vendas", { ...PARAMETROS, p_vendedor: ana.id });
    expect(error?.code).toBe("42501");
  });
  it("sem login, a função nem existe", async () => {
    const { error } = await anonimo.rpc("painel_de_vendas", PARAMETROS);
    expect(error).not.toBeNull();
  });
  it("administrador desativado perde o acesso na hora, mesmo com a sessão aberta", async () => {
    const saiu = await criarPessoa("admin");
    expect((await saiu.banco.rpc("painel_de_vendas", PARAMETROS)).error).toBeNull();
    await servico.from("perfis").update({ ativo: false }).eq("id", saiu.id);
    expect((await saiu.banco.rpc("painel_de_vendas", PARAMETROS)).error?.code).toBe("42501");
  });
});

describe("as contas do painel", () => {
  it("soma o período e o anterior, com o dia de Brasília", async () => {
    const soDaAna = await lerPainel(admin.banco, JANEIRO, { vendedor: ana.id });
    expect(soDaAna.agora).toEqual({ vendas: 2, perdidas: 1, mensalidades: 50000, adesoes: 49998 });
    expect(soDaAna.antes).toMatchObject({ vendas: 1, mensalidades: 70000 });
    expect(soDaAna.dias).toEqual([{ dia: "2025-01-10", vendas: 2, mensalidades: 50000 }]);

    const soDoBeto = await lerPainel(admin.banco, JANEIRO, { vendedor: beto.id });
    expect(soDoBeto.dias.map((d) => [d.dia, d.mensalidades])).toEqual([["2025-01-20", 10000], ["2025-01-31", 5000]]);
    expect(soDoBeto.antes.mensalidades).toBe(900);
  });

  it("cada filtro corta as vendas, e a soma das pessoas bate com o total", async () => {
    const tudo = await lerPainel(admin.banco, JANEIRO);
    expect(tudo.equipe.reduce((s, p) => s + p.mensalidades, 0)).toBe(tudo.agora.mensalidades);
    expect(tudo.planos.reduce((s, p) => s + p.mensalidades, 0)).toBe(tudo.agora.mensalidades);
    expect(tudo.estados.reduce((s, p) => s + p.mensalidades, 0)).toBe(tudo.agora.mensalidades);
    const vendas = async (f: Parameters<typeof lerPainel>[2]) =>
      (await lerPainel(admin.banco, JANEIRO, { vendedor: ana.id, ...f })).agora.vendas;
    expect(await vendas({ tipo: "moto" })).toBe(1);
    expect(await vendas({ origem: "site" })).toBe(1);
    expect(await vendas({ base: "ligados-internos" })).toBe(2);
    expect(await vendas({ base: "parceiros-b" })).toBe(0);
  });

  it("conta o caminho do cliente, os motivos e as últimas vendas", async () => {
    const d = await lerPainel(admin.banco, JANEIRO, { vendedor: ana.id });
    expect(d.caminho).toMatchObject({ chegaram: 3, receberam: 3, abriram: 1, fecharam: 2, chegaram_antes: 1 });
    expect(d.motivos).toEqual([{ motivo: "Achou caro", total: 1 }]);
    expect(d.ultimas.map((v) => v.mensalidade)).toEqual([30000, 20000]);
    expect(d.planos).toEqual([{ nome: "Principal", vendas: 2, mensalidades: 50000 }]);
  });

  it("parada é a aberta sem novidade há mais de três dias, e anotar tira da lista", async () => {
    const dono = await criarPessoa("vendedor");
    const id = randomUUID();
    await comoDono((c) => c.query(
      `insert into public.negociacoes (id, vendedor_id, cliente_nome, cliente_celular, tipo, marca, modelo,
         valor_fipe_centavos, uf, criada_em, atualizada_em)
       values ($1, $2, 'Cliente Parado', '11900000000', 'carro', 'Marca', 'Modelo', 5000000, 'SP',
         now() - interval '5 days', now() - interval '5 days')`, [id, dono.id]));
    const antes = await lerPainel(admin.banco, JANEIRO, { vendedor: dono.id });
    expect(antes).toMatchObject({ abertas: 1, paradas: 1 });
    expect(antes.mais_paradas[0]).toMatchObject({ id, cliente_nome: "Cliente Parado", etapa: "novo_lead" });
    await dono.banco.rpc("anotar_negociacao", { p_negociacao: id, p_texto: "Liguei hoje" });
    expect(await lerPainel(admin.banco, JANEIRO, { vendedor: dono.id })).toMatchObject({ abertas: 1, paradas: 0 });
  });

  it.each([
    ["de trás para frente", { p_de: "2025-02-01", p_ate: "2025-01-01" }],
    ["longo demais", { p_de: "2020-01-01", p_ate: "2025-01-01" }],
  ])("recusa período %s", async (_, mudar) => {
    const { error } = await admin.banco.rpc("painel_de_vendas", { ...PARAMETROS, ...mudar });
    expect(error?.message).toBe("Escolha um período de até um ano.");
  });
});
