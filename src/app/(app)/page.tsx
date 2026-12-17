import { ChevronRight, MessageCircle } from "lucide-react";
import Link from "next/link";
import { Cabecalho } from "@/componentes/basicos";
import { Colunas, Fita } from "@/componentes/graficos";
import { Copiar, LinkBotao } from "@/componentes/interativos";
import { Dinheiro, Impresso } from "@/componentes/papel";
import {
  NOME_ETAPA, celular, dataBr, diasEntre, haQuanto, hojeEmBrasilia, nomeDoVeiculo, numeroCotacao,
} from "@/lib/formatos";
import { emColunas, lerPeriodo, nomeDoIntervalo, type Periodo } from "@/lib/periodo";
import { bancoDaSessao } from "@/servidor/banco";
import { lerPainel, type PainelDeVendas } from "@/servidor/painel";
import { exigirPessoa } from "@/servidor/sessao";
import { chamarClienteDoSite, linkParaCotar } from "@/servidor/site";

type Resumo = {
  abertas: number; sem_cotacao: number; vendas_mes: number; vendas_hoje: number;
  perdidas_mes: number; mensalidades_mes: number; propostas_hoje: number; propostas_mes: number;
};
const ABERTAS = ["novo_lead", "cotacao", "em_negociacao"];

export default async function Inicio() {
  const pessoa = await exigirPessoa();
  const banco = await bancoDaSessao();
  const hoje = hojeEmBrasilia();

  const mes = lerPeriodo({}, hoje);
  const [resumoLido, doSite, leads, vistas, vencendo, painel] = await Promise.all([
    banco.rpc("resumo_do_inicio"),
    banco
      .from("negociacoes")
      .select("id, cliente_nome, cliente_celular, marca, modelo, criada_em, perfis(nome)", { count: "exact" })
      .eq("origem", "site").in("etapa", ["novo_lead", "cotacao"])
      .order("criada_em").limit(5),
    banco
      .from("negociacoes").select("id, cliente_nome, cliente_celular, marca, modelo, criada_em")
      .eq("etapa", "novo_lead").eq("origem", "vendedor").order("criada_em").limit(5),
    banco
      .from("proposta_visitas")
      .select("ultima_em, cotacoes!inner(numero, negociacao_id, negociacoes!cotacoes_negociacao_id_fkey!inner(id, cliente_nome, etapa))")
      .in("cotacoes.negociacoes.etapa", ABERTAS)
      .order("ultima_em", { ascending: false }).limit(5),
    banco
      .from("cotacoes")
      .select("id, numero, valida_ate, negociacoes!cotacoes_negociacao_id_fkey!inner(id, cliente_nome, etapa)")
      .eq("status", "ok").gte("valida_ate", hoje)
      .in("negociacoes.etapa", ABERTAS)
      .order("valida_ate").limit(5),
    pessoa.papel === "admin" ? lerPainel(banco, mes) : null,
  ]);
  const erro = resumoLido.error ?? doSite.error ?? leads.error ?? vistas.error ?? vencendo.error;
  if (erro) throw new Error(erro.message);
  const r = resumoLido.data as Resumo;

  const numeros = [
    { nome: "Negociações abertas", valor: r.abertas, dica: r.sem_cotacao ? `${r.sem_cotacao} ainda sem cotação` : "Todas já cotadas", href: "/negociacoes" },
    { nome: "Propostas de hoje", valor: r.propostas_hoje, dica: `${r.propostas_mes} no mês`, href: "/cotacoes" },
    { nome: "Vendas de hoje", valor: r.vendas_hoje, dica: `${r.vendas_mes} no mês`, href: pessoa.papel === "admin" ? "/vendas" : "/negociacoes" },
    { nome: "Mensalidades vendidas no mês", valor: <Dinheiro centavos={r.mensalidades_mes} grande />, dica: r.perdidas_mes ? `${r.perdidas_mes} ${r.perdidas_mes === 1 ? "negociação perdida" : "negociações perdidas"} no mês` : "Nenhuma perda no mês", href: "/negociacoes" },
  ];

  return (
    <>
      <Cabecalho
        titulo={`Olá, ${pessoa.nome.split(" ")[0]}`}
        sub={pessoa.papel === "admin" ? "O dia de toda a equipe." : "O seu dia de vendas."}
      >
        <Copiar texto={linkParaCotar(pessoa.codigo_do_link)}>Copiar meu link de cotação</Copiar>
        <LinkBotao href="/negociacoes/nova">Nova negociação</LinkBotao>
      </Cabecalho>

      {!!doSite.data?.length && (
        <section className="cartao mb-5 border-tinta!">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pb-3">
            <h2>Chegaram pelo site</h2>
            <span className="etiqueta etiqueta--faixa">
              {doSite.count === 1 ? "1 esperando contato" : `${doSite.count} esperando contato`}
            </span>
          </div>
          <ul className="picote pt-1">
            {doSite.data.map((n) => (
              <li key={n.id} className="flex items-center gap-3 border-t border-linha py-2 first:border-0">
                <Link href={`/negociacoes/${n.id}`} className="-mx-2 min-w-0 grow rounded-campo px-2 py-1 hover:bg-chao">
                  <span className="block truncate font-medium">{n.cliente_nome}</span>
                  <span className="block truncate text-[13px] text-fraco">
                    {nomeDoVeiculo(n)}{pessoa.papel === "admin" && n.perfis && `, com ${n.perfis.nome}`}
                  </span>
                </Link>
                <span className="flex-none text-[13px] text-fraco max-sm:hidden">
                  <Impresso>{haQuanto(n.criada_em, hoje)}</Impresso>
                </span>
                <a
                  className="botao botao--claro botao--baixo flex-none" target="_blank" rel="noreferrer"
                  href={chamarClienteDoSite(n, pessoa.nome)}
                >
                  <MessageCircle size={15} aria-hidden />
                  <span>Chamar<span className="max-sm:hidden"> no WhatsApp</span><span className="sr-only"> {n.cliente_nome}</span></span>
                </a>
              </li>
            ))}
          </ul>
          <p className="pt-2 text-[13px] text-fraco">
            Clique no nome para abrir. O cliente sai daqui quando você passa para {NOME_ETAPA.em_negociacao}.
            {(doSite.count ?? 0) > doSite.data.length && (
              <> Aqui estão os {doSite.data.length} mais antigos. <Link href="/negociacoes" className="elo">Ver todos no funil</Link></>
            )}
          </p>
        </section>
      )}

      <ul className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {numeros.map((n) => (
          <li key={n.nome}>
            <Link href={n.href} className="cartao flex h-full flex-col gap-1 hover:border-tinta max-sm:p-4!">
              <span className="miudo">{n.nome}</span>
              <span className="numeros mt-auto pt-1 text-[24px] font-bold leading-tight sm:text-[32px]">{n.valor}</span>
              <span className="text-[13px] text-fraco">{n.dica}</span>
            </Link>
          </li>
        ))}
      </ul>

      {painel && <MesDaEquipe painel={painel} mes={mes} hoje={hoje} />}

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <Lista titulo="Abriram a proposta" dica="Interesse quente: chame agora." vazio="Quando um cliente abrir o link, ele aparece aqui.">
          {vistas.data?.map((v) => (
            <Linha
              key={v.cotacoes.numero} href={`/negociacoes/${v.cotacoes.negociacoes.id}`}
              nome={v.cotacoes.negociacoes.cliente_nome}
              texto={<Impresso>{`Proposta nº ${numeroCotacao(v.cotacoes.numero)}`}</Impresso>}
              lado={haQuanto(v.ultima_em, hoje)}
            />
          ))}
        </Lista>
        <Lista titulo="Vencem primeiro" dica="Fale antes de o preço vencer." vazio="Nenhuma proposta aberta no prazo.">
          {vencendo.data?.map((c) => {
            const dias = diasEntre(hoje, c.valida_ate);
            return (
              <Linha
                key={c.id} href={`/negociacoes/${c.negociacoes.id}`}
                nome={c.negociacoes.cliente_nome}
                texto={<Impresso>{`Proposta nº ${numeroCotacao(c.numero)}`}</Impresso>}
                lado={dias === 0 ? "vence hoje" : dias === 1 ? "vence amanhã" : `até ${dataBr(c.valida_ate).slice(0, 5)}`}
                urgente={dias <= 1}
              />
            );
          })}
        </Lista>
        <Lista titulo="Esperando cotação" dica="Clique no nome para cotar." vazio="Nenhum cliente parado. Bom trabalho.">
          {leads.data?.map((n) => (
            <Linha
              key={n.id} href={`/negociacoes/${n.id}/cotar`} nome={n.cliente_nome}
              texto={nomeDoVeiculo(n)} lado={haQuanto(n.criada_em, hoje)}
              titulo={celular(n.cliente_celular)}
            />
          ))}
        </Lista>
      </div>
    </>
  );
}

