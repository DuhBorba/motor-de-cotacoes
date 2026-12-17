import type { Metadata } from "next";
import { Aviso, Cabecalho, Passos } from "@/componentes/basicos";
import { Impresso } from "@/componentes/papel";
import { bancoDaSessao } from "@/servidor/banco";
import { lerCaso } from "@/servidor/catalogo";
import { exigirPessoa } from "@/servidor/sessao";
import { NovaNegociacao } from "./nova";

export const metadata: Metadata = { title: "Nova negociação" };

export default async function Pagina({ searchParams }: PageProps<"/negociacoes/nova">) {
  const pessoa = await exigirPessoa();
  const caso = await lerCaso(await bancoDaSessao(), pessoa, (await searchParams).caso);
  return (
    <>
      <Cabecalho
        titulo="Nova negociação"
        sub="Preencha o cliente e o veículo. Os preços aparecem no próximo passo."
      />
      <Passos atual={1} />
      {caso && (
        <div className="mb-4">
          <Aviso>
            <b>Caso <Impresso>{caso.id}</Impresso> da Conferência.</b> {caso.titulo}. Já está tudo
            preenchido com os dados do caso: confira e clique em Ver planos e preços.
          </Aviso>
        </div>
      )}
      <NovaNegociacao caso={caso ?? undefined} />
    </>
  );
}
