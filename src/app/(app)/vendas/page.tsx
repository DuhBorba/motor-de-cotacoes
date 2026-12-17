import { ArrowDown, ArrowUp, ChevronRight, MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Cabecalho } from "@/componentes/basicos";
import { Colunas, Fita, Ritmo } from "@/componentes/graficos";
import { LinkBotao } from "@/componentes/interativos";
import { Dinheiro, Impresso, Linha, Recibo } from "@/componentes/papel";
import {
  ESTADOS, NOME_ETAPA, dataBr, haQuanto, hojeEmBrasilia, linkWhatsApp, nomeDoVeiculo,
} from "@/lib/formatos";
import {
  acumular, emColunas, escrever, leituraDoCaminho, lerPeriodo, nomeDoIntervalo, type Medida, type Periodo,
} from "@/lib/periodo";
import { somarDias } from "@/motor";
import { bancoDaSessao } from "@/servidor/banco";
import { lerPainel, type PainelDeVendas } from "@/servidor/painel";
import { exigirAdmin } from "@/servidor/sessao";
import { Painel, type Busca } from "./painel";

export const metadata: Metadata = { title: "Vendas" };

const TIPOS = [{ id: "carro", nome: "Carros" }, { id: "moto", nome: "Motos" }, { id: "caminhao", nome: "Caminhões" }];
const ORIGENS = [{ id: "site", nome: "Cliente do site" }, { id: "vendedor", nome: "Cliente do vendedor" }];
const diaMes = (data: string) => dataBr(data).slice(0, 5);
const primeiroNome = (nome: string) => nome.split(" ")[0];

