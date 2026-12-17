import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { Aviso, Cabecalho, Passos } from "@/componentes/basicos";
import { Impresso } from "@/componentes/papel";
import { ESTADOS, anoModelo, hojeEmBrasilia, reais } from "@/lib/formatos";
import { bancoDaSessao } from "@/servidor/banco";
import { lerCaso, lerCatalogo } from "@/servidor/catalogo";
import { comVeiculo } from "@/servidor/cotacao";
import { exigirPessoa } from "@/servidor/sessao";
import { Cotador } from "./cotador";

export const metadata: Metadata = { title: "Cotar" };

export default async function Pagina({ params, searchParams }: PageProps<"/negociacoes/[id]/cotar">) {
  const pessoa = await exigirPessoa();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const banco = await bancoDaSessao();
  const { data } = await banco.from("negociacoes").select("*").eq("id", id.data).maybeSingle();
  if (!data) notFound();
  const n = comVeiculo(data);
  if (!n) redirect(`/negociacoes/${data.id}/editar`);
  const [catalogo, caso] = await Promise.all([
    lerCatalogo(banco, n), lerCaso(banco, pessoa, (await searchParams).caso),
  ]);
  // "Creta Attitude 1.6 16V Flex Aut.": o título leva o nome, e a versão desce uma linha.
  const [, modelo, versao = ""] = /^(.+?)(?:\s+(\d\.\d.*))?$/.exec(n.modelo) ?? [null, n.modelo];

  return (
    <>
      <Cabecalho
        voltar={{ href: `/negociacoes/${n.id}`, texto: `Negociação de ${n.cliente_nome}` }}
        titulo={`${n.marca} ${modelo}`}
        sub={<>{versao && `${versao}, `}<Impresso>{[
          anoModelo(n.ano_modelo),
          `FIPE ${reais(n.valor_fipe_centavos)}`,
          n.uf ? `circula em ${ESTADOS[n.uf]}` : "sem estado de circulação",
        ].join(", ")}</Impresso></>}
      />
      <Passos atual={2} anterior={`/negociacoes/${n.id}/editar`} />
      {caso && (
        <div className="mb-4">
          <Aviso>
            <b>Caso <Impresso>{caso.id}</Impresso> da Conferência.</b> {caso.titulo}. A data, a base e
            as escolhas dele já estão marcadas.
          </Aviso>
        </div>
      )}
      <Cotador
        negociacao={n.id}
        editar={`/negociacoes/${n.id}/editar`}
        catalogo={catalogo}
        hoje={hojeEmBrasilia()}
        base={pessoa.base.id}
        escolheBase={pessoa.papel === "admin"}
        vendida={n.etapa === "venda"}
        caso={caso?.entrada}
        veiculo={{
          tipo: n.tipo, marca: n.marca, modelo: n.modelo, uf: n.uf,
          ano_modelo: n.ano_modelo, valor_fipe_centavos: n.valor_fipe_centavos,
        }}
      />
    </>
  );
}
