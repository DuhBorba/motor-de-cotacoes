"use client";

import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { useState, useTransition } from "react";
import { Aviso } from "@/componentes/basicos";
import { BotaoEnviar, CampoReais } from "@/componentes/interativos";
import { salvarComposicao } from "../../acoes";

type Servico = { servico: string; detalhe: string };
type Adicional = { adicional: string; preco_centavos: number };
type Regional = { id: string; nome: string; servicos: Servico[]; adicionais: Adicional[] };
type Catalogo = {
  servicos: { id: string; nome: string }[];
  adicionais: { id: string; nome: string; preco_centavos: number }[];
};

export function Composicao({
  plano, regionais, ...catalogo
}: Catalogo & { plano: string; regionais: Regional[] }) {
  const [atual, setAtual] = useState(regionais[0]?.id ?? "");
  const regional = regionais.find((r) => r.id === atual) ?? regionais[0];
  if (!regional) {
    return (
      <section className="cartao">
        <Aviso>Esse plano não atende nenhuma regional. Marque uma em Dados do plano e salve.</Aviso>
      </section>
    );
  }
  return (
    <section className="cartao grid gap-4">
      <h2>O que inclui em cada regional</h2>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Regional">
        {regionais.map((r) => (
          <label key={r.id} className="pilula">
            <input
              type="radio" name="regional" checked={r.id === regional.id}
              onChange={() => setAtual(r.id)}
            />
            <span>{r.nome}</span>
          </label>
        ))}
      </div>
      <Editor
        key={regional.id} plano={plano} regional={regional}
        outras={regionais.filter((r) => r.id !== regional.id)} {...catalogo}
      />
    </section>
  );
}

