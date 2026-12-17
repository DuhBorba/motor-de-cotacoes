import { ChevronRight, Eye, FileText, Flag, MessageCircle, Pencil, Send, StickyNote, UserPlus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Copiar, LinkBotao } from "@/componentes/interativos";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Cabecalho, Vazio } from "@/componentes/basicos";
import { Dinheiro, Impresso, Linha } from "@/componentes/papel";
import {
  ESTADOS, anoModelo, celular, dataBr, dataHoraBr, foraDaTabela, hojeEmBrasilia,
  linkWhatsApp, nomeDoVeiculo, numeroCotacao, placa, reais, type Etapa,
} from "@/lib/formatos";
import { bancoDaSessao } from "@/servidor/banco";
import { linkDaProposta, mensagemDaProposta } from "@/servidor/proposta";
import { lerRetrato } from "@/servidor/retrato";
import { chamarClienteDoSite } from "@/servidor/site";
import { exigirPessoa } from "@/servidor/sessao";
import { Anotacao, Etapas } from "./partes";

export const metadata: Metadata = { title: "Negociação" };

const ICONE = { criada: UserPlus, etapa: Flag, cotacao: FileText, nota: StickyNote, proposta_vista: Eye };

export default async function Pagina({ params }: PageProps<"/negociacoes/[id]">) {
  const pessoa = await exigirPessoa();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const banco = await bancoDaSessao();
  const hoje = hojeEmBrasilia();
  const [{ data: n }, { data: cotacoes }, { data: eventos }, { data: proposta }] = await Promise.all([
    banco.from("negociacoes").select("*, perfis(nome)").eq("id", id.data).maybeSingle(),
    banco
      .from("cotacoes")
      .select("id, numero, criada_em, valida_ate, status, motivo, plano_escolhido, mensalidade_centavos, proposta_visitas(total)")
      .eq("negociacao_id", id.data).order("numero", { ascending: false }).limit(30),
    banco
      .from("negociacao_eventos").select("id, tipo, texto, criado_em, perfis(nome)")
      .eq("negociacao_id", id.data).order("id", { ascending: false }).limit(50),
    // A última proposta que ainda vale: é ela que se manda.
    banco
      .from("cotacoes").select("numero, token, retrato, proposta_visitas(total)")
      .eq("negociacao_id", id.data).eq("status", "ok").gte("valida_ate", hoje)
      .order("numero", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (!n) notFound();
  const etapa = n.etapa as Etapa;
  const andamento = {
    temVeiculo: n.marca !== null,
    temCotacao: Boolean(cotacoes?.length),
    validade: cotacoes?.filter((c) => c.status === "ok").map((c) => c.valida_ate).sort().at(-1) ?? null,
    abriu: Boolean(proposta?.proposta_visitas),
  };
  const valor = (c: { id: string; mensalidade_centavos: number | null }) =>
    c.id === n.venda_cotacao_id ? n.venda_mensalidade_centavos : c.mensalidade_centavos;
  const aberta = etapa !== "venda" && etapa !== "perdida";
  // Um botão cheio por vez: o do próximo passo.
  const horaDeChamar = aberta && etapa !== "em_negociacao" && andamento.abriu;
  const chamar = (
    <a
      className={`botao ${horaDeChamar ? "" : "botao--claro"}`} target="_blank" rel="noreferrer"
      href={
        n.origem === "site"
          ? chamarClienteDoSite(n, pessoa.nome)
          : linkWhatsApp(n.cliente_celular, `Olá, ${n.cliente_nome.split(" ")[0]}! `)
      }
    >
      <MessageCircle size={17} aria-hidden /> Chamar no WhatsApp
    </a>
  );

  return (
    <>
      <Cabecalho
        voltar={{ href: "/negociacoes", texto: "Funil" }}
        titulo={n.cliente_nome}
        sub={pessoa.papel === "admin" ? `Negociação de ${n.perfis?.nome ?? "outra pessoa"}.` : undefined}
      >
        {!horaDeChamar && chamar}
        {etapa !== "venda" && (proposta || etapa === "perdida") && (
          <LinkBotao href={`/negociacoes/${n.id}/cotar`} className="botao--claro">Nova cotação</LinkBotao>
        )}
      </Cabecalho>

      <section className="cartao mb-4 grid gap-3">
        <Etapas id={n.id} cliente={n.cliente_nome} atual={etapa} andamento={andamento} hoje={hoje}>
          {aberta && (
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {horaDeChamar && chamar}
              {proposta ? (
                <>
                  <a
                    className={`botao ${etapa === "em_negociacao" || andamento.abriu ? "botao--claro" : ""}`}
                    target="_blank" rel="noreferrer"
                    href={mensagemDaProposta(lerRetrato(proposta.retrato), proposta.numero, proposta.token, n)}
                  >
                    <Send size={16} aria-hidden /> {andamento.abriu ? "Enviar a proposta de novo" : "Enviar a proposta"}
                  </a>
                  <Copiar texto={linkDaProposta(proposta.token)}>Copiar link</Copiar>
                </>
              ) : (
                <>
                  <LinkBotao href={`/negociacoes/${n.id}/cotar`}>
                    {cotacoes?.length ? "Cotar de novo" : n.marca ? "Ver planos e cotar" : "Completar o veículo"}
                  </LinkBotao>
                  {andamento.temCotacao && andamento.validade === null && (
                    <LinkBotao href={`/negociacoes/${n.id}/editar`} className="botao--claro">Corrigir o veículo</LinkBotao>
                  )}
                </>
              )}
            </div>
          )}
        </Etapas>
        {etapa === "perdida" && <p className="digitado text-fraco">Motivo: {n.motivo_perda}.</p>}
        {etapa === "venda" && n.venda_mensalidade_centavos !== null && n.venda_adesao_centavos !== null && (
          <p>
            Fechou por <Dinheiro centavos={n.venda_mensalidade_centavos} className="font-bold" /> por mês, com
            adesão de <Dinheiro centavos={n.venda_adesao_centavos} />.
          </p>
        )}
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid gap-4">
          <section className="cartao">
            <h2 className="mb-1">Cotações</h2>
            {cotacoes?.length ? (
              <ul className="-mx-2">
                {cotacoes.map((c) => (
                  <li key={c.id} className="border-t border-linha first:border-0">
                    <Link href={`/cotacoes/${c.id}`} className="relative flex flex-wrap items-center gap-x-4 gap-y-1 rounded-campo py-3 pl-2 pr-9 hover:bg-chao">
                      <span className="grow">
                        <span className="numeros text-[17px] font-bold">{numeroCotacao(c.numero)}</span>
                        <span className="block text-[13px] text-fraco"><Impresso>{dataHoraBr(c.criada_em)}</Impresso></span>
                      </span>
                      {c.status === "ok" && (
                        <span>
                          {valor(c) !== null
                            ? <><Dinheiro centavos={valor(c)!} className="font-bold" /> por mês</>
                            : "Plano a escolher"}
                        </span>
                      )}
                      {c.id === n.venda_cotacao_id ? (
                        <span className="etiqueta etiqueta--certo">Vendida</span>
                      ) : c.status !== "ok" ? (
                        <span className="etiqueta etiqueta--perigo">{foraDaTabela(c.motivo)}</span>
                      ) : c.valida_ate < hoje ? (
                        <span className="etiqueta">Venceu em {dataBr(c.valida_ate)}</span>
                      ) : c.proposta_visitas ? (
                        <span className="etiqueta etiqueta--faixa">Cliente abriu</span>
                      ) : (
                        <span className="etiqueta">Até {dataBr(c.valida_ate)}</span>
                      )}
                      <ChevronRight size={18} aria-hidden className="absolute inset-y-0 right-2 my-auto text-fraco" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Vazio titulo="Ainda sem cotação">
                {n.marca
                  ? "Quando você gerar a cotação, ela aparece aqui."
                  : "O cliente deixou o contato no site e parou antes de escolher o veículo."}
              </Vazio>
            )}
          </section>

          <section className="cartao">
            <div className="mb-1 flex items-center justify-between gap-3">
              <h2>Cliente e veículo</h2>
              <LinkBotao href={`/negociacoes/${n.id}/editar`} className="botao--claro botao--baixo">
                <Pencil size={14} aria-hidden /> Editar
              </LinkBotao>
            </div>
            <dl className="conta">
              {[
                ["Celular", celular(n.cliente_celular)],
                ["E-mail", n.cliente_email ?? "Não informado"],
                ["Veículo", nomeDoVeiculo(n)],
                ["Ano do modelo", anoModelo(n.ano_modelo)],
                ["Placa", placa(n.placa)],
                ["Valor FIPE", n.valor_fipe_centavos === null ? "Não informado" : reais(n.valor_fipe_centavos)],
                ["Circula em", n.uf ? ESTADOS[n.uf] : "Não informado"],
                ...(n.aceite_em ? [["Aceitou o contato em", dataHoraBr(n.aceite_em)]] : []),
              ].map(([nome, valor]) => (
                <Linha key={nome} nome={nome}>
                  {nome === "Veículo" || nome === "E-mail" ? valor : <Impresso>{valor}</Impresso>}
                </Linha>
              ))}
            </dl>
          </section>
        </div>

        <section className="cartao">
          <h2 className="mb-3">Histórico</h2>
          <Anotacao id={n.id} />
          <ol className="mt-4">
            {eventos?.map((e) => {
              const Icone = ICONE[e.tipo as keyof typeof ICONE] ?? Flag;
              return (
                <li key={e.id} className="flex gap-3 border-t border-linha py-2.5">
                  <Icone size={17} aria-hidden className="mt-0.5 flex-none text-fraco" />
                  <div className="digitado">
                    <p className="whitespace-pre-wrap">{e.texto}</p>
                    <p className="text-[13px] text-fraco">
                      <Impresso>{dataHoraBr(e.criado_em)}</Impresso>{e.perfis && `, ${e.perfis.nome}`}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </>
  );
}
