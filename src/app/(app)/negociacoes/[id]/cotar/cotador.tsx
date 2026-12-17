"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Aviso, Campo } from "@/componentes/basicos";
import { Comparacao } from "@/componentes/comparacao";
import { BotaoEnviar, CampoReais } from "@/componentes/interativos";
import { Conta, Dinheiro, Impresso, Linha, Recibo } from "@/componentes/papel";
import { dataBr, foraDaTabela, porcento, reais } from "@/lib/formatos";
import {
  CUPONS, cotar, type Catalogo, type EntradaCotacao, type PlanoCotado, type ResultadoOk,
} from "@/motor";
import { gerarCotacao } from "./acoes";

type Veiculo = Pick<
  EntradaCotacao,
  "tipo" | "marca" | "modelo" | "uf" | "ano_modelo" | "valor_fipe_centavos"
>;
type Cupom = (typeof CUPONS)[number] | null;

export function Cotador({
  negociacao, editar, catalogo, hoje, base: basePropria, escolheBase, vendida, veiculo, caso,
}: {
  negociacao: string;
  editar: string;
  catalogo: Catalogo;
  hoje: string;
  base: string;
  escolheBase: boolean;
  vendida: boolean;
  veiculo: Veiculo;
  /** Caso da Conferência sendo repetido: a tela já abre com as escolhas dele. */
  caso?: Pick<EntradaCotacao, "data" | "base" | "plano" | "adicionais" | "adesoes" | "cupom_pct">;
}) {
  const roteador = useRouter();
  const [data, setData] = useState(caso?.data ?? hoje);
  const [base, setBase] = useState(caso?.base ?? basePropria);
  const [plano, setPlano] = useState<string | null>(caso?.plano ?? null);
  const [adicionais, setAdicionais] = useState(() => soPreenchidos(caso?.adicionais));
  const [adesoes, setAdesoes] = useState(() => soPreenchidos(caso?.adesoes));
  const [cupom, setCupom] = useState<Cupom>(CUPONS.find((c) => c === caso?.cupom_pct) ?? null);
  // Uma chave por cotação: dois cliques gravam uma só. Depois de gravar, troca.
  const [chave, setChave] = useState(() => crypto.randomUUID());
  const [erro, setErro] = useState<string | null>(null);
  const [gerando, gerar] = useTransition();

  // A conta roda aqui para responder na hora. O servidor refaz tudo antes de gravar.
  const r = useMemo(
    () => cotar(catalogo, { ...veiculo, data, base, plano, adicionais, adesoes, cupom_pct: cupom }),
    [catalogo, veiculo, data, base, plano, adicionais, adesoes, cupom],
  );

  const enviar = () => {
    setErro(null);
    gerar(async () => {
      const resposta = await gerarCotacao({
        negociacao, chave, data, base, plano, adicionais, adesoes, cupom_pct: cupom,
        visto:
          r.status === "ok"
            ? Object.fromEntries(r.planos.map((p) => [p.plano, p.mensalidade_final_centavos]))
            : {},
      });
      if (!resposta.ok) return setErro(resposta.erro);
      setChave(crypto.randomUUID());
      roteador.push(`/cotacoes/${resposta.id}?nova=1`);
    });
  };

  const marcar = (idPlano: string, adicional: string, sim: boolean) =>
    setAdicionais((antes) => {
      const atuais = antes[idPlano] ?? [];
      return {
        ...antes,
        [idPlano]: sim ? [...atuais, adicional] : atuais.filter((a) => a !== adicional),
      };
    });

  const futuro = data > hoje;
  const escolhido = r.status === "ok" ? r.planos.find((p) => p.selecionado) : undefined;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-6">
      <div className="grid gap-4">
        {vendida && (
          <Aviso>
            Essa negociação já virou venda. Para cotar de novo, mude a etapa dela primeiro.
          </Aviso>
        )}

        {r.status === "erro" && (
          <Aviso tipo="perigo">
            <p className="font-bold">{r.mensagem}</p>
            {r.codigo === "adicionais_conflitantes" ? (
              <button type="button" className="elo mt-1" onClick={() => setAdicionais({})}>
                Desmarcar os adicionais
              </button>
            ) : (
              <Link href={editar} className="elo mt-1 inline-block">Corrigir os dados do veículo</Link>
            )}
          </Aviso>
        )}

        {r.status === "fora_da_tabela" && (
          <section className="cartao grid gap-3">
            <span className="etiqueta etiqueta--perigo justify-self-start">
              {foraDaTabela(r.motivo)}
            </span>
            <h2 className="text-[20px]">{r.mensagem}</h2>
            <p className="max-w-[60ch] text-texto">
              {r.motivo === "acima_do_teto" && r.teto_centavos !== null
                ? `O teto é de ${reais(r.teto_centavos)} e esse veículo vale ${reais(veiculo.valor_fipe_centavos)}. Não existe cotar pelo teto.`
                : "Se a marca, o modelo ou o ano estiverem errados, corrija e cote de novo."}
            </p>
            <p className="max-w-[60ch] text-texto">
              Não é erro: a tabela não tem preço para esse veículo. Grave assim mesmo, para ficar
              registrado que o cliente procurou.
            </p>
            <Link href={editar} className="elo justify-self-start">Corrigir os dados do veículo</Link>
          </section>
        )}

        {r.status === "ok" && (
          <>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <fieldset className="flex flex-wrap items-center gap-2">
                <legend className="sr-only">Cupom de desconto na mensalidade</legend>
                <span className="miudo mr-1 max-sm:w-full" aria-hidden>Cupom</span>
                {([null, ...CUPONS] as Cupom[]).map((c) => (
                  <label key={c ?? 0} className="pilula">
                    <input
                      type="radio" name="cupom" checked={cupom === c} onChange={() => setCupom(c)}
                    />
                    <span className={c ? "numeros" : ""}>{c ? `${c}%` : "Sem cupom"}</span>
                  </label>
                ))}
              </fieldset>
              <p className="dica">Vale na mensalidade de todos os planos. Não muda a adesão.</p>
            </div>
            <PorQueFaltaPlano catalogo={catalogo} tipo={veiculo.tipo} r={r} />
            <div
              role="radiogroup" aria-label="Plano"
              className={`grid items-start gap-4 ${r.planos.length > 1 ? "md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2" : ""}`}
            >
              {r.planos.map((p) => (
                <CartaoDoPlano
                  key={p.plano} plano={p} lista={r.planos.length === 1}
                  adesao={adesoes[p.plano] ?? null}
                  aoEscolher={() => setPlano(p.plano)}
                  aoMarcar={(a, sim) => marcar(p.plano, a, sim)}
                  aoCombinar={(valor) =>
                    setAdesoes((antes) => {
                      const depois = { ...antes };
                      if (valor === null) delete depois[p.plano];
                      else depois[p.plano] = valor;
                      return depois;
                    })
                  }
                />
              ))}
            </div>
            {r.planos.length > 1 && <section className="cartao"><Comparacao planos={r.planos} /></section>}
          </>
        )}
      </div>

      <aside className="grid gap-4 lg:sticky lg:top-5">
        <section aria-label="Resumo" className="grid gap-3">
          <Recibo>
            <div className="mb-3 text-center">
              <h2 className="text-[19px]">{escolhido ? `Plano ${escolhido.nome}` : "Resumo"}</h2>
              <p className="miudo">Via do vendedor</p>
            </div>
            {r.status === "ok" ? (
              <Resumo r={r} plano={escolhido} />
            ) : (
              <p className="picote pt-3 text-texto">{r.status === "erro" ? "Falta corrigir um dado para calcular." : "Sem preço: nenhum plano atende esse veículo nessa data."}</p>
            )}
          </Recibo>
          {erro && <Aviso tipo="perigo">{erro}</Aviso>}
          {futuro && <Aviso>Data no futuro: dá para simular, mas não para gerar.</Aviso>}
          <BotaoEnviar
            type="button" onClick={enviar} enviando={gerando} className="relative min-h-[52px]!"
            disabled={r.status === "erro" || vendida || futuro}
          >
            {r.status === "fora_da_tabela" ? "Gravar fora da tabela" : "Gerar cotação"}
          </BotaoEnviar>
          <p className="dica">
            {r.status === "ok"
              ? "Depois de gerada, a cotação não muda. Para outro valor, gere uma nova."
              : "Fica no histórico, com o motivo."}
          </p>
        </section>

        <section className="cartao grid gap-3">
          <Campo
            id="data" rotulo="Data da cotação"
            dica={
              r.status !== "erro"
                ? `Usa a ${nomeDaTabela(catalogo, r.tabela)}. Proposta válida até ${dataBr(r.valida_ate)}.`
                : "Define qual tabela de preços vale."
            }
          >
            <input
              id="data" type="date" className="entrada" value={data} required
              onChange={(e) => e.target.value && setData(e.target.value)}
            />
          </Campo>
          {data < hoje && (
            <button type="button" className="elo justify-self-start text-sm" onClick={() => setData(hoje)}>
              Voltar para hoje
            </button>
          )}
          {escolheBase && (
            <Campo id="base" rotulo="Base">
              <select id="base" className="entrada" value={base} onChange={(e) => setBase(e.target.value)}>
                {catalogo.bases.map((b) => <option key={b.id} value={b.id}>{b.nome}</option>)}
              </select>
            </Campo>
          )}
        </section>
      </aside>
    </div>
  );
}

