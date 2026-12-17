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
      // Quem veio do site sem veículo completa aqui e segue para os preços.
      depois={inicial?.marca ? undefined : () => `/negociacoes/${id}/cotar`}
    />
  );
}
