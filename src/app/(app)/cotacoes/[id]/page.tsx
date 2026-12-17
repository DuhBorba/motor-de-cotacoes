import { ExternalLink, MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Aviso, Cabecalho, Passos } from "@/componentes/basicos";
import { Copiar } from "@/componentes/interativos";
import { Barras, Conta, Dinheiro, Impresso, Linha, Recibo } from "@/componentes/papel";
import {
  ESTADOS, anoModelo, celular, dataBr, dataHoraBr, foraDaTabela, hojeEmBrasilia, numeroCotacao,
  placa, porcento, reais,
} from "@/lib/formatos";
import { bancoDaSessao } from "@/servidor/banco";
import { linkDaProposta, mensagemDaProposta } from "@/servidor/proposta";
import { lerRetrato } from "@/servidor/retrato";
import { exigirPessoa } from "@/servidor/sessao";

export const metadata: Metadata = { title: "Cotação" };

export default async function Pagina({ params, searchParams }: PageProps<"/cotacoes/[id]">) {
  await exigirPessoa();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const { data: c } = await (await bancoDaSessao())
    .from("cotacoes").select(
      "*, proposta_visitas(primeira_em, ultima_em, total), negociacoes!cotacoes_negociacao_id_fkey(cliente_nome, cliente_celular, venda_cotacao_id, venda_plano_id)",
    )
    .eq("id", id.data).maybeSingle();
  if (!c) notFound();

  const r = lerRetrato(c.retrato);
  const { resultado } = r;
  const nova = (await searchParams).nova === "1";
  const vencida = c.valida_ate < hojeEmBrasilia();
  const visita = c.proposta_visitas;
  const vendida = c.negociacoes.venda_cotacao_id === c.id;

  return (
    <>
      <Cabecalho
        voltar={{ href: `/negociacoes/${c.negociacao_id}`, texto: `Negociação de ${r.cliente.nome}` }}
        titulo={`Cotação nº ${numeroCotacao(c.numero)}`}
        sub={<><Impresso>{`Gerada em ${dataHoraBr(c.criada_em)}`}</Impresso> por {r.cotado_por.nome}.</>}
      >
        {vendida ? (
          <span className="etiqueta etiqueta--certo">Vendida</span>
        ) : resultado.status === "ok" ? (
          <span className={`etiqueta ${vencida ? "etiqueta--perigo" : "etiqueta--certo"}`}>
            {vencida ? `Venceu em ${dataBr(c.valida_ate)}` : `Válida até ${dataBr(c.valida_ate)}`}
          </span>
        ) : (
          <span className="etiqueta etiqueta--perigo">{foraDaTabela(resultado.motivo)}</span>
        )}
      </Cabecalho>
      {nova && resultado.status === "ok" && <Passos atual={3} />}

      {resultado.status === "ok" ? (
        <section className="cartao mb-4 grid gap-4">
          {nova && <Aviso tipo="certo"><b>Cotação gerada.</b> Agora é só mandar a proposta para o cliente.</Aviso>}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {!vencida && (
              <a
                className="botao" target="_blank" rel="noreferrer"
                href={mensagemDaProposta(r, c.numero, c.token, c.negociacoes)}
              >
                <MessageCircle size={18} aria-hidden /> Enviar no WhatsApp
              </a>
            )}
            <Copiar texto={linkDaProposta(c.token)}>Copiar link</Copiar>
            <a className="botao botao--claro" href={`/p/${c.token}`} target="_blank" rel="noreferrer">
              <ExternalLink size={17} aria-hidden /> Ver a proposta
            </a>
          </div>
          <p className="text-fraco">
            {visita
              ? `O cliente abriu a proposta ${visita.total === 1 ? "uma vez" : `${visita.total} vezes`}, a última em ${dataHoraBr(visita.ultima_em)}.`
              : "O cliente ainda não abriu a proposta."}
            {vencida && " A proposta venceu: gere uma nova cotação para continuar."}
          </p>
        </section>
      ) : (
        <div className="mb-4">
          <Aviso tipo="perigo">
            <p className="font-bold">{resultado.mensagem}</p>
            <p>
              {resultado.teto_centavos !== null && `Teto da tabela: ${reais(resultado.teto_centavos)}. `}
              {resultado.cobre_desde !== null && `Cobertura a partir de ${resultado.cobre_desde}. `}
              Esse veículo não tem proposta para enviar.
            </p>
            <Link href={`/negociacoes/${c.negociacao_id}`} className="elo mt-1 inline-block">
              Voltar para a negociação
            </Link>
          </Aviso>
        </div>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Ficha titulo="Cliente e veículo" linhas={[
          ["Cliente", r.cliente.nome],
          ["Celular", celular(r.cliente.celular)],
          ["E-mail", r.cliente.email ?? "Não informado"],
          ["Veículo", `${r.veiculo.marca} ${r.veiculo.modelo}`],
          ["Ano do modelo", anoModelo(r.veiculo.ano_modelo)],
          ["Placa", placa(r.veiculo.placa)],
          ["Valor FIPE", reais(r.veiculo.valor_fipe_centavos)],
          ["Circula em", r.veiculo.uf ? ESTADOS[r.veiculo.uf] : "Não informado"],
        ]} />
        <Ficha titulo="Como o preço saiu" linhas={[
          ["Data da cotação", dataBr(c.data)],
          ["Base", r.base.nome],
          ["Regional", r.regional.nome],
          ["Tabela", `${r.tabela.nome.replace(/\s+—\s+/g, ", ")}, desde ${dataBr(r.tabela.vigente_de)}`],
          ["Categoria", r.categoria?.nome ?? "Nenhuma"],
          ...(resultado.status === "ok"
            ? ([
                ["Faixa da FIPE", `${reais(resultado.faixa[0])} a ${reais(resultado.faixa[1])}`],
                ["Participação", `${reais(resultado.participacao.valor_centavos)}${resultado.participacao.bps ? `, ${porcento(resultado.participacao.bps)} da FIPE` : ", valor fixo"}`],
                ["Adesão", resultado.adesao_final_centavos === resultado.adesao_original_centavos
                  ? reais(resultado.adesao_final_centavos)
                  : `${reais(resultado.adesao_final_centavos)} (na tabela, ${reais(resultado.adesao_original_centavos)})`],
                ["Cupom", resultado.cupom_pct ? `${resultado.cupom_pct}% na mensalidade` : "Sem cupom"],
                ["Rastreador", resultado.cobra_rastreador ? "Obrigatório" : "Não exige"],
              ] as [string, string][])
            : []),
        ]} />
      </div>

      {resultado.status === "ok" && (
        <div className="mt-6 grid items-start gap-5 md:grid-cols-2">
          {resultado.planos.map((p) => (
            <section key={p.plano} aria-label={`Plano ${p.nome}`}>
              <Recibo>
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[19px]">{p.nome}</h2>
                    <p className="miudo">Via do vendedor</p>
                  </div>
                  {vendida
                    ? p.plano === c.negociacoes.venda_plano_id && <span className="etiqueta etiqueta--certo">Vendido</span>
                    : p.selecionado && <span className="etiqueta etiqueta--faixa">Escolhido</span>}
                </div>
                <div className="picote pt-2"><Conta plano={p} cupom={resultado.cupom_pct} /></div>
                <dl className="conta picote mt-3 pt-2">
                  <Linha nome="Adesão"><Dinheiro centavos={p.adesao_final_centavos} /></Linha>
                  {p.adesao_final_centavos !== p.adesao_original_centavos && (
                    <Linha nome="Adesão na tabela"><Dinheiro centavos={p.adesao_original_centavos} /></Linha>
                  )}
                </dl>
                <details className="mb-5 mt-2">
                  <summary className="-my-1.5 py-1.5 font-medium"><Impresso>{`${p.servicos.length} serviços`}</Impresso></summary>
                  <ul className="mt-2 list-disc pl-5 text-texto">
                    {p.servicos.map((s) => (
                      <li key={s.nome} className="py-0.5">{s.nome}{s.detalhe && `: ${s.detalhe}`}</li>
                    ))}
                  </ul>
                </details>
                <Barras numero={numeroCotacao(c.numero)} />
              </Recibo>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

// Nome e modelo de veículo têm número no meio, mas são texto.
const SO_TEXTO = ["Cliente", "E-mail", "Veículo", "Base", "Regional"];

function Ficha({ titulo, linhas }: { titulo: string; linhas: [string, string][] }) {
  return (
    <section className="cartao">
      <h2 className="mb-2">{titulo}</h2>
      <dl className="conta">
        {linhas.map(([nome, valor]) => (
          <Linha key={nome} nome={nome}>
            {SO_TEXTO.includes(nome) ? valor : <Impresso>{valor}</Impresso>}
          </Linha>
        ))}
      </dl>
    </section>
  );
}
