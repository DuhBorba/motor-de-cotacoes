import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LinkBotao } from "@/componentes/interativos";
import { Cabecalho, Vazio } from "@/componentes/basicos";
import { Dinheiro } from "@/componentes/papel";
import {
  NOME_MOTIVO, dataBr, dataHoraBr, hojeEmBrasilia, numeroCotacao, soDigitos,
} from "@/lib/formatos";
import { bancoDaSessao } from "@/servidor/banco";
import { exigirPessoa } from "@/servidor/sessao";

export const metadata: Metadata = { title: "Histórico de cotações" };

const POR_PAGINA = 20;
const FILTROS = [
  { valor: "", nome: "Todas", dica: "Clique em Abrir para ver ou mandar a proposta de novo." },
  { valor: "validas", nome: "No prazo", dica: "O cliente ainda pode aceitar por esse preço." },
  { valor: "vencidas", nome: "Vencidas", dica: "O preço não vale mais. Abra o cliente e gere uma nova cotação." },
  { valor: "fora", nome: "Fora da tabela", dica: "Veículo que a associação não aceita ou sem preço na tabela. Não gera proposta." },
];

export default async function Pagina({ searchParams }: PageProps<"/cotacoes">) {
  const pessoa = await exigirPessoa();
  const filtros = await searchParams;
  const texto = (valor: unknown) => (typeof valor === "string" ? valor : "");
  const busca = texto(filtros.busca).trim().slice(0, 80);
  const situacao = FILTROS.some((f) => f.valor === filtros.situacao) ? texto(filtros.situacao) : "";
  const pagina = Math.max(1, Math.min(10_000, Number.parseInt(texto(filtros.pagina), 10) || 1));
  const hoje = hojeEmBrasilia();

  let consulta = (await bancoDaSessao())
    .from("cotacoes")
    .select(
      "id, numero, criada_em, valida_ate, status, motivo, plano_escolhido, mensalidade_centavos, " +
        "negociacoes!cotacoes_negociacao_id_fkey!inner(id, cliente_nome, marca, modelo, venda_cotacao_id, venda_mensalidade_centavos), " +
        "perfis(nome), proposta_visitas(total)",
      { count: "exact" },
    )
    .order("numero", { ascending: false })
    .range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1);
  if (situacao === "validas") consulta = consulta.eq("status", "ok").gte("valida_ate", hoje);
  if (situacao === "vencidas") consulta = consulta.eq("status", "ok").lt("valida_ate", hoje);
  if (situacao === "fora") consulta = consulta.eq("status", "fora_da_tabela");
  if (busca) {
    const numero = soDigitos(busca);
    // Número vira igualdade; nome vira ilike com os curingas escapados. Nada da busca
    // entra na sintaxe do filtro.
    consulta =
      numero && /^[\d\sº#nN.]+$/.test(busca) && numero.length < 12
        ? consulta.eq("numero", Number(numero))
        : consulta.ilike("negociacoes.cliente_nome", `%${busca.replace(/[\\%_]/g, "\\$&")}%`);
  }
  const { data, count, error } = await consulta.returns<Linha[]>();
  // 416: a página pedida passou do fim.
  if (error && error.code !== "PGRST103") throw new Error(error.message);
  const total = count ?? 0;
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const link = (mudar: Record<string, string>) => {
    const p = new URLSearchParams({ busca, situacao, ...mudar });
    for (const [k, v] of [...p]) if (!v || (k === "pagina" && v === "1")) p.delete(k);
    return `/cotacoes${p.size ? `?${p}` : ""}`;
  };

  return (
    <>
      <Cabecalho titulo="Histórico e propostas" sub="Todas as cotações já geradas, da mais nova para a mais antiga." />
      <section className="cartao">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <form className="relative grow basis-64" role="search">
            <label htmlFor="busca" className="sr-only">Buscar por cliente ou número</label>
            <input
              id="busca" name="busca" type="search" defaultValue={busca} className="entrada pl-10!"
              placeholder="Cliente ou número da cotação"
            />
            <Search size={17} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-fraco" />
            {situacao && <input type="hidden" name="situacao" value={situacao} />}
            <button type="submit" className="sr-only">Buscar</button>
          </form>
          <nav aria-label="Situação" className="flex flex-wrap gap-2">
            {FILTROS.map((f) => (
              <Link
                key={f.valor} href={link({ situacao: f.valor, pagina: "1" })}
                aria-current={situacao === f.valor ? "true" : undefined}
                className={`inline-flex min-h-[40px] items-center rounded-campo border px-4 ${
                  situacao === f.valor
                    ? "border-tinta bg-tinta font-semibold text-papel"
                    : "border-contorno font-semibold hover:bg-fundo"
                }`}
              >
                {f.nome}
              </Link>
            ))}
          </nav>
        </div>

        <p className="mb-2 text-texto">{FILTROS.find((f) => f.valor === situacao)?.dica}</p>

        {data?.length ? (
          <table className="tabela tabela--fichas">
            <thead>
              <tr>
                <th>Número</th><th>Cliente e veículo</th>
                {pessoa.papel === "admin" && <th className="max-xl:hidden">Quem atende</th>}
                <th>Gerada em</th><th className="numero">Mensalidade</th><th>Situação</th>
                <th><span className="sr-only">Abrir</span></th>
              </tr>
            </thead>
            <tbody>
              {data.map((c) => (
                <tr key={c.id}>
                  <td data-rotulo="Número">
                    <Link href={`/cotacoes/${c.id}`} className="elo numeros font-bold">{numeroCotacao(c.numero)}</Link>
                  </td>
                  <td className="inteira max-sm:order-first">
                    <span className="digitado font-medium">{c.negociacoes.cliente_nome}</span>
                    <span className="digitado text-[13px] text-fraco">{c.negociacoes.marca} {c.negociacoes.modelo}</span>
                    {pessoa.papel === "admin" && c.perfis && (
                      // No tablet não sobra largura para mais uma coluna.
                      <span className="xl:hidden max-[720px]:hidden"><span className="digitado text-[13px] text-texto">Com {c.perfis.nome}</span></span>
                    )}
                  </td>
                  {pessoa.papel === "admin" && <td data-rotulo="Quem atende" className="min-[721px]:max-xl:hidden"><span className="digitado">{c.perfis?.nome}</span></td>}
                  <td data-rotulo="Gerada em"><Quando instante={c.criada_em} /></td>
                  <td data-rotulo="Mensalidade" className="numero">
                    {c.status !== "ok" ? "Sem plano" : valor(c) !== null ? <Dinheiro centavos={valor(c)!} className="font-bold" /> : <span className="text-texto max-xl:whitespace-normal">Plano a escolher</span>}
                  </td>
                  <td data-rotulo="Situação"><Situacao c={c} hoje={hoje} /></td>
                  <td className="numero inteira">
                    <LinkBotao href={`/cotacoes/${c.id}`} className="botao--claro botao--baixo">
                      Abrir<span className="sr-only"> a cotação {numeroCotacao(c.numero)}</span>
                    </LinkBotao>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Vazio titulo={busca || situacao ? "Nada com esse filtro" : "Nenhuma cotação ainda"}>
            {busca || situacao
              ? <Link href="/cotacoes" className="elo">Ver todas</Link>
              : <Link href="/negociacoes/nova" className="elo">Começar uma negociação</Link>}
          </Vazio>
        )}

        {paginas > 1 && (
          <nav aria-label="Páginas" className="mt-4 flex items-center justify-between gap-3 border-t border-linha pt-4">
            {pagina > 1 ? <LinkBotao className="botao--claro" href={link({ pagina: String(pagina - 1) })}>Anteriores</LinkBotao> : <span />}
            <span className="text-fraco">Página {pagina} de {paginas}</span>
            {pagina < paginas ? <LinkBotao className="botao--claro" href={link({ pagina: String(pagina + 1) })}>Próximas</LinkBotao> : <span />}
          </nav>
        )}
      </section>
    </>
  );
}

type Linha = {
  id: string; numero: number; criada_em: string; valida_ate: string; status: string;
  motivo: string | null; plano_escolhido: string | null; mensalidade_centavos: number | null;
  negociacoes: {
    id: string; cliente_nome: string; marca: string; modelo: string;
    venda_cotacao_id: string | null; venda_mensalidade_centavos: number | null;
  };
  perfis: { nome: string } | null;
  proposta_visitas: { total: number } | null;
};

const vendida = (c: Linha) => c.negociacoes.venda_cotacao_id === c.id;
const valor = (c: Linha) => (vendida(c) ? c.negociacoes.venda_mensalidade_centavos : c.mensalidade_centavos);

/** Dia em cima, hora embaixo: cabe na coluna sem quebrar no meio. */
function Quando({ instante }: { instante: string }) {
  const [dia, hora] = dataHoraBr(instante).split(" às ");
  return <span className="numeros whitespace-nowrap">{dia}<span className="block text-[13px] text-fraco max-sm:inline"> {hora}</span></span>;
}

function Situacao({ c, hoje }: { c: Linha; hoje: string }) {
  if (vendida(c)) return <span className="etiqueta etiqueta--certo">Vendida</span>;
  if (c.status !== "ok") return <span className="etiqueta etiqueta--perigo">{NOME_MOTIVO[c.motivo ?? ""] ?? "Fora da tabela"}</span>;
  if (c.valida_ate < hoje) return <span className="etiqueta max-xl:whitespace-normal!">Venceu em {dataBr(c.valida_ate)}</span>;
  if (c.valida_ate === hoje) return <span className="etiqueta etiqueta--atencao">Vence hoje</span>;
  if (c.proposta_visitas) return <span className="etiqueta etiqueta--faixa">Cliente abriu</span>;
  return <span className="etiqueta">Vale até {dataBr(c.valida_ate).slice(0, 5)}</span>;
}
