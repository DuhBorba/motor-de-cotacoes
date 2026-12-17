"use client";

import { useRouter, useSearchParams } from "next/navigation";

export function FiltroDeVendas({ equipe, atual }: { equipe: { id: string; nome: string }[]; atual: string }) {
  const roteador = useRouter();
  const endereco = useSearchParams();
  return (
    <select
      aria-label="Filtrar por pessoa" className="entrada w-auto! min-h-[42px]!" value={atual}
      onChange={(e) => {
        const p = new URLSearchParams(endereco);
        if (e.target.value) p.set("vendas", e.target.value);
        else p.delete("vendas");
        roteador.push(`/negociacoes${p.size ? `?${p}` : ""}`);
      }}
    >
      <option value="">Toda a equipe</option>
      {equipe.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
    </select>
  );
}
