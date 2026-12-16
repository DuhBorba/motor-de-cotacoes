import { FileText, Flag, MessageCircle, Pencil, StickyNote, UserPlus, Eye } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LinkBotao } from "@/componentes/interativos";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Cabecalho, Vazio } from "@/componentes/basicos";
import { Dinheiro, Impresso, Linha } from "@/componentes/papel";
import {
  ESTADOS, NOME_ETAPA, NOME_MOTIVO, anoModelo, celular, dataBr, dataHoraBr, hojeEmBrasilia,
  linkWhatsApp, nomeDoVeiculo, numeroCotacao, placa, reais, type Etapa,
} from "@/lib/formatos";
import { bancoDaSessao } from "@/servidor/banco";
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
  const [{ data: n }, { data: cotacoes }, { data: eventos }] = await Promise.all([
    banco.from("negociacoes").select("*, perfis(nome)").eq("id", id.data).maybeSingle(),
    banco
      .from("cotacoes")
      .select("id, numero, criada_em, valida_ate, status, motivo, plano_escolhido, mensalidade_centavos, proposta_visitas(total)")
      .eq("negociacao_id", id.data).order("numero", { ascending: false }).limit(30),
    banco
      .from("negociacao_eventos").select("id, tipo, texto, criado_em, perfis(nome)")
      .eq("negociacao_id", id.data).order("id", { ascending: false }).limit(50),
  ]);
  if (!n) notFound();
  const hoje = hojeEmBrasilia();
  const etapa = n.etapa as Etapa;
  const semPlano = cotacoes?.[0]?.status === "fora_da_tabela" && etapa === "cotacao";

  return (
    <>
      <Cabecalho
        voltar={{ href: "/negociacoes", texto: "Funil" }}
        titulo={n.cliente_nome}
        sub={pessoa.papel === "admin" ? `Negociação de ${n.perfis?.nome ?? "outra pessoa"}.` : undefined}
      >
        <a
          className="botao botao--claro" target="_blank" rel="noreferrer"
          href={
            n.origem === "site"
              ? chamarClienteDoSite(n, pessoa.nome)
              : linkWhatsApp(n.cliente_celular, `Olá, ${n.cliente_nome.split(" ")[0]}! `)
          }
        >
          <MessageCircle size={17} aria-hidden /> Conversar
        </a>
        {etapa !== "venda" && (
          <LinkBotao href={`/negociacoes/${n.id}/cotar`}>
            {cotacoes?.length ? "Nova cotação" : n.marca ? "Cotar" : "Completar o veículo"}
          </LinkBotao>
        )}
      </Cabecalho>

      <section className="cartao mb-4 grid gap-3">
        <Etapas id={n.id} cliente={n.cliente_nome} atual={etapa} />
        {etapa === "perdida" && <p className="text-fraco">Motivo: {n.motivo_perda}.</p>}
        {etapa === "venda" && n.venda_mensalidade_centavos !== null && n.venda_adesao_centavos !== null && (
          <p>
            Fechou por <Dinheiro centavos={n.venda_mensalidade_centavos} className="font-bold" /> por mês, com
            adesão de <Dinheiro centavos={n.venda_adesao_centavos} />.
          </p>
        )}
        {semPlano && (
          <p className="text-fraco">
            O veículo ficou fora da tabela. Corrija os dados e cote de novo, ou marque como {NOME_ETAPA.perdida.toLowerCase()}.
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
                    <Link href={`/cotacoes/${c.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-campo px-2 py-3 hover:bg-chao">
                      <span className="grow">
                        <span className="numeros text-[17px] font-bold">{numeroCotacao(c.numero)}</span>
                        <span className="block text-[13px] text-fraco"><Impresso>{dataHoraBr(c.criada_em)}</Impresso></span>
                      </span>
                      {c.status === "ok" && (
                        <span>
                          {c.mensalidade_centavos !== null
                            ? <><Dinheiro centavos={c.mensalidade_centavos} className="font-bold" /> por mês</>
                            : "Plano a escolher"}
                        </span>
                      )}
                      {c.status !== "ok" ? (
                        <span className="etiqueta etiqueta--perigo">{NOME_MOTIVO[c.motivo ?? ""]}</span>
                      ) : c.valida_ate < hoje ? (
                        <span className="etiqueta">Venceu em {dataBr(c.valida_ate)}</span>
                      ) : c.proposta_visitas ? (
                        <span className="etiqueta etiqueta--faixa">Cliente abriu</span>
                      ) : (
                        <span className="etiqueta">Até {dataBr(c.valida_ate)}</span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Vazio titulo="Ainda sem cotação">
                <p className="mb-4">
                  {n.marca
                    ? "Veja os planos que servem para esse veículo."
                    : "O cliente deixou o contato no site e parou antes de escolher o veículo."}
                </p>
                <LinkBotao href={`/negociacoes/${n.id}/cotar`}>{n.marca ? "Cotar" : "Completar o veículo"}</LinkBotao>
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
                  <div>
                    <p className="whitespace-pre-wrap break-words">{e.texto}</p>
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
