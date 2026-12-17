"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { Correndo } from "@/componentes/interativos";
import { PERIODOS, type ChaveDoPeriodo } from "@/lib/periodo";

export type Busca = {
  periodo?: string; de?: string; ate?: string; medida?: string;
  vendedor?: string; base?: string; tipo?: string; origem?: string;
};
type Escolha = "vendedor" | "base" | "tipo" | "origem";
const ESCOLHAS: Escolha[] = ["vendedor", "base", "tipo", "origem"];

/** Os filtros ficam no endereço: dá para guardar nos favoritos ou mandar para alguém. */
export function Painel({ periodo, busca, hoje, opcoes, children }: {
  periodo: { chave: ChaveDoPeriodo; de: string; ate: string };
  busca: Busca;
  hoje: string;
  opcoes: Record<Escolha, { id: string; nome: string }[]>;
  children: ReactNode;
}) {
  const roteador = useRouter();
  const [mudando, mudar] = useTransition();
  const [datas, setDatas] = useState({ aberto: periodo.chave === "datas", de: periodo.de, ate: periodo.ate });
  // A pílula muda no clique, sem esperar o banco.
  const [escolhido, setEscolhido] = useState(periodo.chave);
  const [lido, setLido] = useState(periodo);
  if (lido.chave !== periodo.chave || lido.de !== periodo.de || lido.ate !== periodo.ate) {
    setLido(periodo);
    setEscolhido(periodo.chave);
    setDatas({ aberto: periodo.chave === "datas", de: periodo.de, ate: periodo.ate });
  }

  const ir = (parte: Busca) => {
    const novo = Object.entries({ ...busca, ...parte }).filter((par): par is [string, string] => !!par[1]);
    mudar(() => roteador.push(`/vendas${novo.length ? `?${new URLSearchParams(novo)}` : ""}`, { scroll: false }));
  };
  const trocarPeriodo = (chave: ChaveDoPeriodo) => {
    setEscolhido(chave);
    setDatas((d) => ({ ...d, aberto: chave === "datas" }));
    if (chave !== "datas") ir({ periodo: chave === "mes" ? undefined : chave, de: undefined, ate: undefined });
  };
  const filtrado = ESCOLHAS.some((e) => busca[e]);
  const torta = datas.de > datas.ate;

  return (
    <>
      <section aria-label="Filtros" className="cartao relative mb-4 grid gap-3 overflow-hidden px-4! py-3.5!">
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">Período</legend>
          {PERIODOS.map((p) => (
            <label key={p.chave} className="pilula pilula--baixa">
              <input type="radio" name="periodo" checked={escolhido === p.chave} onChange={() => trocarPeriodo(p.chave)} />
              <span>{p.nome}</span>
            </label>
          ))}
        </fieldset>
          <fieldset className="flex items-center gap-2">
            <legend className="sr-only">Mostrar os gráficos em</legend>
            <span className="miudo mr-1" aria-hidden>Ver em</span>
            {[["", "Quantidade"], ["valor", "Dinheiro"]].map(([valor, nome]) => (
              <label key={nome} className="pilula pilula--baixa">
                <input type="radio" name="medida" checked={(busca.medida ?? "") === valor} onChange={() => ir({ medida: valor || undefined })} />
                <span>{nome}</span>
              </label>
            ))}
          </fieldset>
        </div>
        {datas.aberto && (
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!torta) ir({ periodo: "datas", de: datas.de, ate: datas.ate });
            }}
          >
            {(["de", "ate"] as const).map((campo) => (
              <label key={campo} className="grid gap-1 text-[13px] font-medium">
                {campo === "de" ? "De" : "Até"}
                <input
                  type="date" required max={hoje} className="entrada entrada--baixa" value={datas[campo]}
                  onChange={(e) => setDatas((d) => ({ ...d, [campo]: e.target.value }))}
                />
              </label>
            ))}
            <button type="submit" className="botao botao--baixo min-h-[38px]!" disabled={torta || !datas.de || !datas.ate}>Ver esse período</button>
            {torta && <p className="erro-campo w-full" role="alert">A data final precisa vir depois da inicial.</p>}
          </form>
        )}
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:flex lg:flex-wrap lg:items-center">
          {ESCOLHAS.map((e) => (
            <select
              key={e} aria-label={ROTULO[e].nome} value={busca[e] ?? ""}
              className={`entrada entrada--baixa lg:w-auto! ${busca[e] ? "border-tinta! font-semibold" : ""}`}
              onChange={(ev) => ir({ [e]: ev.target.value || undefined })}
            >
              <option value="">{ROTULO[e].todos}</option>
              {opcoes[e].map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
            </select>
          ))}
          {filtrado && (
            <button type="button" className="elo justify-self-start px-1 text-sm" onClick={() => ir(Object.fromEntries(ESCOLHAS.map((e) => [e, undefined])))}>
              Limpar filtros
            </button>
          )}
        </div>
        <Correndo ativa={mudando} />
      </section>
      <div aria-busy={mudando} className={`grid gap-4 transition-opacity ${mudando ? "opacity-50" : ""}`}>{children}</div>
    </>
  );
}

const ROTULO: Record<Escolha, { nome: string; todos: string }> = {
  vendedor: { nome: "Vendedor", todos: "Equipe toda" },
  base: { nome: "Base", todos: "Toda base" },
  tipo: { nome: "Tipo de veículo", todos: "Todo veículo" },
  origem: { nome: "De onde veio", todos: "Toda origem" },
};
