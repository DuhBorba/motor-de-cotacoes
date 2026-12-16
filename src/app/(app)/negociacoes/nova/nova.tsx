"use client";

import { useRef } from "react";
import { FormularioDaNegociacao } from "@/componentes/formulario-negociacao";
import { criarNegociacao } from "../acoes";

export function NovaNegociacao() {
  const id = useRef<string | null>(null);
  return (
    <FormularioDaNegociacao
      botao="Ver planos e preços"
      aoSalvar={(dados) => criarNegociacao((id.current ??= crypto.randomUUID()), dados)}
    />
  );
}
