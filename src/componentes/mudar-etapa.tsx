"use client";

import { useEffect, useState, useTransition } from "react";
import {
  cotacoesParaVenda, moverNegociacao, type CotacaoParaVenda,
} from "@/app/(app)/negociacoes/acoes";
import { numeroCotacao, type Etapa } from "@/lib/formatos";
import { MOTIVOS_DE_PERDA } from "@/lib/negociacao";
import { Aviso } from "./basicos";
import { BotaoEnviar, Janela, LinkBotao } from "./interativos";
import { Dinheiro } from "./papel";

export type Pedido = { id: string; cliente: string; para: Etapa };

/**
 * Venda e perda pedem um dado a mais, então abrem janela. As outras etapas mudam direto,
 * por quem chama. A regra de verdade está no banco.
 */
export function JanelaDeEtapa({ pedido, aoFechar }: { pedido: Pedido | null; aoFechar: () => void }) {
  return (
    <>
      <Janela
        aberta={pedido?.para === "perdida"} aoFechar={aoFechar}
        titulo={`Perdeu a negociação de ${pedido?.cliente ?? ""}?`}
      >
        {pedido && <Perda pedido={pedido} aoFechar={aoFechar} />}
      </Janela>
      <Janela
        aberta={pedido?.para === "venda"} aoFechar={aoFechar}
        titulo={`Venda para ${pedido?.cliente ?? ""}`}
      >
        {pedido && <Venda pedido={pedido} aoFechar={aoFechar} />}
      </Janela>
    </>
  );
}

function Perda({ pedido, aoFechar }: { pedido: Pedido; aoFechar: () => void }) {
  const [motivo, setMotivo] = useState("");
  const [outro, setOutro] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, enviar] = useTransition();
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        enviar(async () => {
          const r = await moverNegociacao({
            negociacao: pedido.id, etapa: "perdida", motivo: motivo === "outro" ? outro : motivo,
          });
          if (r.ok) aoFechar();
          else setErro(r.erro);
        });
      }}
    >
      <fieldset>
        <legend className="mb-1">O motivo ajuda a saber o que melhorar.</legend>
        {[...MOTIVOS_DE_PERDA, "outro"].map((m) => (
          <label key={m} className="flex min-h-[42px] items-center gap-2.5 border-t border-linha py-1.5">
            <input type="radio" name="motivo" required checked={motivo === m} onChange={() => setMotivo(m)} />
            {m === "outro" ? "Outro motivo" : m}
          </label>
        ))}
      </fieldset>
      {motivo === "outro" && (
        <div className="campo">
          <label htmlFor="outro">Qual?</label>
          <input id="outro" className="entrada" required maxLength={200} value={outro} autoFocus
            onChange={(e) => setOutro(e.target.value)} />
        </div>
      )}
      {erro && <Aviso tipo="perigo">{erro}</Aviso>}
      <div className="flex justify-end gap-3">
        <button type="button" className="botao botao--claro" onClick={aoFechar}>Cancelar</button>
        <BotaoEnviar enviando={enviando}>Marcar como perdida</BotaoEnviar>
      </div>
    </form>
  );
}

function Venda({ pedido, aoFechar }: { pedido: Pedido; aoFechar: () => void }) {
  const [cotacoes, setCotacoes] = useState<CotacaoParaVenda[] | null>(null);
  const [escolha, setEscolha] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, enviar] = useTransition();

  useEffect(() => {
    let atual = true;
    cotacoesParaVenda(pedido.id).then((lista) => {
      if (!atual) return;
      setCotacoes(lista);
      const valida = lista.find((c) => !c.vencida);
      const plano =
        valida?.planos.find((p) => p.escolhido) ??
        (valida?.planos.length === 1 ? valida.planos[0] : undefined);
      if (valida && plano) setEscolha(`${valida.id}|${plano.id}`);
    });
    return () => {
      atual = false;
    };
  }, [pedido.id]);

  if (cotacoes === null) return <p className="text-fraco">Buscando as cotações...</p>;
  const validas = cotacoes.filter((c) => !c.vencida);
  if (validas.length === 0) {
    return (
      <div className="grid gap-4">
        <Aviso>
          {cotacoes.length === 0
            ? "Essa negociação ainda não tem cotação com plano. Gere uma para fechar a venda."
            : "As propostas dessa negociação venceram. Gere uma nova cotação para fechar a venda."}
        </Aviso>
        <LinkBotao href={`/negociacoes/${pedido.id}/cotar`} className="justify-self-end">Cotar agora</LinkBotao>
      </div>
    );
  }
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const [cotacao, plano] = (escolha ?? "").split("|");
        enviar(async () => {
          const r = await moverNegociacao({ negociacao: pedido.id, etapa: "venda", cotacao, plano });
          if (r.ok) aoFechar();
          else setErro(r.erro);
        });
      }}
    >
      <p>Qual plano o cliente fechou?</p>
      {validas.map((c) => (
        <fieldset key={c.id}>
          <legend className="miudo pb-1">Cotação nº <span className="numeros">{numeroCotacao(c.numero)}</span></legend>
          {c.planos.map((p) => (
            <label key={p.id} className="flex min-h-[46px] items-center gap-2.5 border-t border-linha py-2">
              <input type="radio" name="venda" required checked={escolha === `${c.id}|${p.id}`}
                onChange={() => setEscolha(`${c.id}|${p.id}`)} />
              <span className="grow font-medium">{p.nome}</span>
              <span className="text-right">
                <Dinheiro centavos={p.mensalidade} className="font-bold" /> por mês
                <span className="block text-[13px] text-fraco">adesão de <Dinheiro centavos={p.adesao} /></span>
              </span>
            </label>
          ))}
        </fieldset>
      ))}
      {erro && <Aviso tipo="perigo">{erro}</Aviso>}
      <div className="flex justify-end gap-3">
        <button type="button" className="botao botao--claro" onClick={aoFechar}>Cancelar</button>
        <BotaoEnviar enviando={enviando}>Fechar a venda</BotaoEnviar>
      </div>
    </form>
  );
}
