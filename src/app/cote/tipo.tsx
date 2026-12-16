"use client";

import { useSyncExternalStore } from "react";

export type TipoDoSite = "carro" | "moto";
export const TIPOS = [{ valor: "carro", nome: "Carro ou utilitário" }, { valor: "moto", nome: "Moto" }] as const;

// O formulário, a parada 2 e o veículo da pista falam do mesmo veículo.
let atual: TipoDoSite = "carro";
const ouvintes = new Set<() => void>();
const assinar = (ouvinte: () => void) => {
  ouvintes.add(ouvinte);
  return () => void ouvintes.delete(ouvinte);
};
export const useTipo = () => useSyncExternalStore(assinar, () => atual, () => "carro" as const);
export function escolherTipo(tipo: TipoDoSite) {
  atual = tipo;
  const pagina = document.querySelector<HTMLElement>(".via-pagina");
  if (pagina) pagina.dataset.veiculo = tipo;
  ouvintes.forEach((avisar) => avisar());
}

export function EscolhaDoTipo({ nome, rotulo }: { nome: string; rotulo: string }) {
  const tipo = useTipo();
  return (
    <div className="grid grid-cols-[3fr_2fr] gap-2" role="radiogroup" aria-label={rotulo}>
      {TIPOS.map((t) => (
        <label key={t.valor} className="pilula">
          <input type="radio" name={nome} checked={tipo === t.valor} onChange={() => escolherTipo(t.valor)} />
          <span>{t.nome}</span>
        </label>
      ))}
    </div>
  );
}