export default async function Vendas({ searchParams }: PageProps<"/vendas">) {
  const pessoa = await exigirAdmin();
  const banco = await bancoDaSessao();
  const cru = await searchParams;
  const hoje = hojeEmBrasilia();
  const periodo = lerPeriodo(cru, hoje);

  const [equipe, bases] = await Promise.all([
    banco.from("perfis").select("id, nome").order("nome").then((r) => r.data ?? []),
    banco.from("bases").select("id, nome").order("nome").then((r) => r.data ?? []),
  ]);
  const opcoes = { vendedor: equipe, base: bases, tipo: TIPOS, origem: ORIGENS };
  // Só entra o que está na lista: o resto do endereço é ignorado.
  const escolhas = Object.fromEntries(
    Object.entries(opcoes).flatMap(([nome, lista]) => {
      const valor = cru[nome];
      return typeof valor === "string" && lista.some((o) => o.id === valor) ? [[nome, valor]] : [];
    }),
  ) as Pick<Busca, keyof typeof opcoes>;
  const medida: Medida = cru.medida === "valor" ? "mensalidades" : "vendas";
  const busca: Busca = {
    ...escolhas,
    ...(medida === "mensalidades" && { medida: "valor" }),
    ...(periodo.chave !== "mes" && { periodo: periodo.chave }),
    ...(periodo.chave === "datas" && { de: periodo.de, ate: periodo.ate }),
  };
  const d = await lerPainel(banco, periodo, escolhas);
  const { passo, pontos } = emColunas(d.dias, periodo.de, periodo.ate);
  // Com um dia ou dois não há desenho: a lista do que vendeu diz mais.
  const temGrafico = pontos.length > 2 && d.agora.vendas > 0;
  const temAntes = d.antes.vendas > 0;
  const temRitmo = pontos.length > 2 && (temGrafico || temAntes);
  const comFiltro = (parte: Busca) => `/vendas?${new URLSearchParams({ ...busca, ...parte })}`;

  return (
    <>
      <Cabecalho titulo="Vendas" sub="Quanto a equipe vendeu, quem vendeu e onde o cliente para." />
      <Painel periodo={{ chave: periodo.chave, de: periodo.de, ate: periodo.ate }} busca={busca} hoje={hoje} opcoes={opcoes}>
        <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-6">
          <Fechamento d={d} periodo={periodo} />
          {temGrafico ? (
            <Quadro
              titulo={medida === "vendas" ? `Vendas por ${passo}` : `Mensalidades vendidas por ${passo}`}
              sub={frasedoMelhor(pontos, medida, passo, hoje)}
            >
              <Colunas
                medida={medida}
                descricao={`Gráfico de colunas, por ${passo}. Use as setas para andar.`}
                pontos={pontos.map((p) => ({
                  valor: p[medida], rotulo: nomeDoIntervalo(p.de, p.ate, hoje),
                  curto: passo === "mês" ? nomeDoIntervalo(p.de, p.de, hoje).split(" de ")[1].slice(0, 3) : diaMes(p.de),
                }))}
              />
              <EmTabela
                cabeca={[passo === "dia" ? "Dia" : passo === "semana" ? "Semana" : "Mês", "Vendas", "Mensalidades"]}
                linhas={pontos.filter((p) => p.vendas > 0).map((p) => [
                  nomeDoIntervalo(p.de, p.ate, hoje), p.vendas, <Dinheiro key="d" centavos={p.mensalidades} />,
                ])}
              />
            </Quadro>
          ) : <UltimasVendas d={d} hoje={hoje} />}
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-2">
          {temRitmo && (
            <Quadro
              titulo={temAntes ? "Estamos na frente do período anterior?" : "O total, somado dia a dia"}
              sub={fraseDoRitmo(d, medida)}
            >
              <Ritmo
                medida={medida} nomes={{ agora: periodo.nome, antes: periodo.nomeAntes }}
                agora={acumular(d.dias, periodo.de, periodo.ate, medida)}
                antes={temAntes ? acumular(d.dias_antes, periodo.antesDe, periodo.antesAte, medida) : null}
                dias={acumular([], periodo.de, periodo.ate, medida).map((_, i) => {
                  const dia = somarDias(periodo.de, i);
                  return { rotulo: nomeDoIntervalo(dia, dia, hoje), curto: diaMes(dia) };
                })}
                descricao="Gráfico de linha com o total somado dia a dia. Use as setas para andar."
              />
            </Quadro>
          )}
          <Quadro titulo="O caminho do cliente" sub={leituraDoCaminho(d.caminho)}>
            <CaminhoDoCliente d={d} />
          </Quadro>
          {!temRitmo && <div className="grid gap-4"><Perdas d={d} /><Origens d={d} /></div>}
        </div>

        <Equipe d={d} medida={medida} filtrar={(id) => comFiltro({ vendedor: id })} escolhido={escolhas.vendedor} />

        <div className="grid items-start gap-4 lg:grid-cols-2">
          <div className="grid gap-4">
            <Paradas d={d} eu={pessoa.nome} hoje={hoje} />
            {temRitmo && <Origens d={d} />}
            {temGrafico && <UltimasVendas d={d} hoje={hoje} />}
          </div>
          <div className="grid gap-4">
            {temRitmo && <Perdas d={d} />}
            <Ranking titulo="Planos mais vendidos" medida={medida} itens={d.planos} />
            <Ranking
              titulo="Onde estamos vendendo" medida={medida}
              itens={d.estados.map((e) => ({ ...e, nome: ESTADOS[e.uf ?? ""] ?? "Sem estado" }))}
            />
          </div>
        </div>
      </Painel>
    </>
  );
}

// ---------------------------------------------------------------------------
// Frases: cada gráfico diz em palavras o que mostra.
// ---------------------------------------------------------------------------
function frasedoMelhor(pontos: ReturnType<typeof emColunas>["pontos"], medida: Medida, passo: string, hoje: string) {
  const melhor = pontos.reduce((a, b) => (b[medida] > a[medida] ? b : a));
  const qual = passo === "dia" ? "Melhor dia" : passo === "semana" ? "Melhor semana" : "Melhor mês";
  return `${qual}: ${nomeDoIntervalo(melhor.de, melhor.ate, hoje)}, com ${contar(melhor.vendas, "venda", "vendas")}.`;
}

