"use client";

import { ArrowRightLeft, ChevronRight, Clock, Lock } from "lucide-react";
import Link from "next/link";
import { useImperativeHandle, useOptimistic, useRef, useState, useTransition, type ReactNode, type Ref } from "react";
import { Aviso } from "@/componentes/basicos";
import { JanelaDeEtapa, type Pedido } from "@/componentes/mudar-etapa";
import { LinkBotao } from "@/componentes/interativos";
import { Dinheiro, Impresso } from "@/componentes/papel";
import { travaDaEtapa } from "@/lib/etapas";
import { ETAPAS, NOME_ETAPA, diasEntre, haQuanto, hojeEmBrasilia, nomeDoVeiculo, numeroCotacao, type Etapa } from "@/lib/formatos";
import { moverNegociacao } from "./acoes";

export type Cartao = {
  id: string; origem: string; cliente_nome: string; marca: string | null; modelo: string | null; etapa_desde: string;
  motivo_perda: string | null; venda_mensalidade_centavos: number | null;
  perfis: { nome: string } | null;
  cotacoes: {
    numero: number; status: string; valida_ate: string; mensalidade_centavos: number | null;
    proposta_visitas: { total: number } | null;
  }[];
  com_plano: { valida_ate: string }[];
};
/** O que a etapa quer dizer e o que se faz nela. */
const O_QUE_FAZER: Record<Etapa, string> = {
  novo_lead: "Chegou agora. Gere a cotação.",
  cotacao: "Já tem preço. Mande a proposta.",
  em_negociacao: "Cliente respondeu. Tire as dúvidas e feche.",
  venda: "Cliente aceitou.",
  perdida: "Não fechou. O motivo fica na ficha.",
};
/** `mais`: endereço que traz mais fichas dessa coluna. Null quando já chegou no máximo. */
type Coluna = { etapa: Etapa; total: number; cartoes: Cartao[]; mais: string | null };

