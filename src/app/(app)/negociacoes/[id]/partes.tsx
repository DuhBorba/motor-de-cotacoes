"use client";

import { Check, ChevronRight, Lock } from "lucide-react";
import { useActionState, useState, useTransition, type ReactNode } from "react";
import { Aviso } from "@/componentes/basicos";
import { BotaoEnviar, Correndo } from "@/componentes/interativos";
import { JanelaDeEtapa, type Pedido } from "@/componentes/mudar-etapa";
import { proximoPasso, travaDaEtapa, type Andamento } from "@/lib/etapas";
import { ETAPAS, NOME_ETAPA, type Etapa } from "@/lib/formatos";
import { anotar, moverNegociacao } from "../acoes";

/** O caminho da negociação, com setas. O que ainda não dá para escolher já aparece apagado. */
export function Etapas({ id, cliente, atual, andamento, hoje, children }: {
  id: string; cliente: string; atual: Etapa; andamento: Andamento; hoje: string;
  /** Os botões do próximo passo. */
  children?: ReactNode;
}) {
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [movendo, mover] = useTransition();
  const [destino, setDestino] = useState<Etapa | null>(null);
  const passo = proximoPasso(atual, andamento, hoje);
  const ir = (para: Etapa) => {
    setErro(null);
    if (para === "venda" || para === "perdida") return setPedido({ id, cliente, para });
    setDestino(para);
    mover(async () => {
      const r = await moverNegociacao({ negociacao: id, etapa: para });
      if (!r.ok) setErro(r.erro);
    });
  };
  return (
    <>
      <div role="radiogroup" aria-label="Etapa da negociação" className="flex flex-wrap items-center gap-y-2">
        {ETAPAS.map((e, i) => {
          const trava = travaDaEtapa(e, atual, andamento, hoje);
          const feita = atual !== "perdida" && i < ETAPAS.indexOf(atual);
          return (
            // Perdida não é um passo do caminho: é a saída dele, depois do traço.
            <div
              key={e}
              className={`flex items-center ${e === "perdida" ? "max-sm:w-full sm:ml-3 sm:border-l sm:border-linha-forte sm:pl-3" : ""}`}
            >
              <label className="pilula" title={trava ? `${NOME_ETAPA[e]}: ${trava}` : undefined}>
                <input
                  type="radio" name="etapa" checked={(movendo ? destino : atual) === e}
                  disabled={movendo || trava !== null} onChange={() => ir(e)}
                />
                <span>
                  {feita ? <Check size={15} aria-hidden /> : trava && <Lock size={14} aria-hidden />}
                  {NOME_ETAPA[e]}
                  <Correndo ativa={movendo && destino === e} />
                </span>
              </label>
              {i < ETAPAS.indexOf("venda") && (
                <ChevronRight size={18} aria-hidden className="mx-1 flex-none text-fraco" />
              )}
            </div>
          );
        })}
      </div>
      {passo && <p><b className="font-semibold">Próximo passo:</b> {passo}</p>}
      {children}
      {erro && <Aviso tipo="perigo">{erro}</Aviso>}
      <JanelaDeEtapa pedido={pedido} aoFechar={() => setPedido(null)} />
    </>
  );
}

export function Anotacao({ id }: { id: string }) {
  const [resposta, acao, enviando] = useActionState(anotar, null);
  const [pronto, setPronto] = useState(false);
  return (
    <form
      action={acao} className="grid gap-2"
      onInput={(e) => setPronto(e.currentTarget.checkValidity())} onReset={() => setPronto(false)}
    >
      <input type="hidden" name="negociacao" value={id} />
      <label htmlFor="texto" className="sr-only">Anotação</label>
      <textarea
        id="texto" name="texto" required maxLength={500} rows={2} className="entrada"
        placeholder="O que ficou combinado com o cliente?"
      />
      {resposta && !resposta.ok && <Aviso tipo="perigo">{resposta.erro}</Aviso>}
      <BotaoEnviar
        enviando={enviando} disabled={!pronto} title={pronto ? undefined : "Escreva a anotação primeiro"}
        className="botao--claro botao--baixo justify-self-end"
      >
        Anotar
      </BotaoEnviar>
    </form>
  );
}