function fraseDoRitmo(d: PainelDeVendas, medida: Medida) {
  const falta = d.agora[medida] - d.antes[medida];
  if (d.antes.vendas === 0) return "Não houve venda no período anterior para comparar.";
  if (d.agora.vendas === 0) return `Ainda não: ${contar(d.antes.vendas, "venda", "vendas")} antes, e nenhuma agora.`;
  if (falta === 0) return "Empatado com o período anterior.";
  const quanto = medida === "vendas" ? contar(Math.abs(falta), "venda", "vendas") : escrever(Math.abs(falta), medida);
  return falta > 0 ? `Sim: ${quanto} na frente.` : `Ainda não: ${quanto} atrás.`;
}

const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

// ---------------------------------------------------------------------------
// Peças
// ---------------------------------------------------------------------------
function Quadro({ titulo, sub, id, children }: { titulo: string; sub?: string; id?: string; children: ReactNode }) {
  return (
    <section id={id} className="cartao flex scroll-mt-16 flex-col" aria-label={titulo}>
      <h2>{titulo}</h2>
      {sub && <p className="mb-3 mt-0.5 text-texto"><Impresso>{sub}</Impresso></p>}
      {children}
    </section>
  );
}

const Nada = ({ children }: { children: ReactNode }) => <p className="picote mt-3 pt-3 text-fraco">{children}</p>;

