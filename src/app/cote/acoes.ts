"use server";

import { z } from "zod";
import { ZERO_KM, hojeEmBrasilia } from "@/lib/formatos";
import { DadosDaNegociacao } from "@/lib/negociacao";
import { cotar, type MotivoForaDaTabela } from "@/motor";
import { bancoDoServico, falhaDoBanco } from "@/servidor/banco";
import { lerCatalogo } from "@/servidor/catalogo";
import { montarRetrato } from "@/servidor/cotacao";
import { FipeIndisponivel, VeiculoNaFipe, precoDaFipe } from "@/servidor/fipe";
import { dentroDoLimite, ipDeQuemChama } from "@/servidor/sessao";
import { CodigoDoLink, buscaDoSite } from "@/servidor/site";

const campos = DadosDaNegociacao.shape;
const Tipo = z.enum(["carro", "moto"], "Escolha o tipo do veículo.");
const Contato = z.object({
  id: z.uuid(),
  codigo: z.string().regex(CodigoDoLink).nullable(),
  cliente_nome: campos.cliente_nome,
  cliente_celular: campos.cliente_celular,
  uf: campos.uf,
  aceite: z.literal(true, "Marque que aceita o contato para ver os preços."),
  // Campo que ninguém vê. Só robô preenche.
  empresa: z.literal(""),
});
const Pedido = Contato.extend({
  // Muda a cada pedido diferente: o segundo clique no mesmo botão não gera outra cotação.
  chave: z.uuid(),
  veiculo: z.discriminatedUnion("modo", [
    VeiculoNaFipe.extend({ modo: z.literal("fipe"), tipo: Tipo }),
    z.object({
      modo: z.literal("digitado"), tipo: Tipo, marca: campos.marca, modelo: campos.modelo,
      ano_modelo: campos.ano_modelo, valor_fipe_centavos: campos.valor_fipe_centavos,
    }),
  ]),
});
export type ContatoDoSite = z.input<typeof Contato>;
export type PedidoDoSite = z.input<typeof Pedido>;
export type RespostaDoSite =
  | { ok: true; token: string }
  | { ok: true; token: null; vendedor: string; aviso: string | null }
  | { ok: false; erro: string; semFipe?: boolean };

/** O mesmo motivo que o vendedor lê, em palavras de quem está comprando. */
const PARA_O_CLIENTE: Record<MotivoForaDaTabela, string> = {
  nao_coberto: "Esse modelo não está na nossa lista agora.",
  ano_nao_coberto: "Esse ano do modelo não entra na nossa tabela.",
  sem_faixa: "Ainda não temos um preço pronto para esse veículo.",
  acima_do_teto: "O valor do veículo passa do limite da nossa tabela.",
};

const falha = (erro: string): { ok: false; erro: string } => ({ ok: false, erro });
const MUITOS = "Recebemos muitos pedidos seguidos. Tente de novo mais tarde.";

function explicar(erro: z.ZodError): string {
  const [{ path: [campo], message }] = erro.issues;
  const interno = ["id", "chave", "codigo", "empresa"].includes(String(campo));
  return interno ? "Recarregue a página e tente de novo." : message;
}

/** 10 por hora de cada visitante e 300 por dia no total, contados à parte em cada passo. */
const temSaldo = async (passo: string) =>
  (await dentroDoLimite(`${passo}:${await ipDeQuemChama()}`, 10, 3600)) &&
  (await dentroDoLimite(`${passo}-no-dia`, 300, 86_400));

const contatoParaOBanco = (c: z.output<typeof Contato>) => ({
  p_id: c.id, p_codigo: c.codigo ?? "",
  p_contato: { cliente_nome: c.cliente_nome, cliente_celular: c.cliente_celular, uf: c.uf },
});

/**
 * Primeiro passo: o contato já cai na lista de um vendedor, antes do veículo e do preço.
 * Quem desiste no meio não se perde.
 */
export async function guardarContato(contato: ContatoDoSite): Promise<{ ok: true } | { ok: false; erro: string }> {
  const lido = Contato.safeParse(contato);
  if (!lido.success) return falha(explicar(lido.error));
  if (!(await temSaldo("site-contato"))) return falha(MUITOS);
  const { error } = await bancoDoServico().rpc("receber_do_site", contatoParaOBanco(lido.data));
  return error ? falha(falhaDoBanco(error).erro) : { ok: true };
}

