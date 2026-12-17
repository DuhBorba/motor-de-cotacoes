import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Cabecalho } from "@/componentes/basicos";
import { bancoDaSessao } from "@/servidor/banco";
import { exigirAdmin } from "@/servidor/sessao";
import { NovoPlano } from "./dados";

const TIPO: Record<string, string> = { carro: "Carro", moto: "Moto", caminhao: "Caminhão" };

export default async function Pagina() {
  await exigirAdmin();
  const banco = await bancoDaSessao();
  const [planos, regionais] = await Promise.all([
    banco
      .from("planos")
      .select("id, nome, descricao, tipo_veiculo, ordem, plano_regionais(regional_id), faixa_mensalidades(count)")
      .order("ordem"),
    banco.from("regionais").select("id, nome").order("nome"),
  ]);
  if (planos.error || regionais.error) throw new Error("Não deu para ler os planos.");
  return (
    <>
      <Cabecalho
        titulo="Planos"
        sub="O que cada plano inclui em cada regional e os adicionais que oferece. A mensalidade fica na tabela de preços."
      >
        <NovoPlano regionais={regionais.data} />
      </Cabecalho>
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {planos.data.map((p) => (
          <li key={p.id}>
            <Link
              href={`/configuracao/planos/${p.id}`}
              className="cartao grid h-full content-start gap-1.5 hover:border-tinta"
            >
              <span className="flex items-center justify-between gap-3">
                <h2 className="text-[19px]">{p.nome}</h2>
                <span className="etiqueta">{TIPO[p.tipo_veiculo]}</span>
              </span>
              <span className="text-texto">{p.descricao}</span>
              <span className="flex items-center justify-between gap-3 text-[13px] text-fraco">
                Atende {p.plano_regionais.length} de {regionais.data.length} regionais
                <ChevronRight size={18} aria-hidden className="flex-none" />
              </span>
              {(p.faixa_mensalidades[0]?.count ?? 0) === 0 && (
                <span className="text-[13px] font-medium text-perigo">
                  Sem mensalidade em nenhuma tabela: ainda não aparece na cotação.
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