const soPreenchidos = <T,>(de?: Record<string, T | null | undefined> | null) =>
  Object.fromEntries(Object.entries(de ?? {}).filter((par): par is [string, T] => par[1] != null));

const nomeDaTabela = (c: Catalogo, id: string) =>
  (c.tabelas.find((t) => t.id === id)?.nome ?? id).replace(/\s+—\s+/g, ", ");

const juntar = (nomes: string[]) => new Intl.ListFormat("pt-BR").format(nomes);

/** Caminhonete e importado só têm o Principal: sem a explicação, parece que o outro plano sumiu. */
function PorQueFaltaPlano({ catalogo, tipo, r }: { catalogo: Catalogo; tipo: string; r: ResultadoOk }) {
  // Plano do mesmo tipo é o que tem preço em alguma categoria dele: plano de moto não entra aqui.
  const doTipo = new Set(catalogo.categorias.filter((c) => c.tipo_veiculo === tipo).map((c) => c.id));
  const comPreco = new Set(
    catalogo.tabelas.flatMap((t) => t.faixas).filter((f) => doTipo.has(f.categoria)).flatMap((f) => Object.keys(f.mensalidades)),
  );
  const fora = catalogo.planos.filter((p) => comPreco.has(p.id) && !r.planos.some((x) => x.plano === p.id));
  if (fora.length === 0) return null;
  const categoria = catalogo.categorias.find((c) => c.id === r.categoria)?.nome ?? r.categoria;
  return (
    <p className="text-texto">
      Esse veículo é da categoria <b className="text-tinta">{categoria}</b>.{" "}
      {fora.length === 1 ? "O plano" : "Os planos"} {juntar(fora.map((p) => p.nome))}{" "}
      {fora.length === 1 ? "não tem" : "não têm"} preço para ele, por isso só{" "}
      {r.planos.length === 1 ? "aparece o plano" : "aparecem os planos"} {juntar(r.planos.map((p) => p.nome))}.
    </p>
  );
}

