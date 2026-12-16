"use client";

import type { ComponentProps } from "react";
import { FormularioDaNegociacao } from "@/componentes/formulario-negociacao";
import { editarNegociacao } from "../../acoes";

export function EditarNegociacao({ id, inicial }: {
  id: string;
  inicial: ComponentProps<typeof FormularioDaNegociacao>["inicial"];
}) {
  return (
    <FormularioDaNegociacao
      inicial={inicial} botao="Salvar" aoSalvar={(dados) => editarNegociacao(id, dados)}
    />
  );
}
