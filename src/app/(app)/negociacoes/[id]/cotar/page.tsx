import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Cabecalho } from "@/componentes/basicos";
import { Impresso } from "@/componentes/papel";
import { ESTADOS, anoModelo, hojeEmBrasilia, reais } from "@/lib/formatos";
import type { TipoVeiculo } from "@/motor";
import { bancoDaSessao } from "@/servidor/banco";
import { lerCatalogo } from "@/servidor/catalogo";
import { exigirPessoa } from "@/servidor/sessao";
import { Cotador } from "./cotador";

export const metadata: Metadata = { title: "Cotar" };

export default async function Pagina({ params }: PageProps<"/negociacoes/[id]/cotar">) {
  const pessoa = await exigirPessoa();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const banco = await bancoDaSessao();
  const { data: n } = await banco.from("negociacoes").select("*").eq("id", id.data).maybeSingle();
  if (!n) notFound();
  const catalogo = await lerCatalogo(banco, n);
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
      <Cotador
        negociacao={n.id}
        editar={`/negociacoes/${n.id}/editar`}
        catalogo={catalogo}
        hoje={hojeEmBrasilia()}
        base={pessoa.base.id}
        escolheBase={pessoa.papel === "admin"}
        vendida={n.etapa === "venda"}
        veiculo={{
          tipo: n.tipo as TipoVeiculo, marca: n.marca, modelo: n.modelo, uf: n.uf,
          ano_modelo: n.ano_modelo, valor_fipe_centavos: n.valor_fipe_centavos,
        }}
      />
    </>
  );
}
