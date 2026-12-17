import { Cabecalho } from "@/componentes/basicos";
import { Dinheiro } from "@/componentes/papel";
import { bancoDaSessao } from "@/servidor/banco";
import { exigirAdmin } from "@/servidor/sessao";
import { EditarAdicional } from "./editar";

export default async function Pagina() {
  await exigirAdmin();
  const banco = await bancoDaSessao();
  const [adicionais, conflitos] = await Promise.all([
    banco.from("adicionais").select("id, nome, preco_centavos, plano_adicionais(preco_centavos, planos(nome))").order("nome"),
    banco.from("adicional_conflitos").select("adicional_a, adicional_b"),
  ]);
  if (adicionais.error || conflitos.error) throw new Error("Não deu para ler os adicionais.");
  const opcoes = adicionais.data.map(({ id, nome }) => ({ id, nome }));
  const nomes = Object.fromEntries(opcoes.map((o) => [o.id, o.nome]));
  return (
    <>
      <Cabecalho titulo="Adicionais" sub="Serviços extras, com preço próprio, que somam na mensalidade do plano.">
        <EditarAdicional opcoes={opcoes} />
      </Cabecalho>
      <section className="cartao">
        <table className="tabela tabela--fichas">
          <thead><tr><th>Adicional</th><th>Planos que oferecem</th><th>Não combina com</th><th className="numero">Preço</th><th /></tr></thead>
          <tbody>
            {adicionais.data.map((a) => {
              const rivais = conflitos.data.flatMap((c) =>
                c.adicional_a === a.id ? [c.adicional_b] : c.adicional_b === a.id ? [c.adicional_a] : []);
              const planos = [...new Set(a.plano_adicionais.map((p) => p.planos.nome))].sort();
              const diferente = a.plano_adicionais.some((p) => p.preco_centavos !== a.preco_centavos);
              return (
                <tr key={a.id}>
                  <td className="inteira font-medium">{a.nome}</td>
                  <td data-rotulo="Planos">{planos.join(", ") || "Nenhum"}</td>
                  <td data-rotulo="Não combina com">{rivais.map((r) => nomes[r]).join(", ") || "Combina com todos"}</td>
                  <td data-rotulo="Preço" className="numero">
                    {a.preco_centavos === 0 ? "Sem custo" : <Dinheiro centavos={a.preco_centavos} />}
                    {diferente && <span className="block text-[13px] text-atencao">outro preço em algum plano</span>}
                  </td>
                  <td className="numero">
                    <EditarAdicional planos={planos} adicional={{ id: a.id, nome: a.nome, preco_centavos: a.preco_centavos, conflitos: rivais }} opcoes={opcoes} />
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
