import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { LinkBotao } from "@/componentes/interativos";
import { Cabecalho, Vazio } from "@/componentes/basicos";
import { ETAPAS, hojeEmBrasilia, soDigitos, type Etapa } from "@/lib/formatos";
import { bancoDaSessao } from "@/servidor/banco";
import { exigirPessoa } from "@/servidor/sessao";
import { FiltroDeVendas } from "./filtro";
import { Quadro, type Cartao } from "./quadro";

export const metadata: Metadata = { title: "Funil" };
const POR_COLUNA = 40;
/** Depois disso a coluna fica comprida demais para rolar: a busca acha mais rápido. */
const MAXIMO_POR_COLUNA = 400;
const ORDENS = [
  { valor: "", nome: "Mais recentes" },
  { valor: "paradas", nome: "Mais paradas" },
];

export default async function Funil({ searchParams }: PageProps<"/negociacoes">) {
  const pessoa = await exigirPessoa();
  const banco = await bancoDaSessao();
  const pedido = await searchParams;
  const texto = (campo: string) => (typeof pedido[campo] === "string" ? pedido[campo].trim() : "");
  const filtro = pessoa.papel === "admin" && z.uuid().safeParse(texto("vendas")).success ? texto("vendas") : "";
  const busca = texto("busca").slice(0, 80);
  const ordem = texto("ordem") === "paradas" ? "paradas" : "";
  const quantas = (etapa: Etapa) =>
    Math.min(MAXIMO_POR_COLUNA, Math.max(POR_COLUNA, Number.parseInt(texto(etapa), 10) || 0));
  const link = (mudar: Record<string, string>) => {
    const p = new URLSearchParams({ vendas: filtro, busca, ordem });
    for (const e of ETAPAS) if (quantas(e) > POR_COLUNA) p.set(e, String(quantas(e)));
    for (const [k, v] of Object.entries(mudar)) p.set(k, v);
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    return `/negociacoes${p.size ? `?${p}` : ""}`;
  };

  const coluna = (etapa: Etapa) => {
    let consulta = banco
      .from("negociacoes")
      .select(
        "id, origem, cliente_nome, marca, modelo, etapa_desde, motivo_perda, venda_mensalidade_centavos, " +
          "perfis(nome), cotacoes!cotacoes_negociacao_id_fkey(numero, status, valida_ate, mensalidade_centavos, proposta_visitas(total)), " +
          // A proposta com plano que vence por último: diz até que etapa a ficha pode ir.
          "com_plano:cotacoes!cotacoes_negociacao_id_fkey(valida_ate)",
        { count: "exact" },
      )
      .eq("etapa", etapa)
      .order(ordem ? "etapa_desde" : "atualizada_em", { ascending: Boolean(ordem) })
      .order("numero", { referencedTable: "cotacoes", ascending: false })
      .limit(1, { referencedTable: "cotacoes" })
      .eq("com_plano.status", "ok")
      .order("valida_ate", { referencedTable: "com_plano", ascending: false })
      .limit(1, { referencedTable: "com_plano" })
      .limit(quantas(etapa));
    if (filtro) consulta = consulta.eq("vendedor_id", filtro);
    if (busca) {
      // Telefone compara só os dígitos; nome vai com os curingas escapados. Nada da busca entra na sintaxe do filtro.
      consulta = /^[\d\s()+-]+$/.test(busca) && soDigitos(busca)
        ? consulta.like("cliente_celular", `%${soDigitos(busca)}%`)
        : consulta.ilike("cliente_nome", `%${busca.replace(/[\\%_]/g, "\\$&")}%`);
    }
    return consulta.returns<Cartao[]>();
  };
  const [colunas, equipe] = await Promise.all([
    Promise.all(ETAPAS.map(coluna)),
    pessoa.papel === "admin"
      ? banco.from("perfis").select("id, nome").order("nome").then((r) => r.data ?? [])
      : [],
  ]);
  const erro = colunas.find((c) => c.error)?.error;
  if (erro) throw new Error(erro.message);
  const total = colunas.reduce((soma, c) => soma + (c.count ?? 0), 0);

  return (
    <>
      <Cabecalho titulo="Funil" sub="Clique na ficha para abrir. Para mudar de etapa, use Mover ou arraste. Em vermelho, quem está há 3 dias ou mais na mesma etapa.">
        {pessoa.papel === "admin" && <FiltroDeVendas equipe={equipe} atual={filtro} />}
        <LinkBotao href="/negociacoes/nova">Nova negociação</LinkBotao>
      </Cabecalho>
      {(total > 0 || busca || filtro) && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <form className="relative grow basis-64 lg:max-w-[420px]" role="search">
            <label htmlFor="busca" className="sr-only">Buscar cliente por nome ou celular</label>
            <input
              id="busca" name="busca" type="search" defaultValue={busca} key={busca} className="entrada pl-10!"
              placeholder="Nome ou celular do cliente"
            />
            <Search size={17} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-fraco" />
            {filtro && <input type="hidden" name="vendas" value={filtro} />}
            {ordem && <input type="hidden" name="ordem" value={ordem} />}
            <button type="submit" className="sr-only">Buscar</button>
          </form>
          <nav aria-label="Ordem das fichas" className="flex flex-wrap gap-2">
            {ORDENS.map((o) => (
              <Link
                key={o.valor} href={link({ ordem: o.valor })} aria-current={ordem === o.valor ? "true" : undefined}
                className={`inline-flex min-h-[40px] items-center rounded-campo border px-4 font-semibold ${
                  ordem === o.valor ? "border-tinta bg-tinta text-papel" : "border-contorno bg-papel hover:bg-fundo"
                }`}
              >
                {o.nome}
              </Link>
            ))}
          </nav>
        </div>
      )}
      {total === 0 && (busca || filtro) ? (
        <div className="cartao">
          <Vazio titulo={busca ? `Nenhum cliente com "${busca}"` : "Nenhuma negociação dessa pessoa"}>
            <Link href="/negociacoes" className="elo">Ver o funil inteiro</Link>
          </Vazio>
        </div>
      ) : total === 0 ? (
        <div className="cartao">
          <Vazio titulo="Nenhuma negociação ainda">
            <p className="mb-4">Cadastre o cliente e o veículo para ver os planos e mandar a primeira proposta.</p>
            <LinkBotao href="/negociacoes/nova">Começar agora</LinkBotao>
          </Vazio>
        </div>
      ) : (
        <Quadro
          hoje={hojeEmBrasilia()} mostraVendas={pessoa.papel === "admin"} buscando={busca !== ""}
          colunas={ETAPAS.map((etapa, i) => ({
            etapa, total: colunas[i].count ?? 0, cartoes: colunas[i].data ?? [],
            mais: quantas(etapa) < MAXIMO_POR_COLUNA ? link({ [etapa]: String(quantas(etapa) + POR_COLUNA) }) : null,
          }))}
        />
      )}
    </>
  );
}
