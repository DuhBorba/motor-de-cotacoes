"use client";

import { useState, type ReactNode } from "react";
import { escrever, tetoDoEixo, type Medida } from "@/lib/periodo";
import { reais } from "@/lib/formatos";

/** Sem centavos, porque o eixo é estreito: "R$ 1.250" ou "R$ 12 mil". */
const noEixo = (valor: number, medida: Medida) => {
  if (medida === "vendas") return String(valor);
  const inteiro = Math.round(valor / 100);
  return inteiro >= 10_000 ? `R$ ${String(inteiro / 1000).replace(".", ",")} mil` : `R$ ${inteiro.toLocaleString("pt-BR")}`;
};
const vendasPorExtenso = (valor: number, medida: Medida) =>
  medida === "vendas" ? `${valor} ${valor === 1 ? "venda" : "vendas"}` : `${reais(valor)} por mês`;

/** As setas andam de um ponto a outro: o gráfico inteiro ocupa uma parada só do Tab. */
function useApontado(total: number) {
  const [aponta, setAponta] = useState<number | null>(null);
  const teclas = (e: React.KeyboardEvent) => {
    const passo = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!passo) return;
    e.preventDefault();
    setAponta((i) => Math.min(total - 1, Math.max(0, (i ?? (passo > 0 ? -1 : total)) + passo)));
  };
  return { aponta, setAponta, teclas };
}

function Moldura({ medida, teto, rotulos, descricao, apontado, aoSair, aoTeclar, children }: {
  medida: Medida; teto: number; descricao: string;
  rotulos: { em: number; texto: string }[];
  /** O que o balão diz, e onde (0 a 100). */
  apontado: { em: number; texto: ReactNode } | null;
  aoSair: () => void; aoTeclar: (e: React.KeyboardEvent) => void;
  children: ReactNode;
}) {
  return (
    <div className="grafico" role="group" tabIndex={0} aria-label={descricao} onKeyDown={aoTeclar} onBlur={aoSair} onPointerLeave={aoSair}>
      <div className="grafico-area">
        {[teto, teto / 2, 0].map((v) => (
          <span key={v} className="grafico-valor numeros" style={{ bottom: `${(v / teto) * 100}%` }} aria-hidden>{noEixo(v, medida)}</span>
        ))}
        {[100, 50, 0].map((y) => <i key={y} className="grafico-linha" style={{ bottom: `${y}%` }} aria-hidden />)}
        {children}
        {apontado && (
          <div
            role="status" className="grafico-balao"
            style={{ left: `clamp(70px, ${apontado.em}%, 100% - 70px)` }}
          >
            {apontado.texto}
          </div>
        )}
        {rotulos.map((r) => (
          <span key={r.em} className="grafico-dia numeros" style={{ left: `${r.em}%` }} aria-hidden>{r.texto}</span>
        ))}
      </div>
    </div>
  );
}

/** No máximo sete datas embaixo, espaçadas por igual. */
function espacados<T>(lista: T[], maximo = 7): { item: T; i: number }[] {
  const salto = Math.ceil(lista.length / maximo);
  return lista.map((item, i) => ({ item, i })).filter(({ i }) => i % salto === 0);
}

export function Colunas({ pontos, medida, descricao }: {
  pontos: { rotulo: string; curto: string; valor: number }[];
  medida: Medida;
  descricao: string;
}) {
  const { aponta, setAponta, teclas } = useApontado(pontos.length);
  const maior = Math.max(...pontos.map((p) => p.valor));
  const melhor = maior > 0 ? pontos.findIndex((p) => p.valor === maior) : -1;
  const teto = tetoDoEixo(maior);
  const centro = (i: number) => ((i + 0.5) / pontos.length) * 100;
  const p = aponta === null ? null : pontos[aponta];
  return (
    <Moldura
      medida={medida} teto={teto} descricao={descricao} aoTeclar={teclas} aoSair={() => setAponta(null)}
      rotulos={espacados(pontos).map(({ item, i }) => ({ em: centro(i), texto: item.curto }))}
      apontado={p && { em: centro(aponta!), texto: <><b className="numeros">{vendasPorExtenso(p.valor, medida)}</b><span>{p.rotulo}</span></> }}
    >
      <div className="absolute inset-0 flex">
        {pontos.map((c, i) => (
          <div
            key={c.rotulo} className="grafico-coluna" data-apontada={aponta === i || undefined}
            onPointerEnter={() => setAponta(i)} onPointerDown={() => setAponta(i)}
          >
            {i === melhor && aponta === null && <b className="numeros" style={{ bottom: `${(c.valor / teto) * 100}%` }}>{noEixo(c.valor, medida)}</b>}
            <i style={{ height: `${(c.valor / teto) * 100}%` }} />
          </div>
        ))}
      </div>
    </Moldura>
  );
}

