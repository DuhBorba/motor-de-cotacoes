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
import { CodigoDoLink } from "@/servidor/site";

const campos = DadosDaNegociacao.shape;
const Tipo = z.enum(["carro", "moto"], "Escolha o tipo do veículo.");
const Pedido = z.object({
  id: z.uuid(),
  codigo: z.string().regex(CodigoDoLink).nullable(),
  cliente_nome: campos.cliente_nome,
  cliente_celular: campos.cliente_celular,
  uf: campos.uf,
  aceite: z.literal(true, "Marque que aceita o contato para ver os preços."),
  // Campo que ninguém vê. Só robô preenche.
  empresa: z.literal(""),
  veiculo: z.discriminatedUnion("modo", [
    VeiculoNaFipe.extend({ modo: z.literal("fipe"), tipo: Tipo }),
    z.object({
      modo: z.literal("digitado"), tipo: Tipo, marca: campos.marca, modelo: campos.modelo,
      ano_modelo: campos.ano_modelo, valor_fipe_centavos: campos.valor_fipe_centavos,
    }),
  ]),
});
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

const falha = (erro: string): RespostaDoSite => ({ ok: false, erro });

/**
 * O cliente cota sozinho. Sem login, então tudo o que vale dinheiro é buscado aqui: o preço
 * do veículo vem da FIPE pelo código, e a mensalidade, do catálogo e do motor. Veículo que o
 * cliente digitou não gera preço: o vendedor confere antes.
 */
export async function cotarPeloSite(pedido: PedidoDoSite): Promise<RespostaDoSite> {
  const lido = Pedido.safeParse(pedido);
  if (!lido.success) {
    const [campo] = lido.error.issues[0].path;
    const interno = campo === "id" || campo === "codigo" || campo === "empresa";
    return falha(interno ? "Recarregue a página e tente de novo." : lido.error.issues[0].message);
  }
  const p = lido.data;
  if (
    !(await dentroDoLimite(`site:${await ipDeQuemChama()}`, 10, 3600)) ||
    !(await dentroDoLimite("site-no-dia", 300, 86_400))
  ) {
    return falha("Recebemos muitos pedidos seguidos. Tente de novo mais tarde.");
  }

  const { tipo } = p.veiculo;
  let veiculo: { marca: string; modelo: string; ano_modelo: number; valor_fipe_centavos: number };
  if (p.veiculo.modo === "fipe") {
    try {
      const { marca, modelo, ano } = p.veiculo;
      const achado = await precoDaFipe(tipo, marca, modelo, ano);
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
  const { data: quem, error } = await banco.rpc("receber_do_site", {
    p_id: p.id,
    p_codigo: p.codigo ?? "",
    p_dados: {
      cliente_nome: p.cliente_nome, cliente_celular: p.cliente_celular, uf: p.uf, tipo, ...veiculo,
      digitado,
    },
  });
  if (error) return falha(falhaDoBanco(error).erro);

  const { data: vendedor } = await banco
    .from("perfis").select("nome, whatsapp, base_id").eq("id", quem).single();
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
      p_negociacao: p.id,
      // Sem autor: quem cotou foi o cliente. O tipo gerado não sabe que a coluna aceita nulo.
      p_autor: null as unknown as string,
      p_chave_envio: p.id,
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
