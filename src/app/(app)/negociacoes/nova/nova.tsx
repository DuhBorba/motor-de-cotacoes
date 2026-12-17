"use client";

import { useRef } from "react";
import { FormularioDaNegociacao } from "@/componentes/formulario-negociacao";
import type { EntradaCotacao } from "@/motor";
import { criarNegociacao } from "../acoes";

export function NovaNegociacao({ caso }: { caso?: { id: string; entrada: EntradaCotacao } }) {
  const id = useRef<string | null>(null);
  const e = caso?.entrada;
  return (
    <FormularioDaNegociacao
      inicial={e && {
        // Número que não existe, para a conferência não chamar ninguém no WhatsApp.
        cliente_nome: `Caso ${caso.id}`, cliente_celular: "11900000000", cliente_email: "", placa: "",
        tipo: e.tipo, marca: e.marca, modelo: e.modelo, ano_modelo: e.ano_modelo ?? null,
        valor_fipe_centavos: e.valor_fipe_centavos, uf: e.uf ?? "",
      }}
      depois={(nova) => `/negociacoes/${nova}/cotar${caso ? `?caso=${caso.id}` : ""}`}
      botao="Ver planos e preços"
      aoSalvar={(dados) => criarNegociacao((id.current ??= crypto.randomUUID()), dados)}
    />
  );
}
