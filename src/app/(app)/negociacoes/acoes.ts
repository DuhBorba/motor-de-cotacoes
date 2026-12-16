"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ETAPAS } from "@/lib/formatos";
import { DadosDaNegociacao } from "@/lib/negociacao";
import { bancoDaSessao, falha, falhaDoBanco, type Resposta } from "@/servidor/banco";
import { exigirPessoa } from "@/servidor/sessao";

const Id = z.uuid();

/** O id nasce na tela: reenviar o mesmo formulário não cria outra negociação. */
export async function criarNegociacao(id: string, dados: unknown): Promise<Resposta<{ id: string }>> {
  await exigirPessoa();
  const idLido = Id.safeParse(id);
  const lido = DadosDaNegociacao.safeParse(dados);
  if (!idLido.success) return falha("Recarregue a página e tente de novo.");
  if (!lido.success) return falha(lido.error.issues[0].message);

  const banco = await bancoDaSessao();
  const { error } = await banco.from("negociacoes").insert({ id: idLido.data, ...lido.data });
  if (error?.code === "23505") {
    const { data } = await banco.from("negociacoes").select("id").eq("id", idLido.data).maybeSingle();
    return data ? { ok: true, id: data.id } : falha("Recarregue a página e tente de novo.");
  }
  if (error) return falhaDoBanco(error);
  revalidatePath("/", "layout");
  return { ok: true, id: idLido.data };
}

export async function editarNegociacao(id: string, dados: unknown): Promise<Resposta<{ id: string }>> {
  await exigirPessoa();
  const idLido = Id.safeParse(id);
  const lido = DadosDaNegociacao.safeParse(dados);
  if (!idLido.success) return falha("Negociação não encontrada.");
  if (!lido.success) return falha(lido.error.issues[0].message);

  const banco = await bancoDaSessao();
  const { data, error } = await banco
    .from("negociacoes").update(lido.data).eq("id", idLido.data).select("id").maybeSingle();
  if (error) return falhaDoBanco(error);
  // A RLS não dá erro quando barra: ela muda zero linhas.
  if (!data) return falha("Negociação não encontrada.");
  revalidatePath("/", "layout");
  return { ok: true, id: data.id };
}

const Mudanca = z.object({
  negociacao: Id,
  etapa: z.enum(ETAPAS),
  motivo: z.string().max(200).optional(),
  cotacao: Id.optional(),
  plano: z.string().max(60).optional(),
});

/** As regras de cada etapa moram na função do banco, que trava a linha e confere o dono. */
export async function moverNegociacao(mudanca: z.input<typeof Mudanca>): Promise<Resposta> {
  await exigirPessoa();
  const lida = Mudanca.safeParse(mudanca);
  if (!lida.success) return falha("Não entendi essa mudança de etapa.");
  const { negociacao, etapa, motivo, cotacao, plano } = lida.data;
  const { error } = await (await bancoDaSessao()).rpc("mover_negociacao", {
    p_negociacao: negociacao,
    p_etapa: etapa,
    p_motivo: motivo,
    p_cotacao: cotacao,
    p_plano: plano,
  });
  if (error) return falhaDoBanco(error);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function anotar(_: Resposta | null, form: FormData): Promise<Resposta> {
  await exigirPessoa();
  const lido = z
    .object({ negociacao: Id, texto: z.string().trim().min(1).max(500) })
    .safeParse({ negociacao: form.get("negociacao"), texto: form.get("texto") });
  if (!lido.success) return falha("Escreva a anotação, com até 500 letras.");
  const { error } = await (await bancoDaSessao()).rpc("anotar_negociacao", {
    p_negociacao: lido.data.negociacao,
    p_texto: lido.data.texto,
  });
  if (error) return falhaDoBanco(error);
  revalidatePath(`/negociacoes/${lido.data.negociacao}`);
  return { ok: true };
}

export type CotacaoParaVenda = {
  id: string;
  numero: number;
  vencida: boolean;
  planos: { id: string; nome: string; mensalidade: number; adesao: number; escolhido: boolean }[];
};

/** Cotações com plano de uma negociação, para a pessoa dizer o que o cliente fechou. */
export async function cotacoesParaVenda(id: string): Promise<CotacaoParaVenda[]> {
  await exigirPessoa();
  if (!Id.safeParse(id).success) return [];
  const { lerRetrato } = await import("@/servidor/retrato");
  const { hojeEmBrasilia } = await import("@/lib/formatos");
  const { data } = await (await bancoDaSessao())
    .from("cotacoes").select("id, numero, valida_ate, retrato")
    .eq("negociacao_id", id).eq("status", "ok")
    .order("numero", { ascending: false }).limit(5);
  return (data ?? []).flatMap((c) => {
    const { resultado } = lerRetrato(c.retrato);
    if (resultado.status !== "ok") return [];
    return {
      id: c.id,
      numero: c.numero,
      vencida: c.valida_ate < hojeEmBrasilia(),
      planos: resultado.planos.map((p) => ({
        id: p.plano,
        nome: p.nome,
        mensalidade: p.mensalidade_final_centavos,
        adesao: p.adesao_final_centavos,
        escolhido: p.selecionado,
      })),
    };
  });
}
