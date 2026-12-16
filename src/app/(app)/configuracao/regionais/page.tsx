import { Aviso, Cabecalho } from "@/componentes/basicos";
import { ESTADOS } from "@/lib/formatos";
import { bancoDaSessao } from "@/servidor/banco";
import { exigirAdmin } from "@/servidor/sessao";
import { EditarRegional } from "./editar";

export default async function Pagina() {
  await exigirAdmin();
  const { data, error } = await (await bancoDaSessao())
    .from("regionais").select("id, nome, regional_ufs(uf), tabelas_preco(count)").order("nome");
  if (error) throw new Error(error.message);
  const regionais = data.map((r) => ({
    id: r.id, nome: r.nome, ufs: r.regional_ufs.map((u) => u.uf).sort(),
    tabelas: r.tabelas_preco[0]?.count ?? 0,
  }));
  const donos = Object.fromEntries(regionais.flatMap((r) => r.ufs.map((uf) => [uf, r.nome])));
  const semRegional = Object.keys(ESTADOS).filter((uf) => !donos[uf]);
  return (
    <>
      <Cabecalho titulo="Regionais" sub="O estado onde o veículo circula define a regional, e a regional define a tabela de preços.">
        <EditarRegional donos={donos} />
      </Cabecalho>
      {semRegional.length > 0 && (
        <div className="mb-4">
          <Aviso>
            Sem regional, e por isso sem cotação: {semRegional.map((uf) => ESTADOS[uf]).join(", ")}.
          </Aviso>
        </div>
      )}
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {regionais.map((r) => (
          <li key={r.id} className="cartao grid content-start gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2>{r.nome}</h2>
              <EditarRegional regional={r} donos={donos} />
            </div>
            <p className="flex flex-wrap gap-1.5">
              {r.ufs.map((uf) => <span key={uf} className="etiqueta" title={ESTADOS[uf]}>{uf}</span>)}
              {r.ufs.length === 0 && <span className="text-fraco">Nenhum estado</span>}
            </p>
            {r.tabelas === 0 && <p className="text-[13px] text-perigo">Ainda sem tabela de preços.</p>}
          </li>
        ))}
      </ul>
    </>
  );
}
