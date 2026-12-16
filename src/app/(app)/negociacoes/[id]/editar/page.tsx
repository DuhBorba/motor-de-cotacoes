import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Cabecalho } from "@/componentes/basicos";
import type { TipoVeiculo } from "@/motor";
import { bancoDaSessao } from "@/servidor/banco";
import { exigirPessoa } from "@/servidor/sessao";
import { EditarNegociacao } from "./editar";

export const metadata: Metadata = { title: "Editar negociação" };

export default async function Pagina({ params }: PageProps<"/negociacoes/[id]/editar">) {
  await exigirPessoa();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const { data: n } = await (await bancoDaSessao())
    .from("negociacoes").select("*").eq("id", id.data).maybeSingle();
  if (!n) notFound();
  return (
    <>
      <Cabecalho
        voltar={{ href: `/negociacoes/${n.id}`, texto: `Negociação de ${n.cliente_nome}` }}
        titulo={n.marca ? "Editar cliente e veículo" : "Completar o veículo"}
        sub={
          n.marca
            ? "As cotações já geradas não mudam. Para usar os dados novos, gere outra."
            : "O cliente deixou o contato no site e parou antes do veículo. Complete para ver os preços."
        }
      />
      <EditarNegociacao
        id={n.id}
        inicial={{
          cliente_nome: n.cliente_nome, cliente_celular: n.cliente_celular,
          cliente_email: n.cliente_email ?? "", placa: n.placa ?? "", tipo: (n.tipo ?? "carro") as TipoVeiculo,
          marca: n.marca ?? "", modelo: n.modelo ?? "", ano_modelo: n.ano_modelo,
          valor_fipe_centavos: n.valor_fipe_centavos, uf: n.uf ?? "",
        }}
      />
    </>
  );
}
