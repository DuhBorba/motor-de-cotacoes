import { Check, X } from "lucide-react";
import { Aviso, Cabecalho } from "@/componentes/basicos";
import { LinkBotao } from "@/componentes/interativos";
import { Dinheiro, Impresso } from "@/componentes/papel";
import { dataBr, foraDaTabela } from "@/lib/formatos";
import { cotar, diferencas, type EntradaCotacao, type ResultadoCotacao } from "@/motor";
import { bancoDaSessao } from "@/servidor/banco";
import { lerCatalogo } from "@/servidor/catalogo";
import { exigirAdmin } from "@/servidor/sessao";

export default async function Pagina() {
  await exigirAdmin();
  const banco = await bancoDaSessao();
  const { data, error } = await banco.from("casos_conferencia").select("*").order("id");
  if (error) throw new Error(error.message);
  const casos = await Promise.all(
    data.map(async (c) => {
      const entrada = c.entrada as unknown as EntradaCotacao;
      const resultado = cotar(await lerCatalogo(banco, entrada), entrada);
      return { ...c, entrada, resultado, erros: diferencas(resultado, c.esperado) };
    }),
  );
  const certos = casos.filter((c) => c.erros.length === 0).length;
  return (
    <>
      <Cabecalho
        titulo="Conferência"
        sub="Roda agora, com as tabelas deste sistema, cotações de resultado conhecido. Use depois de mexer em preço, plano ou regional. Para ver um caso na tela de cotar, clique em Repetir."
      />
      <div className="mb-4">
        {certos === casos.length ? (
          <Aviso tipo="certo"><b>{certos} de {casos.length} casos batem ao centavo.</b></Aviso>
        ) : (
          <Aviso tipo="perigo">
            <b>{casos.length - certos} de {casos.length} casos não batem.</b> Se você mudou a Configuração de propósito, é esperado. Se não mudou, confira o que está marcado.
          </Aviso>
        )}
      </div>
      <section className="cartao">
        <table className="tabela tabela--fichas">
          <thead><tr><th>Caso</th><th>Veículo</th><th>Data e estado</th><th>Resultado</th><th>Confere</th><th><span className="sr-only">Repetir</span></th></tr></thead>
          <tbody>
            {casos.map((c) => (
              <tr key={c.id}>
                <td className="inteira">
                  <span className="font-bold">{c.id}</span>
                  <span className="block text-[13px] text-fraco">{c.titulo}</span>
                </td>
                <td data-rotulo="Veículo">
                  {c.entrada.marca} {c.entrada.modelo}
                  <span className="block text-[13px] text-fraco">FIPE <Dinheiro centavos={c.entrada.valor_fipe_centavos} /></span>
                </td>
                <td data-rotulo="Data e estado"><Impresso>{`${dataBr(c.entrada.data)}, ${c.entrada.uf}`}</Impresso></td>
                <td data-rotulo="Resultado">
                  <Resultado r={c.resultado} />
                  {c.erros.map((e) => <span key={e} className="block text-[13px] text-perigo">{e}</span>)}
                </td>
                <td>
                  {c.erros.length === 0
                    ? <span className="etiqueta etiqueta--certo"><Check size={14} aria-hidden /> Bate</span>
                    : <span className="etiqueta etiqueta--perigo"><X size={14} aria-hidden /> Não bate</span>}
                </td>
                <td className="numero">
                  <LinkBotao href={`/negociacoes/nova?caso=${c.id}`} className="botao--claro botao--baixo">
                    Repetir<span className="sr-only"> o caso {c.id} na tela</span>
                  </LinkBotao>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

function Resultado({ r }: { r: ResultadoCotacao }) {
  if (r.status === "fora_da_tabela") {
    return <>{foraDaTabela(r.motivo)}<span className="block text-[13px] text-fraco">Sem preço, e é o certo</span></>;
  }
  if (r.status !== "ok") return <>{r.mensagem}</>;
  return (
    <>
      {r.planos.map((p) => (
        <span key={p.plano} className="block">{p.nome}: <Dinheiro centavos={p.mensalidade_final_centavos} className="font-bold" /></span>
      ))}
      <span className="block text-[13px] text-fraco">Participação <Dinheiro centavos={r.participacao.valor_centavos} /></span>
    </>
  );
}
