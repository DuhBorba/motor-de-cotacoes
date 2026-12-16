import { notFound } from "next/navigation";
import { Cabecalho } from "@/componentes/basicos";
import { bancoDaSessao } from "@/servidor/banco";
import { faixaDoBanco } from "@/servidor/catalogo";
import { exigirAdmin } from "@/servidor/sessao";
import { DadosDaTabela } from "./dados";
import { Faixas } from "./faixas";

export default async function Pagina({ params }: PageProps<"/configuracao/tabelas/[id]">) {
  await exigirAdmin();
  const { id } = await params;
  const banco = await bancoDaSessao();
  const [tabela, categorias, planos] = await Promise.all([
    banco
      .from("tabelas_preco")
      .select("*, regionais(nome), faixas(*, faixa_mensalidades(plano_id, centavos))")
      .eq("id", id)
      .maybeSingle(),
    banco.from("categorias").select("id, nome, tipo_veiculo").order("nome"),
    banco.from("planos").select("id, nome, tipo_veiculo").order("ordem"),
  ]);
  if (!tabela.data) notFound();
  if (categorias.error || planos.error) throw new Error("Não deu para ler a tabela.");
  const t = tabela.data;
  const faixas = t.faixas
    .map(faixaDoBanco)
    .sort((a, b) => a.fipe_de_centavos - b.fipe_de_centavos);
  return (
    <>
      <Cabecalho
        voltar={{ href: "/configuracao/tabelas", texto: "Tabelas de preços" }}
        titulo={t.nome.replace(/\s+—\s+/g, ", ")}
        sub={`Regional ${t.regionais.nome}. O que mudar aqui vale para as próximas cotações. As já geradas continuam iguais.`}
      />
      <div className="grid gap-4">
        <DadosDaTabela
          tabela={{
            id: t.id, nome: t.nome, vigente_de: t.vigente_de, vigente_ate: t.vigente_ate,
            adesao_padrao_centavos: t.adesao_padrao_centavos,
          }}
        />
        <Faixas
          tabela={t.id} faixas={faixas} categorias={categorias.data} planos={planos.data}
          adesaoPadrao={t.adesao_padrao_centavos}
        />
      </div>
    </>
  );
}