function Resumo({ r, plano }: { r: ResultadoOk; plano: PlanoCotado | undefined }) {
  const { valor_centavos, bps } = r.participacao;
  return (
    <>
      <div className="picote pt-2">
        {plano ? (
          <Conta plano={plano} cupom={r.cupom_pct} />
        ) : (
          <p className="pt-1 text-texto">
            {r.planos.length === 1
              ? "Só um plano atende esse veículo. Clique em Escolher para somar adicionais e ver a conta aqui."
              : "Escolha um plano para destacar na proposta. Se preferir, gere com todos e deixe o cliente decidir."}
          </p>
        )}
      </div>
      <dl className="conta picote mt-3 pt-2">
        <Linha nome="Adesão"><Dinheiro centavos={r.adesao_final_centavos} /></Linha>
        <Linha nome="Participação">
          <Dinheiro centavos={valor_centavos} />{" "}
          {bps !== null && bps > 0 && <span className="whitespace-nowrap">({porcento(bps)} da FIPE)</span>}
        </Linha>
        <Linha nome="Rastreador">{r.cobra_rastreador ? "Obrigatório" : "Não exige"}</Linha>
      </dl>
      <p className="dica mt-1">
        A adesão é paga uma vez, na entrada. A participação, só se houver um evento, como batida ou roubo.
      </p>
    </>
  );
}

