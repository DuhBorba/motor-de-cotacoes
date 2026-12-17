import { Cabecalho } from "@/componentes/basicos";
import { bancoDaSessao } from "@/servidor/banco";
import { exigirAdmin } from "@/servidor/sessao";
import { EditarBase } from "./editar";

export default async function Pagina() {
  await exigirAdmin();
  const banco = await bancoDaSessao();
  const [bases, regionais] = await Promise.all([
    banco.from("bases").select("id, nome, publico, base_regionais(regional_id), perfis(count)").order("nome"),
    banco.from("regionais").select("id, nome").order("nome"),
  ]);
  if (bases.error || regionais.error) throw new Error("Não deu para ler as bases.");
  const nomes = Object.fromEntries(regionais.data.map((r) => [r.id, r.nome]));
  return (
    <>
      <Cabecalho titulo="Bases" sub="Cada base é uma equipe de vendas. Ela só cota nas regionais que atende.">
        <EditarBase regionais={regionais.data} />
      </Cabecalho>
      <section className="cartao">
        <table className="tabela tabela--fichas">
          <thead><tr><th>Base</th><th>Público</th><th>Regionais</th><th className="numero">Pessoas</th><th /></tr></thead>
          <tbody>
            {bases.data.map((b) => {
              const atende = b.base_regionais.map((r) => r.regional_id);
              const pessoas = b.perfis[0]?.count ?? 0;
              return (
                <tr key={b.id}>
                  <td className="inteira font-medium">{b.nome}</td>
                  <td data-rotulo="Público">{b.publico === "interno" ? "Interno" : "Externo"}</td>
                  <td data-rotulo="Regionais">
                    {atende.length === regionais.data.length ? "Todas" : atende.map((r) => nomes[r]).sort().join(", ") || "Nenhuma"}
                  </td>
                  <td data-rotulo="Pessoas" className="numero">{pessoas}</td>
                  <td className="numero">
                    <EditarBase base={{ id: b.id, nome: b.nome, publico: b.publico === "interno" ? "interno" : "externo", regionais: atende }} pessoas={pessoas} regionais={regionais.data} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </>
  );
}
