"use client";

import { Topo } from "@/componentes/marca";

/** Erro fora do sistema: login e proposta aberta pelo cliente. */
export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="min-h-dvh pb-16">
      <Topo volta />
      <div className="grid justify-items-center gap-3 px-5 pt-12 text-center">
        <h1>Essa página não abriu</h1>
        <p className="text-texto">A falha é nossa e costuma passar em instantes.</p>
        <button type="button" className="botao mt-2" onClick={reset}>Tentar de novo</button>
      </div>
    </main>
  );
}
