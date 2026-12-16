"use client";

import { useActionState, useState, useTransition } from "react";
import { Aviso } from "@/componentes/basicos";
import { BotaoEnviar, Correndo } from "@/componentes/interativos";
import { JanelaDeEtapa, type Pedido } from "@/componentes/mudar-etapa";
import { ETAPAS, NOME_ETAPA, type Etapa } from "@/lib/formatos";
import { anotar, moverNegociacao } from "../acoes";

export function Etapas({ id, cliente, atual }: { id: string; cliente: string; atual: Etapa }) {
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [movendo, mover] = useTransition();
  const [destino, setDestino] = useState<Etapa | null>(null);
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
      <div role="radiogroup" aria-label="Etapa da negociação" className="flex flex-wrap gap-2">
        {ETAPAS.map((e) => (
          <label key={e} className="pilula">
            <input
              type="radio" name="etapa" checked={(movendo ? destino : atual) === e} disabled={movendo}
              onChange={() => ir(e)}
            />
            <span>{NOME_ETAPA[e]}<Correndo ativa={movendo && destino === e} /></span>
          </label>
        ))}
      </div>
      {erro && <Aviso tipo="perigo">{erro}</Aviso>}
      <JanelaDeEtapa pedido={pedido} aoFechar={() => setPedido(null)} />
    </>
  );
}

export function Anotacao({ id }: { id: string }) {
  const [resposta, acao, enviando] = useActionState(anotar, null);
  return (
    <form action={acao} className="grid gap-2">
      <input type="hidden" name="negociacao" value={id} />
      <label htmlFor="texto" className="sr-only">Anotação</label>
      <textarea
        id="texto" name="texto" required maxLength={500} rows={2} className="entrada"
        placeholder="O que ficou combinado com o cliente?"
      />
      {resposta && !resposta.ok && <Aviso tipo="perigo">{resposta.erro}</Aviso>}
      <BotaoEnviar enviando={enviando} className="botao--claro botao--baixo justify-self-end">Anotar</BotaoEnviar>
    </form>
  );
}
