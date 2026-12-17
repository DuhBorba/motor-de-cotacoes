import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Cabecalho } from "@/componentes/basicos";
import { Impresso } from "@/componentes/papel";
import { dataBr, hojeEmBrasilia, reais } from "@/lib/formatos";
import { acharTabela } from "@/motor";
import { bancoDaSessao } from "@/servidor/banco";
import { exigirAdmin } from "@/servidor/sessao";
import { CopiarTabela } from "./copiar";

export default async function Pagina() {
  await exigirAdmin();
  const banco = await bancoDaSessao();
  const [tabelas, regionais] = await Promise.all([
    banco
      .from("tabelas_preco")
      .select("id, nome, regional_id, vigente_de, vigente_ate, adesao_padrao_centavos, faixas(count)")
      .order("vigente_de", { ascending: false }),
    banco.from("regionais").select("id, nome").order("nome"),
  ]);
  if (tabelas.error || regionais.error) throw new Error("Não deu para ler as tabelas.");
  const hoje = hojeEmBrasilia();
  const lista = tabelas.data.map((t) => ({ ...t, regional: t.regional_id }));
  return (
    <>
      <Cabecalho
        titulo="Tabelas de preços"
        sub="Em cada regional, vale a tabela em vigor na data da cotação. Para mudar preço sem mexer no passado, crie uma tabela nova."
      >
        <CopiarTabela
          tabelas={lista.map(({ id, nome, regional }) => ({ id, nome, regional }))}
          regionais={regionais.data} hoje={hoje}
        />
      </Cabecalho>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {regionais.data.map((r) => {
          const daRegional = lista.filter((t) => t.regional === r.id);
          const emVigor = acharTabela(daRegional, r.id, hoje)?.id;
          return (
            <section key={r.id} className="cartao">
              <h2 className="mb-1">{r.nome}</h2>
              {daRegional.length === 0 && (
                <p className="py-2 text-perigo">
                  Sem tabela: essa regional ainda não cota. Crie uma copiando de outra.
                </p>
              )}
              <ul className="-mx-2">
                {daRegional.map((t) => (
                  <li key={t.id} className="border-t border-linha first:border-0">
                    <Link
                      href={`/configuracao/tabelas/${t.id}`}
                      className="relative flex flex-wrap items-center gap-x-3 gap-y-1 rounded-campo py-3 pl-2 pr-9 hover:bg-chao"
                    >
                      <span className="grow">
                        <span className="font-medium">{t.nome.replace(/\s+—\s+/g, ", ")}</span>
                        <span className="block text-[13px] text-fraco">
                          <Impresso>
                            {`De ${dataBr(t.vigente_de)} ` +
                              (t.vigente_ate ? `a ${dataBr(t.vigente_ate)}` : "em diante") +
                              `, ${t.faixas[0]?.count ?? 0} faixas, adesão de ${reais(t.adesao_padrao_centavos)}`}
                          </Impresso>
                        </span>
                      </span>
                      {t.id === emVigor ? (
                        <span className="etiqueta etiqueta--certo">Em vigor</span>
                      ) : t.vigente_de > hoje ? (
                        <span className="etiqueta etiqueta--atencao">Futura</span>
                      ) : (
                        <span className="etiqueta">Encerrada</span>
                      )}
                      <ChevronRight size={18} aria-hidden className="absolute inset-y-0 right-2 my-auto text-fraco" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
