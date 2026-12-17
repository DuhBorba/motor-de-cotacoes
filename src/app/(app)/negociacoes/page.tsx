import type { Metadata } from "next";
import { LinkBotao } from "@/componentes/interativos";
import { Cabecalho, Vazio } from "@/componentes/basicos";
import { ETAPAS, hojeEmBrasilia, type Etapa } from "@/lib/formatos";
import { bancoDaSessao } from "@/servidor/banco";
import { exigirPessoa } from "@/servidor/sessao";
import { FiltroDeVendas } from "./filtro";
import { Quadro, type Cartao } from "./quadro";

export const metadata: Metadata = { title: "Funil" };
const POR_COLUNA = 40;

export default async function Funil({ searchParams }: PageProps<"/negociacoes">) {
  const pessoa = await exigirPessoa();
  const banco = await bancoDaSessao();
  const { vendas } = await searchParams;
  const filtro =
    pessoa.papel === "admin" && typeof vendas === "string" && /^[0-9a-f-]{36}$/.test(vendas)
      ? vendas
      : null;

  const coluna = (etapa: Etapa) => {
    const consulta = banco
      .from("negociacoes")
      .select(
        "id, origem, cliente_nome, marca, modelo, etapa_desde, motivo_perda, venda_mensalidade_centavos, " +
          "perfis(nome), cotacoes!cotacoes_negociacao_id_fkey(numero, status, valida_ate, mensalidade_centavos, proposta_visitas(total)), " +
          // A proposta com plano que vence por último: diz até que etapa a ficha pode ir.
          "com_plano:cotacoes!cotacoes_negociacao_id_fkey(valida_ate)",
        { count: "exact" },
      )
      .eq("etapa", etapa)
      .order("atualizada_em", { ascending: false })
      .order("numero", { referencedTable: "cotacoes", ascending: false })
      .limit(1, { referencedTable: "cotacoes" })
      .eq("com_plano.status", "ok")
      .order("valida_ate", { referencedTable: "com_plano", ascending: false })
      .limit(1, { referencedTable: "com_plano" })
      .limit(POR_COLUNA);
    return (filtro ? consulta.eq("vendedor_id", filtro) : consulta).returns<Cartao[]>();
  };
  const [colunas, equipe] = await Promise.all([
    Promise.all(ETAPAS.map(coluna)),
    pessoa.papel === "admin"
      ? banco.from("perfis").select("id, nome").order("nome").then((r) => r.data ?? [])
      : [],
  ]);
  const erro = colunas.find((c) => c.error)?.error;
  if (erro) throw new Error(erro.message);
  const total = colunas.reduce((soma, c) => soma + (c.count ?? 0), 0);

  return (
    <>
      <Cabecalho titulo="Funil" sub="Mude a etapa pelo botão Mover. No computador, também dá para arrastar a ficha.">
        {pessoa.papel === "admin" && <FiltroDeVendas equipe={equipe} atual={filtro ?? ""} />}
        <LinkBotao href="/negociacoes/nova">Nova negociação</LinkBotao>
      </Cabecalho>
      {total === 0 ? (
        <div className="cartao">
          <Vazio titulo="Nenhuma negociação ainda">
            <p className="mb-4">Cadastre o cliente e o veículo para ver os planos e mandar a primeira proposta.</p>
            <LinkBotao href="/negociacoes/nova">Começar agora</LinkBotao>
          </Vazio>
        </div>
      ) : (
        <Quadro
          hoje={hojeEmBrasilia()} mostraVendas={pessoa.papel === "admin"}
          colunas={ETAPAS.map((etapa, i) => ({
            etapa, total: colunas[i].count ?? 0, cartoes: colunas[i].data ?? [],
          }))}
        />
      )}
    </>
  );
}