/**
 * Segundo passo: o cliente cota sozinho. Sem login, então tudo o que vale dinheiro é buscado aqui: o preço
 * do veículo vem da FIPE pelo código, e a mensalidade, do catálogo e do motor. Veículo que o
 * cliente digitou não gera preço: o vendedor confere antes.
 */
export async function cotarPeloSite(pedido: PedidoDoSite): Promise<RespostaDoSite> {
  const lido = Pedido.safeParse(pedido);
  if (!lido.success) return falha(explicar(lido.error));
  const p = lido.data;
  if (!(await temSaldo("site"))) return falha(MUITOS);

  const { tipo } = p.veiculo;
  let veiculo: { marca: string; modelo: string; ano_modelo: number; valor_fipe_centavos: number };
  if (p.veiculo.modo === "fipe") {
    try {
      const { marca, modelo, ano } = p.veiculo;
      const achado = await buscaDoSite({ tipo, marca, modelo, ano }, () => precoDaFipe(tipo, marca, modelo, ano));
      veiculo = {
        marca: achado.marca, modelo: achado.modelo, valor_fipe_centavos: achado.valor_fipe_centavos,
        ano_modelo: Number(ano.split("-")[0]) === ZERO_KM ? ZERO_KM : achado.ano,
      };
    } catch (e) {
      if (!(e instanceof FipeIndisponivel)) throw e;
      return { ok: false, semFipe: true, erro: "A tabela FIPE não respondeu agora. Escreva os dados do veículo." };
    }
  } else {
    const { marca, modelo, ano_modelo, valor_fipe_centavos } = p.veiculo;
    veiculo = { marca, modelo, ano_modelo, valor_fipe_centavos };
  }

  const banco = bancoDoServico();
  const digitado = p.veiculo.modo === "digitado";
  const { data: recebida, error } = await banco
    .rpc("receber_do_site", { ...contatoParaOBanco(p), p_veiculo: { tipo, ...veiculo, digitado } })
    .single();
  if (error) return falha(falhaDoBanco(error).erro);

  const { data: vendedor } = await banco
    .from("perfis").select("nome, whatsapp, base_id").eq("id", recebida.vendedor).single();
  if (!vendedor) return falha("Não deu certo agora. Tente de novo em instantes.");
  const recebido = (aviso: string | null = null): RespostaDoSite =>
    ({ ok: true, token: null, vendedor: vendedor.nome.split(" ")[0], aviso });
  if (digitado) return recebido();

  // Daqui para baixo o contato já está na lista do vendedor. Se algo falhar, ele cota.
  const data = hojeEmBrasilia();
  const catalogo = await lerCatalogo(banco, { marca: veiculo.marca, uf: p.uf });
  const resultado = cotar(catalogo, { data, base: vendedor.base_id, uf: p.uf, tipo, ...veiculo });
  if (resultado.status === "erro") return recebido();
  const retrato = montarRetrato({
    catalogo, resultado, data, base: vendedor.base_id,
    negociacao: {
      cliente_nome: p.cliente_nome, cliente_celular: p.cliente_celular, cliente_email: null,
      placa: null, tipo, uf: p.uf, ...veiculo,
    },
    cotadoPor: { id: null, nome: `${p.cliente_nome.split(" ")[0]}, pelo site` },
    vendedor: { nome: vendedor.nome, whatsapp: vendedor.whatsapp },
  });
  if (!retrato) return recebido();
  const gravada = await banco
    .rpc("gravar_cotacao", {
      p_negociacao: recebida.negociacao,
      // Sem autor: quem cotou foi o cliente. O tipo gerado não sabe que a coluna aceita nulo.
      p_autor: null as unknown as string,
      p_chave_envio: p.chave,
      p_data: data,
      p_retrato: retrato,
    })
    .single();
  if (gravada.error) {
    console.error("Cotação do site não gravada:", gravada.error.message);
    return recebido();
  }
  return resultado.status === "ok"
    ? { ok: true, token: gravada.data.token }
    : recebido(PARA_O_CLIENTE[resultado.motivo]);
}
