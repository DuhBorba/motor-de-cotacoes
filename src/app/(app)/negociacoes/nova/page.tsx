import type { Metadata } from "next";
import { Cabecalho } from "@/componentes/basicos";
import { exigirPessoa } from "@/servidor/sessao";
import { NovaNegociacao } from "./nova";

export const metadata: Metadata = { title: "Nova negociação" };

export default async function Pagina() {
  await exigirPessoa();
  return (
    <>
      <Cabecalho
        titulo="Nova negociação"
        sub="Cliente e veículo. Os planos e os preços aparecem no próximo passo."
      />
      <NovaNegociacao />
    </>
  );
}
