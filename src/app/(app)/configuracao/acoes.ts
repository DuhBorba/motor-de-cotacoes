"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ESTADOS, identificador } from "@/lib/formatos";
import { bancoDaSessao, falha, falhaDoBanco, type Resposta } from "@/servidor/banco";
import { exigirAdmin } from "@/servidor/sessao";

/*
 * Toda action aqui segue a mesma ordem: exige administrador, valida o formato e grava
 * com o direito da sessão. A função do banco exige administrador mais uma vez.
 */

const nome = (max: number) => z.string().trim().min(2, "Informe o nome.").max(max);
const id = z.string().min(1).max(80);
const ids = z.array(id).max(200);
const centavos = z.number("Confira os valores em reais.").int().min(0).max(100_000_000);
const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Confira a data.");
const uf = z.string().refine((v) => v in ESTADOS);

type Tabela = "regionais" | "bases" | "servicos" | "adicionais" | "planos" | "tabelas_preco";

/** Identificador de um cadastro novo, sem nunca cair em cima de um que já existe. */
async function novoId(tabela: Tabela, texto: string, separador: "_" | "-"): Promise<string> {
  const base = identificador(texto, separador) || "novo";
  const banco = await bancoDaSessao();
  const { data: existe } = await banco.from(tabela).select("id").eq("id", base).maybeSingle();
  return existe ? `${base}${separador}${Date.now().toString(36)}` : base;
}

function fim(error: { code?: string; message: string } | null): Resposta {
  if (error) return falhaDoBanco(error);
  revalidatePath("/", "layout");
  return { ok: true };
}

const Regional = z.object({ id: id.nullable(), nome: nome(60), ufs: z.array(uf).max(27) });
export async function salvarRegional(dados: z.input<typeof Regional>): Promise<Resposta> {
  await exigirAdmin();
  const l = Regional.safeParse(dados);
  if (!l.success) return falha(l.error.issues[0].message);
  const { error } = await (await bancoDaSessao()).rpc("salvar_regional", {
    p_id: l.data.id ?? (await novoId("regionais", l.data.nome, "_")),
    p_nome: l.data.nome,
    p_ufs: l.data.ufs,
  });
  return fim(error);
}

const Base = z.object({
  id: id.nullable(), nome: nome(80), publico: z.enum(["interno", "externo"]), regionais: ids,
});
export async function salvarBase(dados: z.input<typeof Base>): Promise<Resposta> {
  await exigirAdmin();
  const l = Base.safeParse(dados);
  if (!l.success) return falha(l.error.issues[0].message);
  const { error } = await (await bancoDaSessao()).rpc("salvar_base", {
    p_id: l.data.id ?? (await novoId("bases", l.data.nome, "-")),
    p_nome: l.data.nome,
    p_publico: l.data.publico,
    p_regionais: l.data.regionais,
  });
  return fim(error);
}

const Servico = z.object({
  id: id.nullable(), nome: nome(200), tipo: z.enum(["assistencia", "beneficio"]),
  descricao: z.string().trim().max(300),
});
export async function salvarServico(dados: z.input<typeof Servico>): Promise<Resposta> {
  await exigirAdmin();
  const l = Servico.safeParse(dados);
  if (!l.success) return falha(l.error.issues[0].message);
  const linha = { nome: l.data.nome, tipo: l.data.tipo, descricao: l.data.descricao || null };
  const banco = await bancoDaSessao();
  const { error } = l.data.id
    ? await banco.from("servicos").update(linha).eq("id", l.data.id)
    : await banco.from("servicos").insert({ id: await novoId("servicos", linha.nome, "_"), ...linha });
  return fim(error);
}

const Adicional = z.object({
  id: id.nullable(), nome: nome(120), preco_centavos: centavos, conflitos: ids,
  aplicar_nos_planos: z.boolean(),
});
export async function salvarAdicional(dados: z.input<typeof Adicional>): Promise<Resposta> {
  await exigirAdmin();
  const l = Adicional.safeParse(dados);
  if (!l.success) return falha(l.error.issues[0].message);
  const { error } = await (await bancoDaSessao()).rpc("salvar_adicional", {
    p_id: l.data.id ?? (await novoId("adicionais", l.data.nome, "_")),
    p_nome: l.data.nome,
    p_preco_centavos: l.data.preco_centavos,
    p_conflitos: l.data.conflitos,
    p_aplicar_nos_planos: l.data.aplicar_nos_planos,
  });
  return fim(error);
}

const Plano = z.object({
  id: id.nullable(), nome: nome(60), descricao: z.string().trim().max(160),
  tipo_veiculo: z.enum(["carro", "moto", "caminhao"]),
  ordem: z.number("Informe a ordem.").int().min(0).max(9999), regionais: ids,
});
export async function salvarPlano(dados: z.input<typeof Plano>): Promise<Resposta<{ id: string }>> {
  await exigirAdmin();
  const l = Plano.safeParse(dados);
  if (!l.success) return falha(l.error.issues[0].message);
  const idDoPlano = l.data.id ?? (await novoId("planos", l.data.nome, "_"));
  const { error } = await (await bancoDaSessao()).rpc("salvar_plano", {
    p_id: idDoPlano,
    p_nome: l.data.nome,
    p_descricao: l.data.descricao,
    p_tipo_veiculo: l.data.tipo_veiculo,
    p_ordem: l.data.ordem,
    p_regionais: l.data.regionais,
  });
  const r = fim(error);
  return r.ok ? { ok: true, id: idDoPlano } : r;
}

