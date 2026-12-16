"use client";

import { useEffect, useState } from "react";
import type { Opcao } from "./combo";

export async function consultar<T>(rota: string, filtros: Record<string, string>): Promise<T | null> {
  try {
    const r = await fetch(`${rota}?${new URLSearchParams(filtros)}`);
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Busca uma lista da FIPE quando os filtros mudam. `null` nos filtros = não busca. */
export function useOpcoesDaFipe(
  rota: "/api/fipe" | "/api/site/fipe", filtros: Record<string, string> | null, aoFalhar: () => void,
) {
  const chave = filtros ? JSON.stringify(filtros) : null;
  const [lido, setLido] = useState<{ chave: string; opcoes: Opcao[] } | null>(null);
  useEffect(() => {
    if (!chave) return;
    let atual = true;
    consultar<{ opcoes: Opcao[] }>(rota, JSON.parse(chave)).then((r) => {
      if (!atual) return;
      if (r) setLido({ chave, opcoes: r.opcoes });
      else aoFalhar();
    });
    return () => {
      atual = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  const pronto = lido !== null && lido.chave === chave;
  return { opcoes: pronto ? lido.opcoes : [], carregando: chave !== null && !pronto };
}

export type PrecoDaFipe = {
  marca: string; modelo: string; ano: number; valor_fipe_centavos: number; referencia: string;
};