export function Quadro({ colunas, hoje, mostraVendas, buscando }: {
  colunas: Coluna[]; hoje: string; mostraVendas: boolean; buscando: boolean;
}) {
  const janela = useRef<AbrirJanela>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [alvo, setAlvo] = useState<Etapa | null>(null);
  const [, mover] = useTransition();
  // O cartão muda de coluna na hora. Se o servidor recusar, ele volta sozinho.
  const [vistas, anteciparMudanca] = useOptimistic(
    colunas,
    (atuais, { id, para }: { id: string; para: Etapa }) => {
      const cartao = atuais.flatMap((c) => c.cartoes).find((c) => c.id === id);
      if (!cartao) return atuais;
      return atuais.map((c) => {
        const tinha = c.cartoes.some((x) => x.id === id);
        const semEle = c.cartoes.filter((x) => x.id !== id);
        if (c.etapa === para) return { ...c, total: c.total + (tinha ? 0 : 1), cartoes: [cartao, ...semEle] };
        return tinha ? { ...c, total: c.total - 1, cartoes: semEle } : c;
      });
    },
  );

  /** Por que essa ficha não entra na coluna. Null se entra. */
  const trava = (n: Cartao, de: Etapa, para: Etapa) =>
    travaDaEtapa(para, de, {
      temVeiculo: n.marca !== null, temCotacao: n.cotacoes.length > 0,
      validade: n.com_plano[0]?.valida_ate ?? null,
    }, hoje);
  const naMao = colunas.flatMap((c) => c.cartoes.map((n) => ({ n, de: c.etapa })))
    .find(({ n }) => n.id === arrastando);

  const pedirMudanca = (id: string, para: Etapa) => {
    const origem = colunas.find((c) => c.cartoes.some((x) => x.id === id));
    const cartao = origem?.cartoes.find((x) => x.id === id);
    if (!cartao || origem?.etapa === para) return;
    setErro(null);
    if (para === "venda" || para === "perdida") {
      janela.current?.({ id, cliente: cartao.cliente_nome, para });
      return;
    }
    mover(async () => {
      anteciparMudanca({ id, para });
      const r = await moverNegociacao({ negociacao: id, etapa: para });
      if (!r.ok) setErro(`${cartao.cliente_nome}: ${r.erro}`);
    });
  };

  return (
    <>
      {erro && (
        // Quem rolou a página para alcançar o cartão também precisa ver por que ele voltou.
        <div className="sticky top-3 z-20 mb-4 max-lg:top-[68px]"><Aviso tipo="perigo">{erro}</Aviso></div>
      )}
      <div className="-mx-4 flex snap-x snap-mandatory scroll-px-2 overflow-x-auto px-2 pb-4 sm:-mx-6 sm:scroll-px-4 sm:px-4 lg:-mx-2 lg:snap-none lg:px-0">
        {vistas.map((c, i) => {
          const recusa = naMao && trava(naMao.n, naMao.de, c.etapa);
          return (
          <section
            key={c.etapa} aria-label={NOME_ETAPA[c.etapa]}
            onDragOver={(e) => {
              if (!arrastando || recusa) return;
              e.preventDefault();
              setAlvo(c.etapa);
            }}
            onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setAlvo(null)}
            onDrop={(e) => {
              e.preventDefault();
              if (arrastando) pedirMudanca(arrastando, c.etapa);
              setAlvo(null);
              setArrastando(null);
            }}
            className={`relative flex w-[80vw] max-w-[300px] flex-none snap-start flex-col rounded-campo px-2 pb-2 lg:w-auto lg:min-w-[176px] lg:max-w-none lg:flex-1 ${
              alvo === c.etapa ? "bg-fundo outline-2 -outline-offset-2 outline-dashed outline-tinta" : ""
            } ${recusa ? "*:opacity-35" : ""} ${
              // No celular, o resultado da busca aparece sem passar por coluna vazia.
              buscando && c.total === 0 ? "max-lg:hidden" : ""
            }`}
          >
            {recusa && (
              <p className="absolute inset-x-3 top-14 z-2 flex items-center gap-2 rounded-campo border border-contorno bg-papel px-3 py-2.5 text-[14px] font-medium opacity-100!">
                <Lock size={15} aria-hidden className="flex-none" /> {recusa[0].toUpperCase() + recusa.slice(1)}
              </p>
            )}
            <h2 className="flex items-baseline justify-between px-1 pt-1 text-[16px]">
              {NOME_ETAPA[c.etapa]}
              <span className="numeros text-[14px] font-normal text-texto">{c.total.toLocaleString("pt-BR")}</span>
              {i < ETAPAS.indexOf("venda") && (
                <ChevronRight size={18} aria-hidden className="absolute -right-[9px] top-1.5 text-fraco" />
              )}
            </h2>
            <p className="px-1 pb-3 text-[13px] leading-snug text-texto lg:min-h-[64px] xl:min-h-[48px]">{O_QUE_FAZER[c.etapa]}</p>
            {/* O varal: emenda de uma coluna na outra, e as fichas ficam presas nele. */}
            <div className="-mx-2 border-t-2 border-linha-forte" />
            <ul className="-mt-[9px] grid min-h-24 content-start gap-2">
              {c.cartoes.map((n) => (
                <li
                  key={n.id} draggable
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", n.id);
                    setArrastando(n.id);
                  }}
                  onDragEnd={() => {
                    setArrastando(null);
                    setAlvo(null);
                  }}
                  className={`ficha-do-funil relative pt-2 before:absolute before:left-1/2 before:top-0 before:z-1 before:h-4 before:w-3 before:-translate-x-1/2 before:rounded-[3px] before:bg-tinta lg:cursor-grab ${arrastando === n.id ? "opacity-40" : ""}`}
                >
                  <Ficha n={n} etapa={c.etapa} hoje={hoje} mostraVendas={mostraVendas}>
                    <label className="relative z-1 -my-1.5 -mr-2 inline-flex min-h-[36px] items-center gap-1 rounded-campo px-2 text-[13px] font-medium text-texto hover:bg-fundo has-focus-visible:outline-2">
                      <ArrowRightLeft size={13} aria-hidden /> Mover
                      <select
                        aria-label={`Mover ${n.cliente_nome} para`} value=""
                        onChange={(e) => pedirMudanca(n.id, e.target.value as Etapa)}
                        className="absolute inset-0 w-full cursor-pointer text-[16px] opacity-0"
                      >
                        <option value="" disabled>Mover para</option>
                        {ETAPAS.filter((e) => e !== c.etapa).map((e) => {
                          const motivo = trava(n, c.etapa, e);
                          return (
                            <option key={e} value={e} disabled={motivo !== null}>
                              {NOME_ETAPA[e]}{motivo && ` (${motivo})`}
                            </option>
                          );
                        })}
                      </select>
                    </label>
                  </Ficha>
                </li>
              ))}
              {c.cartoes.length === 0 && (
                <li className="px-2 py-8 text-center text-[13px] text-fraco">Nada nessa etapa</li>
              )}
            </ul>
            {c.total > c.cartoes.length && (
              <div className="grid gap-2 px-1 pt-3 text-center text-[13px] text-texto">
                <p><Impresso>{`Aqui estão ${c.cartoes.length} de ${c.total.toLocaleString("pt-BR")}.`}</Impresso></p>
                {c.mais ? (
                  <LinkBotao href={c.mais} scroll={false} className="botao--claro botao--baixo">
                    Ver mais<span className="sr-only"> de {NOME_ETAPA[c.etapa]}</span>
                  </LinkBotao>
                ) : (
                  <p>Para achar as outras, busque pelo nome ou celular.</p>
                )}
              </div>
            )}
          </section>
          );
        })}
      </div>
      <JanelaSolta ref={janela} />
    </>
  );
}

