"use client";

import { Plus, X } from "lucide-react";
import { useState, useTransition, type FormEvent } from "react";
import { Aviso } from "@/componentes/basicos";
import { BotaoEnviar, CampoReais } from "@/componentes/interativos";
import { reais } from "@/lib/formatos";
import type { Faixa } from "@/motor";
import { salvarFaixas } from "../../acoes";

type Categoria = { id: string; nome: string; tipo_veiculo: string };
type Plano = { id: string; nome: string; tipo_veiculo: string };
/** Faixa em edição: os campos podem ficar vazios até salvar. */
type Linha = {
  chave: string;
  de: number | null;
  ate: number | null;
  adesao: number | null;
  tipo: "fixa" | "percentual";
  participacao: number | null;
  pct: string;
  rastreador: boolean;
  mensalidades: Record<string, number | null>;
};

const paraLinha = (f: Faixa): Linha => ({
  chave: `f${f.fipe_de_centavos}`,
  de: f.fipe_de_centavos,
  ate: f.fipe_ate_centavos,
  adesao: f.adesao_centavos,
  tipo: f.participacao.tipo,
  participacao: f.participacao.tipo === "fixa" ? f.participacao.centavos : null,
  pct:
    f.participacao.tipo === "percentual"
      ? String(f.participacao.bps / 100).replace(".", ",")
      : "7",
  rastreador: f.cobra_rastreador,
  mensalidades: Object.fromEntries(
    Object.entries(f.mensalidades).map(([plano, valor]) => [plano, valor ?? null]),
  ),
});

/** "7" ou "7,5" -> bps. */
const lerPct = (texto: string) =>
  /^\d{1,3}([.,]\d{1,2})?$/.test(texto.trim())
    ? Math.round(Number(texto.trim().replace(",", ".")) * 100)
    : null;

export function Faixas({
  tabela, faixas, categorias, planos, adesaoPadrao,
}: {
  tabela: string;
  faixas: Faixa[];
  categorias: Categoria[];
  planos: Plano[];
  adesaoPadrao: number;
}) {
  const quantas = (id: string) => faixas.filter((f) => f.categoria === id).length;
  // A ordem é decidida ao abrir, para os botões não pularem de lugar ao salvar.
  const [ordem] = useState(() =>
    [...categorias].sort((a, b) => quantas(b.id) - quantas(a.id)).map((c) => c.id),
  );
  const [atual, setAtual] = useState(ordem[0] ?? "");
  const categoria = categorias.find((c) => c.id === atual);
  if (!categoria) return null;
  return (
    <section className="cartao grid gap-4">
      <div>
        <h2>Faixas de valor FIPE</h2>
        <p className="max-w-[80ch] text-texto">
          Cada linha é uma faixa: o veículo que vale entre o começo e o fim dela paga a mensalidade dessa
          linha. O fim da última faixa é o teto, e acima dele não há preço.
        </p>
      </div>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Categoria">
        {ordem.map((id) => (
          <label key={id} className="pilula">
            <input
              type="radio" name="categoria" checked={id === atual} onChange={() => setAtual(id)}
            />
            <span>
              {categorias.find((c) => c.id === id)?.nome}
              <span className="numeros opacity-70">{quantas(id)}</span>
            </span>
          </label>
        ))}
      </div>
      <Editor
        key={categoria.id} tabela={tabela} categoria={categoria.id} adesaoPadrao={adesaoPadrao}
        faixas={faixas.filter((f) => f.categoria === categoria.id)}
        planos={planos.filter((p) => p.tipo_veiculo === categoria.tipo_veiculo)}
      />
    </section>
  );
}

