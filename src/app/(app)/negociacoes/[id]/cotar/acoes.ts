"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { hojeEmBrasilia } from "@/lib/formatos";
import { acharTabela, cotar, type EntradaCotacao, type TipoVeiculo } from "@/motor";
import {
  bancoDaSessao, bancoDoServico, falha, falhaDoBanco, type Resposta,
} from "@/servidor/banco";
import { lerCatalogo } from "@/servidor/catalogo";
import type { Retrato } from "@/servidor/retrato";
import { dentroDoLimite, exigirPessoa } from "@/servidor/sessao";

const Pedido = z.object({
  negociacao: z.uuid(),
  chave: z.uuid(),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  base: z.string().max(60),
  plano: z.string().max(60).nullable(),
  adicionais: z.record(z.string().max(60), z.array(z.string().max(80)).max(50)),
  adesoes: z.record(z.string().max(60), z.number().int().min(0).max(100_000_000)),
  cupom_pct: z.union([z.literal(5), z.literal(10), z.literal(15)]).nullable(),
  // O que a pessoa viu na tela. Serve só para avisar que a tabela mudou no meio.
  visto: z.record(z.string().max(60), z.number()),
});
export type PedidoDeCotacao = z.input<typeof Pedido>;

/**
 * Gera a cotação. Da tela vêm só escolhas (plano, adicionais, cupom, adesão combinada):
 * todo preço é recalculado aqui, com o catálogo lido do banco agora.
 */
export async function gerarCotacao(pedido: PedidoDeCotacao): Promise<Resposta<{ id: string }>> {
  const pessoa = await exigirPessoa();
  const lido = Pedido.safeParse(pedido);
  if (!lido.success) return falha("Confira os valores e tente de novo.");
  const p = lido.data;
  if (p.data > hojeEmBrasilia()) {
    return falha("Data no futuro só serve para simular. Para gerar, use hoje ou uma data passada.");
  }

  if (!(await dentroDoLimite(`cotar:${pessoa.id}`, 30, 60))) {
    return falha("Muitas cotações seguidas. Espere um minuto.");
  }

  // A RLS garante que a negociação é da pessoa (ou que ela é administradora).
  const banco = await bancoDaSessao();
  const { data: n } = await banco
    .from("negociacoes").select("*").eq("id", p.negociacao).maybeSingle();
  if (!n) return falha("Negociação não encontrada.");

  const entrada: EntradaCotacao = {
    data: p.data,
    // Quem vende cota sempre pela própria base. Só administrador escolhe outra.
    base: pessoa.papel === "admin" ? p.base : pessoa.base.id,
    uf: n.uf,
    tipo: n.tipo as TipoVeiculo,
    marca: n.marca,
    modelo: n.modelo,
    ano_modelo: n.ano_modelo,
    valor_fipe_centavos: n.valor_fipe_centavos,
    plano: p.plano,
    adicionais: p.adicionais,
    adesoes: p.adesoes,
    cupom_pct: p.cupom_pct,
  };
  const [catalogo, dono] = await Promise.all([
    lerCatalogo(banco, n),
    n.vendedor_id === pessoa.id
      ? pessoa
      : banco
          .from("perfis").select("nome, whatsapp").eq("id", n.vendedor_id).maybeSingle()
          .then((r) => r.data),
  ]);
  const resultado = cotar(catalogo, entrada);
  if (resultado.status === "erro") return falha(resultado.mensagem);
  if (
    resultado.status === "ok" &&
    resultado.planos.some((x) => p.visto[x.plano] !== x.mensalidade_final_centavos)
  ) {
    return falha("A tabela de preços mudou enquanto você cotava. Recarregue para ver os valores novos.");
  }

  const regional = catalogo.regionais.find((r) => r.id === resultado.regional);
  const tabela = acharTabela(catalogo.tabelas, resultado.regional, p.data);
  const base = catalogo.bases.find((b) => b.id === entrada.base);
  const categoria = catalogo.categorias.find((c) => c.id === resultado.categoria);
  if (!regional || !tabela || !base) return falha("Não deu para montar a cotação.");

  const retrato: Retrato = {
    versao: 1,
    cotado_por: { id: pessoa.id, nome: pessoa.nome },
    vendedor: { nome: dono?.nome ?? pessoa.nome, whatsapp: dono?.whatsapp ?? pessoa.whatsapp },
    base: { id: base.id, nome: base.nome },
    regional: { id: regional.id, nome: regional.nome },
    tabela: {
      id: tabela.id, nome: tabela.nome,
      vigente_de: tabela.vigente_de, vigente_ate: tabela.vigente_ate,
    },
    categoria: categoria ? { id: categoria.id, nome: categoria.nome } : null,
    cliente: { nome: n.cliente_nome, celular: n.cliente_celular, email: n.cliente_email },
    veiculo: {
      placa: n.placa, tipo: entrada.tipo, marca: n.marca, modelo: n.modelo,
      ano_modelo: n.ano_modelo, valor_fipe_centavos: n.valor_fipe_centavos, uf: n.uf,
    },
    resultado,
  };

  const { data, error } = await bancoDoServico()
    .rpc("gravar_cotacao", {
      p_negociacao: n.id,
      p_autor: pessoa.id,
      p_chave_envio: p.chave,
      p_data: p.data,
      p_retrato: retrato,
    })
    .single();
  if (error) return falhaDoBanco(error);
  revalidatePath("/", "layout");
  return { ok: true, id: data.id };
}
