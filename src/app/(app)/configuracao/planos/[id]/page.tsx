import { notFound } from "next/navigation";
import { Cabecalho } from "@/componentes/basicos";
import { bancoDaSessao } from "@/servidor/banco";
import { exigirAdmin } from "@/servidor/sessao";
import { DadosDoPlano, type Plano } from "../dados";
import { Composicao } from "./composicao";

export default async function Pagina({ params }: PageProps<"/configuracao/planos/[id]">) {
  await exigirAdmin();
  const { id } = await params;
  const banco = await bancoDaSessao();
  const [plano, regionais, servicos, adicionais, mensalidades] = await Promise.all([
    banco
      .from("planos")
      .select(
        "*, plano_regionais(regional_id), plano_servicos(regional_id, servico_id, posicao, detalhe), plano_adicionais(regional_id, adicional_id, posicao, preco_centavos)",
      )
      .eq("id", id)
      .maybeSingle(),
    banco.from("regionais").select("id, nome").order("nome"),
    banco.from("servicos").select("id, nome").order("nome"),
    banco.from("adicionais").select("id, nome, preco_centavos").order("nome"),
    banco.from("faixa_mensalidades").select("*", { count: "exact", head: true }).eq("plano_id", id),
  ]);
  if (!plano.data) notFound();
  if (regionais.error || servicos.error || adicionais.error) {
    throw new Error("Não deu para ler o plano.");
  }
  const p = plano.data;
  const atende = p.plano_regionais.map((r) => r.regional_id);
  const porPosicao = (a: { posicao: number }, b: { posicao: number }) => a.posicao - b.posicao;
  return (
    <>
      <Cabecalho
        voltar={{ href: "/configuracao/planos", texto: "Planos" }} titulo={`Plano ${p.nome}`}
      />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
        <Composicao
          plano={p.id}
          servicos={servicos.data}
          adicionais={adicionais.data}
          regionais={regionais.data
            .filter((r) => atende.includes(r.id))
            .map((r) => ({
              ...r,
              servicos: p.plano_servicos
                .filter((s) => s.regional_id === r.id)
                .sort(porPosicao)
                .map((s) => ({ servico: s.servico_id, detalhe: s.detalhe ?? "" })),
              adicionais: p.plano_adicionais
                .filter((a) => a.regional_id === r.id)
                .sort(porPosicao)
                .map((a) => ({ adicional: a.adicional_id, preco_centavos: a.preco_centavos })),
            }))}
        />
        <section className="cartao">
          <h2 className="mb-4">Dados do plano</h2>
          <DadosDoPlano
            regionais={regionais.data} temPreco={Boolean(mensalidades.count)}
            plano={{
              id: p.id, nome: p.nome, descricao: p.descricao, ordem: p.ordem, regionais: atende,
              tipo_veiculo: p.tipo_veiculo as Plano["tipo_veiculo"],
            }}
          />
        </section>
      </div>
    </>
  );
}