function Editor({
  tabela, categoria, faixas, planos, adesaoPadrao,
}: {
  tabela: string;
  categoria: string;
  faixas: Faixa[];
  planos: Plano[];
  adesaoPadrao: number;
}) {
  const [linhas, setLinhas] = useState(() => faixas.map(paraLinha));
  const [situacao, setSituacao] = useState<{ ok: boolean; texto: string } | null>(null);
  const [mudou, setMudou] = useState(false);
  const [salvando, salvar] = useTransition();

  const mudar = (chave: string, parte: Partial<Linha>) => {
    setMudou(true);
    setLinhas((antes) => antes.map((l) => (l.chave === chave ? { ...l, ...parte } : l)));
  };
  const incluir = () => {
    setMudou(true);
    const ultima = linhas.at(-1);
    setLinhas([
      ...linhas,
      {
        chave: crypto.randomUUID(),
        de: ultima?.ate != null ? ultima.ate + 1 : 0,
        ate: null, adesao: null, rastreador: false, mensalidades: {},
        tipo: ultima?.tipo ?? "percentual",
        participacao: ultima?.participacao ?? null,
        pct: ultima?.pct ?? "7",
      },
    ]);
  };

  // Buraco entre faixas o banco aceita, mas deixa veículo sem preço: avisa.
  const ordenadas = [...linhas].sort((a, b) => (a.de ?? 0) - (b.de ?? 0));
  const buraco = ordenadas.find((l, i) => {
    const fimDaAnterior = ordenadas[i - 1]?.ate;
    return l.de !== null && fimDaAnterior != null && l.de > fimDaAnterior + 1;
  });

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    setSituacao(null);
    const prontas: Parameters<typeof salvarFaixas>[0]["faixas"] = [];
    for (const l of ordenadas) {
      const bps = lerPct(l.pct);
      const participacao =
        l.tipo === "fixa"
          ? l.participacao !== null && { tipo: "fixa" as const, centavos: l.participacao }
          : bps !== null && { tipo: "percentual" as const, bps };
      if (l.de === null || l.ate === null || !participacao) {
        setSituacao({
          ok: false,
          texto: "Complete o começo, o fim e a participação de todas as faixas.",
        });
        return;
      }
      prontas.push({
        fipe_de_centavos: l.de,
        fipe_ate_centavos: l.ate,
        adesao_centavos: l.adesao,
        cobra_rastreador: l.rastreador,
        participacao,
        mensalidades: Object.fromEntries(
          Object.entries(l.mensalidades).filter((m): m is [string, number] => m[1] !== null),
        ),
      });
    }
    salvar(async () => {
      const r = await salvarFaixas({ tabela, categoria, faixas: prontas });
      if (r.ok) setMudou(false);
      setSituacao(r.ok ? { ok: true, texto: "Faixas salvas." } : { ok: false, texto: r.erro });
    });
  };

  return (
    <form onSubmit={enviar} className="grid gap-4">
      {linhas.length === 0 ? (
        <p className="text-fraco">
          Sem faixas, todo veículo dessa categoria sai como fora da tabela.
        </p>
      ) : (
        <div className="relative -mx-[22px] overflow-x-auto px-[22px]">
          <table className="tabela min-w-[900px]">
            <thead>
              <tr className="[&>th]:px-1.5">
                <th>FIPE de (R$)</th>
                <th>Até (R$)</th>
                {planos.map((p) => <th key={p.id}>{p.nome} (R$)</th>)}
                <th>Participação</th>
                <th>Adesão (R$)</th>
                <th>Rastreador</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {linhas.map((l, i) => {
                const nome = `faixa ${i + 1}`;
                return (
                  <tr key={l.chave} className="[&>td]:px-1.5 [&>td]:py-1.5">
                    <td className="min-w-[126px]">
                      <CampoReais
                        id={`de-${l.chave}`} aria-label={`Começo da ${nome}`} baixa semPrefixo valor={l.de}
                        aoMudar={(de) => mudar(l.chave, { de })}
                      />
                    </td>
                    <td className="min-w-[126px]">
                      <CampoReais
                        id={`ate-${l.chave}`} aria-label={`Fim da ${nome}`} baixa semPrefixo valor={l.ate}
                        aoMudar={(ate) => mudar(l.chave, { ate })}
                      />
                    </td>
                    {planos.map((p) => (
                      <td key={p.id} className="min-w-[112px]">
                        <CampoReais
                          id={`m-${l.chave}-${p.id}`} aria-label={`${p.nome} na ${nome}`} baixa semPrefixo vazio
                          placeholder="não tem" valor={l.mensalidades[p.id] ?? null}
                          aoMudar={(v) =>
                            mudar(l.chave, { mensalidades: { ...l.mensalidades, [p.id]: v } })
                          }
                        />
                      </td>
                    ))}
                    <td className="min-w-[200px]">
                      <div className="flex gap-1.5">
                        <select
                          aria-label={`Tipo de participação da ${nome}`} value={l.tipo}
                          className="entrada entrada--baixa w-[88px]! flex-none pr-7!"
                          onChange={(e) =>
                            mudar(l.chave, { tipo: e.target.value as Linha["tipo"] })
                          }
                        >
                          <option value="percentual">%</option>
                          <option value="fixa">Fixa</option>
                        </select>
                        {l.tipo === "fixa" ? (
                          <div className="grow">
                            <CampoReais
                              id={`p-${l.chave}`} aria-label={`Participação da ${nome}`} baixa semPrefixo
                              valor={l.participacao}
                              aoMudar={(participacao) => mudar(l.chave, { participacao })}
                            />
                          </div>
                        ) : (
                          <input
                            aria-label={`Percentual da ${nome}`} inputMode="decimal"
                            className="entrada entrada--baixa" value={l.pct}
                            onChange={(e) => mudar(l.chave, { pct: e.target.value })}
                          />
                        )}
                      </div>
                    </td>
                    <td className="min-w-[112px]">
                      <CampoReais
                        id={`a-${l.chave}`} aria-label={`Adesão da ${nome}`} baixa semPrefixo vazio
                        placeholder={reais(adesaoPadrao).slice(3)} valor={l.adesao}
                        aoMudar={(adesao) => mudar(l.chave, { adesao })}
                      />
                    </td>
                    <td className="text-center">
                      <input
                        type="checkbox" aria-label={`Exige rastreador na ${nome}`}
                        checked={l.rastreador}
                        onChange={(e) => mudar(l.chave, { rastreador: e.target.checked })}
                      />
                    </td>
                    <td>
                      <button
                        type="button" className="botao-icone"
                        onClick={() => {
                          setMudou(true);
                          setLinhas(linhas.filter((x) => x !== l));
                        }}
                      >
                        <X size={17} aria-hidden />
                        <span className="sr-only">Tirar a {nome}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {buraco && (
        <Aviso>
          Há um espaço sem faixa antes de {reais(buraco.de ?? 0)}. Veículo com valor nesse espaço
          fica sem preço.
        </Aviso>
      )}
      {situacao && <Aviso tipo={situacao.ok ? "certo" : "perigo"}>{situacao.texto}</Aviso>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" className="botao botao--claro" onClick={incluir}>
          <Plus size={17} aria-hidden /> Incluir faixa
        </button>
        <BotaoEnviar enviando={salvando} disabled={!mudou} title={mudou ? undefined : "Nada mudou ainda"}>Salvar faixas</BotaoEnviar>
      </div>
      <p className="dica">
        Mensalidade em branco: o plano não aparece nessa faixa. Adesão em branco: usa a padrão.
      </p>
    </form>
  );
}