/** Duas linhas no mesmo eixo: o período de agora, em tinta, e o anterior, em cinza. */
export function Ritmo({ agora, antes, dias, medida, nomes, descricao }: {
  agora: number[];
  /** null quando não houve venda no período anterior: uma linha no zero não compara nada. */
  antes: number[] | null;
  dias: { rotulo: string; curto: string }[];
  medida: Medida;
  nomes: { agora: string; antes: string };
  descricao: string;
}) {
  const total = Math.max(agora.length, antes?.length ?? 0);
  const { aponta, setAponta, teclas } = useApontado(total);
  const teto = tetoDoEixo(Math.max(...agora, ...(antes ?? [])));
  const em = (i: number) => (total === 1 ? 0 : (i / (total - 1)) * 100);
  const alto = (v: number) => (v / teto) * 100;
  const linha = (valores: number[]) => valores.map((v, i) => `${i ? "L" : "M"}${em(i)} ${100 - alto(v)}`).join("");
  const valor = (lista: number[], i: number) => lista[Math.min(i, lista.length - 1)];
  return (
    <>
      {antes && <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
        <li className="flex items-center gap-2"><i className="h-0.5 w-5 flex-none bg-tinta" aria-hidden />{nomes.agora}</li>
        <li className="flex items-center gap-2"><i className="h-0.5 w-5 flex-none bg-contorno" aria-hidden />{nomes.antes}</li>
      </ul>}
      <Moldura
        medida={medida} teto={teto} descricao={descricao} aoTeclar={teclas} aoSair={() => setAponta(null)}
        rotulos={espacados(dias).map(({ item, i }) => ({ em: em(i), texto: item.curto }))}
        apontado={aponta === null ? null : {
          em: em(aponta),
          texto: (
            <>
              <b className="numeros">{vendasPorExtenso(valor(agora, aponta), medida)}</b>
              <span>até {dias[Math.min(aponta, dias.length - 1)].rotulo}</span>
              {antes && <span>Antes: <span className="numeros">{escrever(valor(antes, aponta), medida)}</span></span>}
            </>
          ),
        }}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
          {antes && <path d={linha(antes)} className="grafico-traco stroke-contorno" />}
          <path d={`${linha(agora)}L${em(agora.length - 1)} 100L0 100Z`} className="fill-tinta/10" />
          <path d={linha(agora)} className="grafico-traco stroke-tinta" />
        </svg>
        {aponta !== null && <i className="absolute inset-y-0 w-px bg-linha-forte" style={{ left: `${em(aponta)}%` }} aria-hidden />}
        {([["bg-contorno", antes], ["bg-tinta", agora]] as const).map(([cor, lista]) => {
          if (!lista) return null;
          const i = Math.min(aponta ?? lista.length - 1, lista.length - 1);
          return <i key={cor} className={`grafico-ponto ${cor}`} style={{ left: `${em(i)}%`, bottom: `${alto(lista[i])}%` }} aria-hidden />;
        })}
        <div className="absolute inset-0 flex" aria-hidden>
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className="h-full flex-1" onPointerEnter={() => setAponta(i)} onPointerDown={() => setAponta(i)} />
          ))}
        </div>
      </Moldura>
    </>
  );
}

/** Barra deitada, com nome, pontinhos e valor em cima: a mesma linha de conta do recibo. */
export function Fita({ nome, valor, parte, dica, destaque }: {
  nome: ReactNode; valor: ReactNode;
  /** De 0 a 1, em relação à maior da lista. */
  parte: number;
  dica?: ReactNode; destaque?: boolean;
}) {
  return (
    <li className="py-2">
      <span className="conta py-0!"><span className="fio digitado">{nome}</span><span className="numeros flex-none font-bold">{valor}</span></span>
      <span className={`fita ${destaque ? "fita--faixa" : ""}`} aria-hidden><i style={{ width: `${Math.max(0, Math.min(1, parte)) * 100}%` }} /></span>
      {dica && <span className="block text-[13px] text-fraco">{dica}</span>}
    </li>
  );
}
