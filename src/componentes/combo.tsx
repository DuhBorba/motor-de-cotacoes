"use client";

import { ChevronDown } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import { normalizar } from "@/motor";

export type Opcao = { codigo: string; nome: string };

/** Lista com busca: marcas e modelos da FIPE passam de 300 itens. */
export function Combo({
  id, opcoes, escolhida, aoEscolher, carregando, desabilitado, placeholder,
}: {
  id: string;
  opcoes: Opcao[];
  escolhida: Opcao | null;
  aoEscolher: (opcao: Opcao) => void;
  carregando?: boolean;
  desabilitado?: boolean;
  placeholder?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const [foco, setFoco] = useState(0);
  const lista = useRef<HTMLUListElement>(null);
  const idLista = useId();

  const achadas = useMemo(() => {
    const termos = busca.split(/\s+/).map(normalizar).filter(Boolean);
    return opcoes
      .filter((o) => {
        const nome = normalizar(o.nome);
        return termos.every((t) => nome.includes(t));
      })
      .slice(0, 80);
  }, [busca, opcoes]);

  const escolher = (opcao: Opcao | undefined) => {
    if (!opcao) return;
    aoEscolher(opcao);
    setAberto(false);
    setBusca("");
  };
  const mover = (passo: number) => {
    const proximo = Math.max(0, Math.min(achadas.length - 1, foco + passo));
    setFoco(proximo);
    lista.current?.children[proximo]?.scrollIntoView({ block: "nearest" });
  };

  return (
    <div
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setAberto(false);
          setBusca("");
        }
      }}
    >
      <input
        id={id}
        role="combobox"
        aria-expanded={aberto}
        aria-controls={idLista}
        aria-autocomplete="list"
        aria-activedescendant={aberto && achadas[foco] ? `${idLista}-${foco}` : undefined}
        autoComplete="off"
        className="entrada pr-10!"
        disabled={desabilitado || carregando}
        placeholder={carregando ? "Buscando na FIPE..." : placeholder}
        value={aberto ? busca : (escolhida?.nome ?? "")}
        onFocus={() => {
          setAberto(true);
          setFoco(0);
        }}
        onClick={() => setAberto(true)}
        onChange={(e) => {
          setBusca(e.target.value);
          setFoco(0);
          setAberto(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (aberto) mover(1);
            else setAberto(true);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            mover(-1);
          } else if (e.key === "Enter" && aberto) {
            e.preventDefault();
            escolher(achadas[foco]);
          } else if (e.key === "Escape") {
            setAberto(false);
          }
        }}
      />
      <ChevronDown
        size={17}
        aria-hidden
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-texto"
      />
      {aberto && !carregando && (
        <ul
          ref={lista}
          id={idLista}
          role="listbox"
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-campo border border-linha bg-papel p-1 shadow-menu"
        >
          {achadas.map((o, i) => (
            <li
              key={o.codigo}
              id={`${idLista}-${i}`}
              role="option"
              aria-selected={o.codigo === escolhida?.codigo}
              className={`cursor-pointer rounded-lg px-3 py-2.5 ${i === foco ? "bg-fundo" : ""}`}
              onMouseEnter={() => setFoco(i)}
              // mousedown: escolhe antes de o campo perder o foco.
              onMouseDown={(e) => {
                e.preventDefault();
                escolher(o);
              }}
            >
              {o.nome}
            </li>
          ))}
          {achadas.length === 0 && (
            <li className="px-3 py-2.5 text-fraco">Nada com esse nome.</li>
          )}
        </ul>
      )}
    </div>
  );
}