function EmTabela({ cabeca, linhas }: { cabeca: [string, string, string]; linhas: [ReactNode, number, ReactNode][] }) {
  if (linhas.length === 0) return null;
  return (
    <details className="mt-3">
      <summary className="elo inline-block text-sm">Ver os números</summary>
      <table className="tabela mt-2">
        <thead><tr>{cabeca.map((c, i) => <th key={c} className={i ? "numero" : ""}>{c}</th>)}</tr></thead>
        <tbody>
          {linhas.map(([nome, vendas, valor], i) => (
            <tr key={i}>
              <td className="py-1.5!">{typeof nome === "string" ? <Impresso>{nome}</Impresso> : nome}</td>
              <td className="numero numeros py-1.5!">{vendas}</td>
              <td className="numero py-1.5!">{valor}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/** Como o fechamento de um caixa: o que entrou no período, e a diferença para o anterior. */
function Fechamento({ d, periodo }: { d: PainelDeVendas; periodo: Periodo }) {
  const { agora, antes } = d;
  const diferenca = agora.mensalidades - antes.mensalidades;
  const comparavel = antes.mensalidades > 0;
  const decididas = agora.vendas + agora.perdidas;
  return (
    <section aria-label="Fechamento do período">
      <Recibo>
        <div className="mb-3 text-center">
          <h2 className="text-[19px]">Fechamento</h2>
          <p className="text-[13px] text-fraco"><Impresso>{periodo.nome}</Impresso></p>
        </div>
        <div className="picote py-3 text-center">
          <p className="miudo">Mensalidades vendidas</p>
          <Dinheiro centavos={agora.mensalidades} grande className="text-[34px]" />
          <p className={`mt-1.5 flex items-center justify-center gap-1 text-[13px] ${!comparavel || diferenca === 0 ? "text-fraco" : diferenca > 0 ? "text-certo" : "text-perigo"}`}>
            {comparavel && diferenca > 0 && <ArrowUp size={14} aria-hidden />}
            {comparavel && diferenca < 0 && <ArrowDown size={14} aria-hidden />}
            <span><Impresso>{
              agora.mensalidades === 0 && !comparavel ? "Nem agora, nem antes"
                : diferenca === 0 ? "Igual ao período anterior"
                : !comparavel ? "Antes não houve venda"
                  : `${Math.round((Math.abs(diferenca) / antes.mensalidades) * 100)}% ${diferenca > 0 ? "a mais" : "a menos"} que antes`
            }</Impresso></span>
          </p>
        </div>
        <dl className="conta picote pt-2">
          <Linha nome="Vendas"><span className="numeros font-bold">{agora.vendas}</span> <span className="text-[13px] text-fraco">antes <span className="numeros">{antes.vendas}</span></span></Linha>
          <Linha nome="Média por venda">{agora.vendas ? <Dinheiro centavos={Math.round(agora.mensalidades / agora.vendas)} /> : "Sem venda"}</Linha>
          <Linha nome="Adesões"><Dinheiro centavos={agora.adesoes} /></Linha>
          <Linha nome="Perdidas"><span className="numeros font-bold">{agora.perdidas}</span> <span className="text-[13px] text-fraco">antes <span className="numeros">{antes.perdidas}</span></span></Linha>
          <Linha nome="Fecham">{decididas ? <Impresso>{`${Math.round((10 * agora.vendas) / decididas)} de cada 10`}</Impresso> : "Sem decisão"}</Linha>
        </dl>
        <p className="dica picote mt-2 pt-2">
          <Impresso>{`Antes é ${periodo.nomeAntes}. Fecham conta só quem já decidiu: venda ou perdida.`}</Impresso>
        </p>
      </Recibo>
    </section>
  );
}

function CaminhoDoCliente({ d }: { d: PainelDeVendas }) {
  const c = d.caminho;
  if (c.chegaram === 0) return null;
  const passos = [
    ["Chegaram", c.chegaram], ["Receberam a proposta", c.receberam],
    ["Abriram a proposta", c.abriram], ["Fecharam", c.fecharam],
  ] as const;
  return (
    <>
      <ul>
        {passos.map(([nome, n], i) => (
          <Fita
            key={nome} nome={nome} parte={n / c.chegaram} destaque={i === passos.length - 1}
            valor={<>{n}{i > 0 && <span className="ml-2 font-normal text-fraco">{Math.round((100 * n) / c.chegaram)}%</span>}</>}
          />
        ))}
      </ul>
      <p className="dica picote mt-2 pt-2">
        Conta quem chegou no período. Quem chegou há pouco ainda pode fechar.
        {c.fecharam > c.abriram && " Tem cliente que fecha na conversa, sem abrir o link."}
      </p>
    </>
  );
}

function Equipe({ d, medida, filtrar, escolhido }: {
  d: PainelDeVendas; medida: Medida; filtrar: (id: string) => string; escolhido?: string;
}) {
  // A ordem segue o que os gráficos mostram: quem vendeu mais, ou quem vendeu mais caro.
  const equipe = [...d.equipe].sort((a, b) => b[medida] - a[medida] || b.mensalidades - a.mensalidades);
  const maior = Math.max(1, equipe[0]?.[medida] ?? 0);
  const melhor = equipe[0]?.vendas > 0 ? equipe[0] : undefined;
  const empate = melhor && equipe[1]?.[medida] === melhor[medida];
  return (
    <Quadro
      titulo="Quem vendeu"
      sub={
        melhor && !escolhido && !empate
          ? `${melhor.nome} está na frente, com ${medida === "vendas" ? contar(melhor.vendas, "venda", "vendas") : `${escrever(melhor.mensalidades, medida)} por mês`}.`
          : undefined
      }
    >
      {equipe.length === 0 ? <Nada>Ninguém tem negociação com esses filtros.</Nada> : (
        <table className="tabela tabela--fichas">
          <thead>
            <tr>
              <th>Pessoa</th><th className="w-[30%]">{medida === "vendas" ? "Vendas" : "Mensalidades"}</th>
              <th className="numero">{medida === "vendas" ? "Mensalidades" : "Vendas"}</th>
              <th className="numero">Fecham</th><th className="numero">Em aberto</th><th className="numero">Paradas</th>
            </tr>
          </thead>
          <tbody>
            {equipe.map((p) => {
              const decididas = p.vendas + p.perdidas;
              return (
                <tr key={p.id}>
                  <td className="inteira">
                    <span className="digitado">
                      {escolhido ? <b>{p.nome}</b> : <Link href={filtrar(p.id)} scroll={false} className="elo">{p.nome}</Link>}
                    </span>
                  </td>
                  <td className="inteira" data-rotulo={medida === "vendas" ? "Vendas" : "Mensalidades"}>
                    <span className="flex items-center gap-3">
                      <span className="fita mt-0! grow" aria-hidden><i style={{ width: `${(p[medida] / maior) * 100}%` }} /></span>
                      <span className="numeros min-w-[2ch] flex-none text-right font-bold">{escrever(p[medida], medida)}</span>
                    </span>
                  </td>
                  <td className="numero" data-rotulo={medida === "vendas" ? "Mensalidades" : "Vendas"}>
                    {medida === "vendas" ? <Dinheiro centavos={p.mensalidades} /> : <span className="numeros">{p.vendas}</span>}
                  </td>
                  <td className="numero max-xl:whitespace-normal!" data-rotulo="Fecham">
                    {decididas ? <Impresso>{`${Math.round((10 * p.vendas) / decididas)} de cada 10`}</Impresso> : <span className="text-fraco">Sem decisão</span>}
                  </td>
                  <td className="numero" data-rotulo="Em aberto"><Link href={`/negociacoes?vendas=${p.id}`} className="elo numeros" title={`Ver no funil as de ${p.nome}`}>{p.abertas}</Link></td>
                  <td className="numero" data-rotulo="Paradas">
                    {p.paradas > 0 ? <span className="etiqueta etiqueta--faixa numeros">{p.paradas}</span> : <span className="numeros text-fraco">0</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Quadro>
  );
}

/** A lista do dia: quem cobrar, com a mensagem pronta. Não depende do período. */
function Paradas({ d, eu, hoje }: { d: PainelDeVendas; eu: string; hoje: string }) {
  return (
    <Quadro
      titulo="Paradas para cobrar" id="paradas"
      sub={d.paradas === 0 ? undefined : `${d.paradas} de ${d.abertas} em aberto, sem novidade há 3 dias ou mais.`}
    >
      {d.paradas === 0 ? <Nada>Nada parado. Toda negociação aberta teve novidade nos últimos 3 dias.</Nada> : (
        <>
          <ul className="picote pt-1">
            {d.mais_paradas.map((n) => (
              <li key={n.id} className="flex items-center gap-3 border-t border-linha py-2 first:border-0">
                <Link href={`/negociacoes/${n.id}`} className="-mx-2 min-w-0 grow rounded-campo px-2 py-1 hover:bg-chao">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate font-medium">{n.cliente_nome}</span>
                    <span className="flex-none text-[13px] font-semibold text-perigo"><Impresso>{haQuanto(n.mexida_em, hoje)}</Impresso></span>
                  </span>
                  <span className="block truncate text-[13px] text-fraco">{NOME_ETAPA[n.etapa]}, com {n.vendedor}</span>
                  <span className="block truncate text-[13px] text-fraco">{nomeDoVeiculo(n)}</span>
                </Link>
                {n.whatsapp && n.vendedor !== eu && (
                  <a
                    className="botao botao--claro botao--baixo flex-none" target="_blank" rel="noreferrer"
                    href={linkWhatsApp(n.whatsapp, `Oi, ${primeiroNome(n.vendedor)}! A negociação de ${n.cliente_nome} está em ${NOME_ETAPA[n.etapa]}, sem novidade ${haQuanto(n.mexida_em, hoje)}. Consegue falar com o cliente hoje?`)}
                  >
                    <MessageCircle size={15} aria-hidden />
                    <span>Cobrar<span className="sr-only"> {n.vendedor} sobre {n.cliente_nome}</span></span>
                  </a>
                )}
              </li>
            ))}
          </ul>
          <p className="dica pt-2">As mais antigas primeiro. Cobrar abre o WhatsApp do vendedor, com a mensagem pronta.</p>
        </>
      )}
    </Quadro>
  );
}

function Perdas({ d }: { d: PainelDeVendas }) {
  const maior = d.motivos[0]?.total ?? 0;
  return (
    <Quadro titulo="Por que o cliente não fechou" sub={maior ? `${contar(d.agora.perdidas, "negociação perdida", "negociações perdidas")} no período.` : undefined}>
      {maior === 0 ? <Nada>Nenhuma negociação perdida nesse período.</Nada> : (
        <ul>{d.motivos.map((m) => <Fita key={m.motivo} nome={m.motivo} valor={m.total} parte={m.total / maior} />)}</ul>
      )}
    </Quadro>
  );
}

function Origens({ d }: { d: PainelDeVendas }) {
  return (
    <Quadro titulo="De onde o cliente veio" sub="Quem chegou no período, e quantos já fecharam.">
      {d.origens.length === 0 ? <Nada>Ninguém chegou nesse período.</Nada> : (
        <ul>
          {d.origens.map((o) => (
            <Fita
              key={o.origem} nome={o.origem === "site" ? "Cotou sozinho no site" : "Cadastrado pelo vendedor"}
              valor={o.chegaram} parte={o.chegaram / d.caminho.chegaram}
              dica={o.fecharam === 0 ? "Nenhum fechou ainda" : <Impresso>{`${o.fecharam} já ${o.fecharam === 1 ? "fechou" : "fecharam"}`}</Impresso>}
            />
          ))}
        </ul>
      )}
    </Quadro>
  );
}

function Ranking({ titulo, itens, medida }: {
  titulo: string; medida: Medida; itens: { nome: string; vendas: number; mensalidades: number }[];
}) {
  const ordenados = [...itens].sort((a, b) => b[medida] - a[medida]);
  const visiveis = ordenados.slice(0, 6);
  const resto = ordenados.slice(6);
  return (
    <Quadro titulo={titulo}>
      {visiveis.length === 0 ? <Nada>Nenhuma venda nesse período.</Nada> : (
        <ul className="mt-1">
          {visiveis.map((i) => (
            <Fita
              key={i.nome} nome={i.nome} valor={escrever(i[medida], medida)} parte={i[medida] / ordenados[0][medida]}
              dica={<Impresso>{medida === "vendas" ? `${escrever(i.mensalidades, "mensalidades")} por mês` : contar(i.vendas, "venda", "vendas")}</Impresso>}
            />
          ))}
          {resto.length > 0 && <li className="dica pt-1">E mais {contar(resto.length, "outro", "outros")}, com {contar(resto.reduce((s, i) => s + i.vendas, 0), "venda", "vendas")}.</li>}
        </ul>
      )}
    </Quadro>
  );
}

function UltimasVendas({ d, hoje }: { d: PainelDeVendas; hoje: string }) {
  return (
    <Quadro titulo="Últimas vendas">
      {d.ultimas.length === 0 ? (
        <Nada>Nenhuma venda nesse período. <LinkBotao href="/negociacoes" className="botao--claro botao--baixo ml-2">Abrir o funil</LinkBotao></Nada>
      ) : (
        <ul className="picote -mx-2 mt-3 pt-1">
          {d.ultimas.map((v) => (
            <li key={v.id} className="border-t border-linha first:border-0">
              <Link href={`/negociacoes/${v.id}`} className="flex items-center gap-3 rounded-campo px-2 py-2.5 hover:bg-chao">
                <span className="min-w-0 grow">
                  <span className="block truncate font-medium">{v.cliente_nome}</span>
                  <span className="block truncate text-[13px] text-fraco">Plano {v.plano}, com {v.vendedor}</span>
                  <span className="block truncate text-[13px] text-fraco">{nomeDoVeiculo(v)}</span>
                </span>
                <span className="flex-none text-right">
                  <Dinheiro centavos={v.mensalidade} className="font-bold" />
                  <span className="block text-[13px] text-fraco"><Impresso>{haQuanto(v.etapa_desde, hoje)}</Impresso></span>
                </span>
                <ChevronRight size={16} aria-hidden className="-ml-1 flex-none text-fraco" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Quadro>
  );
}