function Editor({
  plano, regional, outras, servicos, adicionais,
}: Catalogo & { plano: string; regional: Regional; outras: Regional[] }) {
  const [s, setS] = useState(regional.servicos);
  const [a, setA] = useState(regional.adicionais);
  const [todas, setTodas] = useState(false);
  const [situacao, setSituacao] = useState<{ ok: boolean; texto: string } | null>(null);
  const [salvando, salvar] = useTransition();
  const nomeServico = new Map(servicos.map((x) => [x.id, x.nome]));
  const nomeAdicional = new Map(adicionais.map((x) => [x.id, x.nome]));
  const mudou =
    JSON.stringify([s, a]) !== JSON.stringify([regional.servicos, regional.adicionais]);

  const mover = (i: number, passo: number) => {
    const novo = [...s];
    [novo[i], novo[i + passo]] = [novo[i + passo], novo[i]];
    setS(novo);
  };

  return (
    <form
      className="grid gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        setSituacao(null);
        salvar(async () => {
          const r = await salvarComposicao({
            plano, servicos: s, adicionais: a,
            regionais: todas ? [regional.id, ...outras.map((o) => o.id)] : [regional.id],
          });
          if (!r.ok) return setSituacao({ ok: false, texto: r.erro });
          setTodas(false);
          setSituacao({
            ok: true,
            texto: todas ? "Salvo em todas as regionais." : `Salvo na regional ${regional.nome}.`,
          });
        });
      }}
    >
      <div>
        <h3 className="mb-1">{s.length} serviços, na ordem da proposta</h3>
        <p className="dica mb-2">É nesta ordem que o cliente lê na proposta. O detalhe aparece embaixo do nome, por exemplo &quot;até 400 km&quot;.</p>
        <ol>
          {s.map((item, i) => {
            const nome = nomeServico.get(item.servico);
            return (
              <li
                key={item.servico}
                className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 border-t border-linha py-2 sm:grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,12rem)_auto]"
              >
                <span aria-hidden className="numeros text-[14px] text-fraco">{i + 1}</span>
                <span>{nome}</span>
                <input
                  aria-label={`Detalhe de ${nome}`} placeholder="Detalhe (opcional)"
                  className="entrada entrada--baixa max-sm:order-last max-sm:col-[2/-1]" maxLength={160}
                  value={item.detalhe} title={item.detalhe || undefined}
                  onChange={(e) =>
                    setS(s.map((x) => (x === item ? { ...x, detalhe: e.target.value } : x)))
                  }
                />
                <span className="flex">
                  <button
                    type="button" className="botao-icone" disabled={i === 0}
                    onClick={() => mover(i, -1)}
                  >
                    <ArrowUp size={17} aria-hidden />
                    <span className="sr-only">Subir {nome}</span>
                  </button>
                  <button
                    type="button" className="botao-icone" disabled={i === s.length - 1}
                    onClick={() => mover(i, 1)}
                  >
                    <ArrowDown size={17} aria-hidden />
                    <span className="sr-only">Descer {nome}</span>
                  </button>
                  <button
                    type="button" className="botao-icone"
                    onClick={() => setS(s.filter((x) => x !== item))}
                  >
                    <X size={17} aria-hidden />
                    <span className="sr-only">Tirar {nome}</span>
                  </button>
                </span>
              </li>
            );
          })}
        </ol>
        <Incluir
          rotulo="Incluir serviço"
          opcoes={servicos.filter((x) => !s.some((y) => y.servico === x.id))}
          aoIncluir={(id) => setS([...s, { servico: id, detalhe: "" }])}
        />
      </div>

      <div>
        <h3 className="mb-1">Adicionais que oferece</h3>
        <p className="dica mb-2">O cliente escolhe se quer, e o preço soma na mensalidade.</p>
        <ul>
          {a.map((item) => {
            const nome = nomeAdicional.get(item.adicional);
            return (
              <li key={item.adicional} className="flex items-center gap-2 border-t border-linha py-2">
                <span className="grow">{nome}</span>
                <div className="w-32 flex-none">
                  <CampoReais
                    id={`preco-${item.adicional}`} baixa valor={item.preco_centavos}
                    aria-label={`Preço de ${nome}`}
                    aoMudar={(v) =>
                      v !== null &&
                      setA(a.map((x) => (x === item ? { ...x, preco_centavos: v } : x)))
                    }
                  />
                </div>
                <button
                  type="button" className="botao-icone flex-none"
                  onClick={() => setA(a.filter((x) => x !== item))}
                >
                  <X size={17} aria-hidden />
                  <span className="sr-only">Tirar {nome}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <Incluir
          rotulo="Incluir adicional"
          opcoes={adicionais.filter((x) => !a.some((y) => y.adicional === x.id))}
          aoIncluir={(id) =>
            setA([
              ...a,
              {
                adicional: id,
                preco_centavos: adicionais.find((x) => x.id === id)?.preco_centavos ?? 0,
              },
            ])
          }
        />
      </div>

      {situacao && <Aviso tipo={situacao.ok ? "certo" : "perigo"}>{situacao.texto}</Aviso>}
      <div className="flex flex-wrap items-center justify-end gap-4">
        {outras.length > 0 && (
          <label className="mr-auto flex items-center gap-2.5">
            <input type="checkbox" checked={todas} onChange={(e) => setTodas(e.target.checked)} />
            Copiar também para {outras.map((o) => o.nome).join(", ")}
          </label>
        )}
        <BotaoEnviar enviando={salvando} disabled={!mudou && !todas} title={!mudou && !todas ? "Nada mudou ainda" : undefined}>Salvar composição</BotaoEnviar>
      </div>
    </form>
  );
}

function Incluir({
  rotulo, opcoes, aoIncluir,
}: {
  rotulo: string;
  opcoes: { id: string; nome: string }[];
  aoIncluir: (id: string) => void;
}) {
  if (opcoes.length === 0) return null;
  return (
    <div className="relative mt-1 flex items-center border-t border-linha pt-3">
      <Plus size={17} aria-hidden className="pointer-events-none absolute left-3 text-texto" />
      <select
        aria-label={rotulo} className="entrada entrada--baixa pl-9!" value=""
        onChange={(e) => e.target.value && aoIncluir(e.target.value)}
      >
        <option value="">{rotulo}</option>
        {opcoes.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
      </select>
    </div>
  );
}
