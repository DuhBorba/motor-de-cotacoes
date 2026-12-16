"use client";

import { useRouter } from "next/navigation";

export function FiltroDeVendas({ equipe, atual }: { equipe: { id: string; nome: string }[]; atual: string }) {
  const roteador = useRouter();
  return (
    <select
      aria-label="Filtrar por pessoa" className="entrada w-auto! min-h-[42px]!" value={atual}
      onChange={(e) => roteador.push(e.target.value ? `/negociacoes?vendas=${e.target.value}` : "/negociacoes")}
    >
      <option value="">Toda a equipe</option>
      {equipe.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
    </select>
  );
}