function CartaoDoPlano({
  plano: p, lista, adesao, aoEscolher, aoMarcar, aoCombinar,
}: {
  plano: PlanoCotado;
  /** Com um plano só, os serviços ficam no cartão. Com mais, quem mostra é a comparação. */
  lista: boolean;
  adesao: number | null;
  aoEscolher: () => void;
  aoMarcar: (adicional: string, sim: boolean) => void;
  aoCombinar: (centavos: number | null) => void;
}) {
  const cheio = p.mensalidade_original_centavos + p.adicionais_centavos;
  const conflitado = (a: PlanoCotado["adicionais"][number]) =>
    !a.marcado &&
    p.adicionais.some(
      (m) => m.marcado && (m.conflita_com.includes(a.adicional) || a.conflita_com.includes(m.adicional)),
    );

  return (
    <section
      aria-label={`Plano ${p.nome}`}
      className={`cartao grid content-start gap-4 overflow-hidden ${p.selecionado ? "border-tinta! pt-0! outline-1 outline-tinta" : ""}`}
    >
      {p.selecionado && <div className="pista -mx-[22px]" />}
      <header>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[22px]">{p.nome}</h2>
          {p.selecionado && <span className="etiqueta etiqueta--faixa">Escolhido</span>}
        </div>
        <p className="text-texto">{p.descricao}</p>
        <p className="mt-4 text-texto">
          <Dinheiro centavos={p.mensalidade_final_centavos} grande className="text-[38px] text-tinta" /> por mês
        </p>
        {p.mensalidade_final_centavos !== p.mensalidade_original_centavos && (
          <p className="mt-2 text-[13px] text-fraco">
            <Impresso>
              {`Tabela ${reais(p.mensalidade_original_centavos)}` +
                (p.adicionais_centavos > 0 ? `, mais ${reais(p.adicionais_centavos)} de adicionais` : "") +
                (cheio > p.mensalidade_final_centavos
                  ? `, menos ${reais(cheio - p.mensalidade_final_centavos)} do cupom`
                  : "")}
            </Impresso>
          </p>
        )}
      </header>

      <label className="pilula">
        <input type="radio" name="plano" checked={p.selecionado} onChange={aoEscolher} />
        <span>{p.selecionado ? "Plano escolhido" : `Escolher ${p.nome}`}</span>
      </label>

      {p.adicionais.length > 0 && (
        <fieldset className="picote pt-3">
          <legend className="sr-only">Adicionais</legend>
          <p className="miudo mb-1" aria-hidden>Adicionais</p>
          {p.adicionais.map((a) => (
            <label
              key={a.adicional}
              className="flex min-h-[42px] items-center gap-2.5 py-1 has-disabled:opacity-50"
              title={conflitado(a) ? "Não combina com outro adicional marcado" : undefined}
            >
              <input
                type="checkbox" checked={a.marcado} disabled={conflitado(a)}
                onChange={(e) => aoMarcar(a.adicional, e.target.checked)}
              />
              <span className="conta grow lg:text-[14px]">
                <span className="fio">{a.nome}</span>
                {a.preco_centavos === 0
                  ? <span className="flex-none text-texto">Sem custo</span>
                  : <Dinheiro centavos={a.preco_centavos} sinal="+ " className={a.marcado ? "font-bold" : ""} />}
              </span>
            </label>
          ))}
        </fieldset>
      )}

      <Campo
        id={`adesao-${p.plano}`} rotulo="Adesão combinada" className="picote pt-3"
        dica={`Na tabela: ${reais(p.adesao_original_centavos)}. Deixe em branco para usar esse valor.`}
      >
        <CampoReais
          id={`adesao-${p.plano}`} vazio valor={adesao} aoMudar={aoCombinar}
          placeholder={reais(p.adesao_original_centavos).slice(3)}
        />
      </Campo>

      {lista && (
        <div className="picote pt-3">
          <h3 className="mb-1"><span className="numeros">{p.servicos.length}</span> serviços incluídos</h3>
          <ul>
            {p.servicos.map((s) => (
              <li key={s.nome} className="flex items-start gap-2 py-1.5">
                <Check size={16} aria-hidden className="mt-0.5 flex-none" />
                <span className="grow">
                  {s.nome}
                  {s.detalhe && <span className="block text-[13px] text-fraco">{s.detalhe}</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
