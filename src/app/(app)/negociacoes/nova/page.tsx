import type { Metadata } from "next";
import { Cabecalho, Passos } from "@/componentes/basicos";
import { exigirPessoa } from "@/servidor/sessao";
import { NovaNegociacao } from "./nova";

export const metadata: Metadata = { title: "Nova negociação" };

export default async function Pagina() {
  await exigirPessoa();
  return (
    <>
      <Cabecalho
        titulo="Nova negociação"
        sub="Preencha o cliente e o veículo. Os preços aparecem no próximo passo."
      />
      <Passos atual={1} />
      <NovaNegociacao />
    </>
  );
}