/** O mês em duas olhadas, para quem administra. O resto está na tela Vendas. */
function MesDaEquipe({ painel: d, mes, hoje }: { painel: PainelDeVendas; mes: Periodo; hoje: string }) {
  const { pontos } = emColunas(d.dias, mes.de, mes.ate);
  const vendeu = d.equipe.filter((p) => p.vendas > 0).sort((a, b) => b.vendas - a.vendas).slice(0, 4);
  return (
    <section aria-label="Vendas do mês" className="cartao mb-5 grid gap-x-8 gap-y-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="flex flex-wrap items-center justify-between gap-3 lg:col-span-2">
        <div>
          <h2>Vendas do mês</h2>
          <p className="text-texto">
            <Impresso>{`${mes.nome}. ${d.agora.vendas === 1 ? "1 venda" : `${d.agora.vendas} vendas`}, contra ${d.antes.vendas} no mesmo pedaço do mês passado.`}</Impresso>
          </p>
        </div>
        <LinkBotao href="/vendas" className="botao--claro botao--baixo">Ver todos os gráficos</LinkBotao>
      </div>
      {d.agora.vendas === 0 ? (
        <p className="picote pt-3 text-fraco lg:col-span-2">Nenhuma venda ainda neste mês.</p>
      ) : (
        <>
          <Colunas
            medida="vendas" descricao="Vendas por dia deste mês. Use as setas para andar."
            pontos={pontos.map((p) => ({ valor: p.vendas, rotulo: nomeDoIntervalo(p.de, p.ate, hoje), curto: dataBr(p.de).slice(0, 5) }))}
          />
          <div>
            <h3>Quem mais vendeu</h3>
            <ul>
              {vendeu.map((p) => (
                <Fita
                  key={p.id} valor={p.vendas} parte={p.vendas / vendeu[0].vendas}
                  nome={<Link href={`/vendas?vendedor=${p.id}`} className="hover:underline">{p.nome}</Link>}
                />
              ))}
            </ul>
            {d.paradas > 0 && (
              <p className="picote mt-2 pt-3">
                <span className="etiqueta etiqueta--faixa numeros mr-1.5">{d.paradas}</span>
                {d.paradas === 1 ? "negociação parada" : "negociações paradas"} há 3 dias ou mais.{" "}
                <Link href="/vendas#paradas" className="elo">Cobrar</Link>
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function Lista({ titulo, dica, vazio, children }: { titulo: string; dica: string; vazio: string; children?: React.ReactNode[] }) {
  return (
    <section className="cartao">
      <h2>{titulo}</h2>
      <p className="pb-3 text-texto">{dica}</p>
      <div className="picote pt-1">
        {children?.length ? <ul className="-mx-2">{children}</ul> : <p className="py-3 text-fraco">{vazio}</p>}
      </div>
    </section>
  );
}

function Linha({ href, nome, texto, lado, urgente, titulo }: {
  href: string; nome: string; texto: React.ReactNode; lado: string; urgente?: boolean; titulo?: string;
}) {
  return (
    <li className="border-t border-linha first:border-0">
      <Link href={href} title={titulo} className="flex items-center justify-between gap-3 rounded-campo px-2 py-2.5 hover:bg-chao">
        <span className="min-w-0 grow">
          <span className="block truncate font-medium">{nome}</span>
          <span className="block truncate text-[13px] text-fraco">{texto}</span>
        </span>
        <span className={`flex-none text-[13px] ${urgente ? "font-bold text-perigo" : "text-fraco"}`}><Impresso>{lado}</Impresso></span>
        <ChevronRight size={16} aria-hidden className="-ml-1.5 flex-none text-fraco" />
      </Link>
    </li>
  );
}
