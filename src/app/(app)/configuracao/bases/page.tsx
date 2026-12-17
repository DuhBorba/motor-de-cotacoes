import { Cabecalho } from "@/componentes/basicos";
import { bancoDaSessao } from "@/servidor/banco";
import { exigirAdmin } from "@/servidor/sessao";
import { EditarBase } from "./editar";

export default async function Pagina() {
  await exigirAdmin();
  const banco = await bancoDaSessao();
  const [bases, regionais] = await Promise.all([
    banco.from("bases").select("id, nome, publico, base_regionais(regional_id), perfis(nome, ativo)").order("nome"),
    banco.from("regionais").select("id, nome").order("nome"),
  ]);
  if (bases.error || regionais.error) throw new Error("Não deu para ler as bases.");
  const nomes = Object.fromEntries(regionais.data.map((r) => [r.id, r.nome]));
  return (
    <>
      <Cabecalho titulo="Bases" sub="Cada base é uma equipe de vendas. Ela só cota nas regionais que atende. Para mudar alguém de equipe, vá em Usuários.">
        <EditarBase regionais={regionais.data} />
      </Cabecalho>
      <section className="cartao">
        <table className="tabela tabela--fichas">
          <thead><tr><th>Base</th><th>Público</th><th>Regionais</th><th>Quem está na equipe</th><th /></tr></thead>
          <tbody>
            {bases.data.map((b) => {
              const atende = b.base_regionais.map((r) => r.regional_id);
              const pessoas = b.perfis.length;
              const ativas = b.perfis.filter((p) => p.ativo).map((p) => p.nome).sort((x, y) => x.localeCompare(y, "pt-BR"));
              const fora = pessoas - ativas.length;
              return (
                <tr key={b.id}>
                  <td className="inteira font-medium">{b.nome}</td>
                  <td data-rotulo="Público">{b.publico === "interno" ? "Interno" : "Externo"}</td>
                  <td data-rotulo="Regionais">
                    {atende.length === regionais.data.length ? "Todas" : atende.map((r) => nomes[r]).sort().join(", ") || "Nenhuma"}
                  </td>
                  <td data-rotulo="Quem está na equipe" className="inteira">
                    {ativas.join(", ") || <span className="text-fraco">Ninguém ativo</span>}
                    {fora > 0 && <span className="block text-[13px] text-fraco">{fora === 1 ? "e 1 pessoa desativada" : `e ${fora} pessoas desativadas`}</span>}
                  </td>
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