type AbrirJanela = (pedido: Pedido) => void;

/** Guarda o próprio estado: abrir a janela não redesenha as centenas de fichas do quadro. */
function JanelaSolta({ ref }: { ref: Ref<AbrirJanela> }) {
  const [pedido, setPedido] = useState<Pedido | null>(null);
  useImperativeHandle(ref, () => setPedido, []);
  return <JanelaDeEtapa pedido={pedido} aoFechar={() => setPedido(null)} />;
}

function Ficha({ n, etapa, hoje, mostraVendas, children }: {
  n: Cartao; etapa: Etapa; hoje: string; mostraVendas: boolean; children: ReactNode;
}) {
  const cot = n.cotacoes[0];
  const [, zeros, numero] = /^(0*)(.*)$/.exec(cot ? numeroCotacao(cot.numero) : "") ?? [];
  const [carimbo, tipo] = situacao(n, etapa, hoje);
  const aberta = etapa !== "venda" && etapa !== "perdida";
  const parada = aberta && diasEntre(hojeEmBrasilia(new Date(n.etapa_desde)), hoje) >= 3;
  const valor = etapa === "venda" ? n.venda_mensalidade_centavos : cot?.mensalidade_centavos;
  return (
    <div
      className={`grid gap-2 rounded-[14px] border bg-papel px-3 pb-2.5 pt-3.5 shadow-cartao hover:border-tinta ${
        tipo === "faixa" ? "border-tinta" : "border-linha"
      }`}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="miudo">{cot ? "Cotação" : "Cliente"}</span>
        {children}
      </div>
      {cot && (
        <p className="numeros text-[32px] font-bold leading-[0.9]">
          <span className="font-normal text-contorno">{zeros}</span>{numero}
        </p>
      )}
      <span className={`etiqueta etiqueta--${tipo} max-w-full justify-self-start whitespace-normal!`}>
        <span className="line-clamp-2 break-words">{carimbo}</span>
      </span>
      <div className="min-w-0">
        <Link
          href={`/negociacoes/${n.id}`} draggable={false}
          className="digitado font-semibold leading-snug after:absolute after:inset-0 after:content-['']"
        >
          {n.cliente_nome}
        </Link>
        <span className="line-clamp-2 text-[13px] leading-snug text-texto">{nomeDoVeiculo(n)}</span>
        {mostraVendas && n.perfis && (
          <span className="digitado block text-[13px] text-texto">Com {n.perfis.nome}</span>
        )}
        {n.origem === "site" && carimbo !== DO_SITE && (
          <span className="block text-[13px] text-texto">{DO_SITE}</span>
        )}
      </div>
      <p className="picote flex flex-wrap items-baseline justify-between gap-x-2 pt-2">
        {typeof valor === "number" ? (
          <span>
            <Dinheiro centavos={valor} className="text-[16px] font-bold" />
            {etapa === "venda" && <span className="text-[13px] text-texto">/mês</span>}
          </span>
        ) : (
          <span className="text-[13px] text-texto">{etapa === "perdida" ? "Não escolheu plano" : cot?.status === "ok" ? "Plano a escolher" : cot ? "Sem valor" : n.marca ? "Falta cotar" : "Falta o veículo"}</span>
        )}
        <span className={`flex items-center gap-1 text-[13px] ${parada ? "font-semibold text-perigo" : "text-texto"}`}>
          {parada && <Clock size={13} aria-hidden />}<Impresso>{haQuanto(n.etapa_desde, hoje)}</Impresso>
        </span>
      </p>
    </div>
  );
}

const DO_SITE = "Veio do site";

/** O carimbo da ficha. Amarelo é a hora de ligar: cotou no site ou abriu a proposta. */
function situacao(n: Cartao, etapa: Etapa, hoje: string): [texto: string, tipo: string] {
  const cot = n.cotacoes[0];
  if (etapa === "perdida") return [n.motivo_perda ?? "Perdida", "perigo"];
  if (etapa === "venda") return ["Fechada", "certo"];
  const doSite = n.origem === "site" && (etapa === "novo_lead" || etapa === "cotacao");
  if (!cot && doSite) return [DO_SITE, "faixa"];
  if (!cot) return [etapa === "novo_lead" ? "Novo" : "Sem cotação", "neutra"];
  if (cot.status !== "ok") return ["Fora da tabela", "perigo"];
  if (cot.valida_ate < hoje) return ["Vencida", "neutra"];
  if (cot.valida_ate === hoje) return ["Vence hoje", "atencao"];
  if (doSite) return [DO_SITE, "faixa"];
  return cot.proposta_visitas ? ["Cliente abriu", "faixa"] : ["Não abriu", "neutra"];
}