const Composicao = z.object({
  plano: id,
  regionais: ids.min(1, "Escolha a regional."),
  servicos: z.array(z.object({ servico: id, detalhe: z.string().trim().max(160) })).max(200),
  adicionais: z.array(z.object({ adicional: id, preco_centavos: centavos })).max(100),
});
export async function salvarComposicao(dados: z.input<typeof Composicao>): Promise<Resposta> {
  await exigirAdmin();
  const l = Composicao.safeParse(dados);
  if (!l.success) return falha(l.error.issues[0].message);
  const { error } = await (await bancoDaSessao()).rpc("salvar_composicao", {
    p_plano: l.data.plano,
    p_regionais: l.data.regionais,
    p_servicos: l.data.servicos,
    p_adicionais: l.data.adicionais,
  });
  return fim(error);
}

const DadosDaTabela = z
  .object({
    id, nome: nome(80), vigente_de: data, vigente_ate: data.nullable(),
    adesao_padrao_centavos: centavos,
  })
  .refine((t) => !t.vigente_ate || t.vigente_ate >= t.vigente_de, "O fim vem antes do início.");
export async function salvarTabela(dados: z.input<typeof DadosDaTabela>): Promise<Resposta> {
  await exigirAdmin();
  const l = DadosDaTabela.safeParse(dados);
  if (!l.success) return falha(l.error.issues[0].message);
  const { error } = await (await bancoDaSessao()).rpc("salvar_tabela", {
    p_id: l.data.id,
    p_nome: l.data.nome,
    p_vigente_de: l.data.vigente_de,
    // O gerador de tipos não sabe que o parâmetro aceita nulo (tabela sem fim).
    p_vigente_ate: l.data.vigente_ate as string,
    p_adesao_padrao_centavos: l.data.adesao_padrao_centavos,
  });
  if (error?.code === "23505") return falha("Já existe uma tabela dessa regional com esse início.");
  return fim(error);
}

const Faixas = z.object({
  tabela: id,
  categoria: id,
  faixas: z
    .array(
      z
        .object({
          fipe_de_centavos: z.number().int().min(0),
          fipe_ate_centavos: z.number().int().max(10_000_000_000),
          adesao_centavos: centavos.nullable(),
          participacao: z.discriminatedUnion("tipo", [
            z.object({ tipo: z.literal("fixa"), centavos: z.number().int().min(0) }),
            z.object({ tipo: z.literal("percentual"), bps: z.number().int().min(0).max(10_000) }),
          ]),
          cobra_rastreador: z.boolean(),
          mensalidades: z.record(id, centavos),
        })
        .refine((f) => f.fipe_ate_centavos >= f.fipe_de_centavos, "Uma faixa termina antes de começar."),
    )
    .max(200),
});
export async function salvarFaixas(dados: z.input<typeof Faixas>): Promise<Resposta> {
  await exigirAdmin();
  const l = Faixas.safeParse(dados);
  if (!l.success) return falha("Confira os valores: alguma faixa está incompleta ou invertida.");
  const { error } = await (await bancoDaSessao()).rpc("salvar_faixas", {
    p_tabela: l.data.tabela,
    p_categoria: l.data.categoria,
    p_faixas: l.data.faixas,
  });
  return fim(error);
}

const Copia = z.object({
  origem: id, regional: id, nome: nome(80), vigente_de: data, encerrar_origem: z.boolean(),
});
export async function copiarTabela(dados: z.input<typeof Copia>): Promise<Resposta<{ id: string }>> {
  await exigirAdmin();
  const l = Copia.safeParse(dados);
  if (!l.success) return falha(l.error.issues[0].message);
  const nova = await novoId("tabelas_preco", `${l.data.regional}-${l.data.vigente_de}`, "-");
  const { error } = await (await bancoDaSessao()).rpc("duplicar_tabela", {
    p_origem: l.data.origem,
    p_id: nova,
    p_regional: l.data.regional,
    p_nome: l.data.nome,
    p_vigente_de: l.data.vigente_de,
    p_encerrar_origem: l.data.encerrar_origem,
  });
  if (error?.code === "23505") return falha("Já existe uma tabela dessa regional com esse início.");
  const r = fim(error);
  return r.ok ? { ok: true, id: nova } : r;
}

const Exclusao = z.object({
  tabela: z.enum(["regionais", "bases", "servicos", "adicionais", "planos", "tabelas_preco"]), id,
});
export async function apagar(dados: z.input<typeof Exclusao>): Promise<Resposta> {
  await exigirAdmin();
  const l = Exclusao.safeParse(dados);
  if (!l.success) return falha("Cadastro não encontrado.");
  const { data: apagados, error } = await (await bancoDaSessao())
    .from(l.data.tabela).delete().eq("id", l.data.id).select("id");
  if (error) return falhaDoBanco(error);
  if (!apagados?.length) return falha("Cadastro não encontrado.");
  return fim(null);
}
