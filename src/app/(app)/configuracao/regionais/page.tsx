import Link from "next/link";
import { Aviso, Cabecalho } from "@/componentes/basicos";
import { Impresso } from "@/componentes/papel";
import { ESTADOS, dataBr, hojeEmBrasilia } from "@/lib/formatos";
import { acharTabela } from "@/motor";
import { bancoDaSessao } from "@/servidor/banco";
import { exigirAdmin } from "@/servidor/sessao";
import { EditarRegional } from "./editar";

export default async function Pagina() {
  await exigirAdmin();
  const { data, error } = await (await bancoDaSessao())
    .from("regionais")
    .select("id, nome, regional_ufs(uf), tabelas_preco(id, nome, regional:regional_id, vigente_de, vigente_ate), base_regionais(bases(nome))")
    .order("nome");
  if (error) throw new Error(error.message);
  const hoje = hojeEmBrasilia();
  const regionais = data.map((r) => ({
    id: r.id, nome: r.nome, ufs: r.regional_ufs.map((u) => u.uf).sort(),
    tabelas: r.tabelas_preco.length,
    tabela: acharTabela(r.tabelas_preco, r.id, hoje),
    bases: r.base_regionais.map((b) => b.bases.nome).sort((a, b) => a.localeCompare(b, "pt-BR")),
  }));
  const donos = Object.fromEntries(regionais.flatMap((r) => r.ufs.map((uf) => [uf, r.nome])));
  const semRegional = Object.keys(ESTADOS).filter((uf) => !donos[uf]);
  return (
    <>
      <Cabecalho titulo="Regionais" sub="O estado onde o veículo circula define a regional. A regional define a tabela de preços e quais equipes podem vender.">
        <EditarRegional donos={donos} />
      </Cabecalho>
      {semRegional.length > 0 && (
        <div className="mb-4">
          <Aviso>
            Sem regional, e por isso sem cotação: {semRegional.map((uf) => ESTADOS[uf]).join(", ")}.
          </Aviso>
        </div>
      )}
      <ul className="grid gap-4 md:grid-cols-2">
        {regionais.map((r) => (
          <li key={r.id} className="cartao grid content-start gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2>{r.nome}</h2>
              <EditarRegional regional={r} donos={donos} />
            </div>
            <p className="flex flex-wrap gap-1.5">
              {r.ufs.map((uf) => <span key={uf} className="etiqueta" title={ESTADOS[uf]}>{uf}</span>)}
              {r.ufs.length === 0 && <span className="text-perigo">Nenhum estado: nenhum cliente cai nessa regional.</span>}
            </p>
            <dl className="picote mt-auto grid gap-2 pt-3">
              <div>
                <dt className="text-[13px] text-fraco">Tabela de preços em vigor</dt>
                <dd>
                  {r.tabela ? (
                    <>
                      <Link href={`/configuracao/tabelas/${r.tabela.id}`} className="elo">{r.tabela.nome.replace(/\s+—\s+/g, ", ")}</Link>
                      <span className="text-texto"><Impresso>{`, desde ${dataBr(r.tabela.vigente_de)}`}</Impresso></span>
                    </>
                  ) : (
                    <span className="text-perigo">Nenhuma: essa regional não cota. <Link href="/configuracao/tabelas" className="elo">Criar tabela</Link></span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[13px] text-fraco">Equipes que vendem aqui</dt>
                <dd>{r.bases.join(", ") || <span className="text-perigo">Nenhuma. <Link href="/configuracao/bases" className="elo">Escolher em Bases</Link></span>}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
