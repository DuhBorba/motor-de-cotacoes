"use client";

import { Lock, Pencil, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import type { Resposta } from "@/servidor/banco";
import { ESTADOS, ZERO_KM, anoModelo, celular, reais, soDigitos } from "@/lib/formatos";
import {
  DadosDaNegociacao, errosDoFormulario, type ErrosDaNegociacao,
} from "@/lib/negociacao";
import { normalizar, type TipoVeiculo } from "@/motor";
import { Aviso, Campo } from "./basicos";
import { Combo, type Opcao } from "./combo";
import { consultar, useOpcoesDaFipe, type PrecoDaFipe } from "./fipe";
import { BotaoEnviar, CampoReais } from "./interativos";
import { Impresso, Linha, Recibo } from "./papel";

type Valores = Omit<DadosDaNegociacao, "ano_modelo" | "valor_fipe_centavos" | "tipo"> & {
  tipo: TipoVeiculo;
  ano_modelo: number | null;
  valor_fipe_centavos: number | null;
};
const VAZIO: Valores = {
  cliente_nome: "", cliente_celular: "", cliente_email: "", placa: "", tipo: "carro",
  marca: "", modelo: "", ano_modelo: null, valor_fipe_centavos: null, uf: "",
};
const TIPOS: { valor: TipoVeiculo; nome: string }[] = [
  { valor: "carro", nome: "Carro ou utilitário" },
  { valor: "moto", nome: "Moto" },
  { valor: "caminhao", nome: "Caminhão" },
];

const NOME_DO_CAMPO: Record<keyof DadosDaNegociacao, string> = {
  cliente_nome: "nome", cliente_celular: "celular", cliente_email: "e-mail", uf: "estado", placa: "placa",
  tipo: "tipo", marca: "marca", modelo: "modelo", ano_modelo: "ano", valor_fipe_centavos: "valor FIPE",
};
const juntar = (nomes: string[]) => new Intl.ListFormat("pt-BR").format(nomes);

export function FormularioDaNegociacao({
  inicial, aoSalvar, botao, depois,
}: {
  inicial?: Valores;
  /** Para onde ir depois de salvar. Sem isso, vai para a negociação. */
  depois?: (id: string) => string;
  aoSalvar: (dados: unknown) => Promise<Resposta<{ id: string }>>;
  botao: string;
}) {
  const roteador = useRouter();
  const [v, setV] = useState<Valores>(inicial ?? VAZIO);
  const [erros, setErros] = useState<ErrosDaNegociacao>({});
  const [falha, setFalha] = useState<string | null>(null);
  const [salvando, salvar] = useTransition();
  // Com o veículo já preenchido, abre no modo digitado, com os dados na mão.
  const [manual, setManual] = useState(Boolean(inicial?.marca));
  const [fipeCaiu, setFipeCaiu] = useState(false);
  const [marca, setMarca] = useState<Opcao | null>(null);
  const [modelo, setModelo] = useState<Opcao | null>(null);
  const [ano, setAno] = useState<Opcao | null>(null);
  const [daFipe, setDaFipe] = useState<PrecoDaFipe | null>(null);
  // O veículo continua o da FIPE, e só o valor passa a ser de quem digita.
  const [outroValor, setOutroValor] = useState(false);
  const [sugestoes, setSugestoes] = useState<{ marcas: string[]; modelos: string[] }>({
    marcas: [], modelos: [],
  });

  const mudar = (parte: Partial<Valores>) => {
    setV((antes) => ({ ...antes, ...parte }));
    setErros((antes) => {
      const depois = { ...antes };
      for (const campo of Object.keys(parte)) delete depois[campo as keyof ErrosDaNegociacao];
      return depois;
    });
  };
  const semFipe = () => {
    setFipeCaiu(true);
    setManual(true);
  };

  const naFipe = !manual;
  const marcas = useOpcoesDaFipe("/api/fipe", naFipe ? { tipo: v.tipo } : null, semFipe);
  const modelos = useOpcoesDaFipe(
    "/api/fipe", naFipe && marca ? { tipo: v.tipo, marca: marca.codigo } : null, semFipe,
  );
  const anos = useOpcoesDaFipe(
    "/api/fipe",
    naFipe && marca && modelo
      ? { tipo: v.tipo, marca: marca.codigo, modelo: modelo.codigo }
      : null,
    semFipe,
  );

  // Sugestões da nossa lista para quem digita à mão.
  const buscaModelos = manual && v.tipo !== "caminhao" ? v.marca.trim() : "";
  useEffect(() => {
    if (!manual || v.tipo === "caminhao") return;
    const espera = setTimeout(async () => {
      const [m, d] = await Promise.all([
        consultar<{ opcoes: string[] }>("/api/veiculos", { tipo: v.tipo }),
        buscaModelos
          ? consultar<{ opcoes: string[] }>("/api/veiculos", { tipo: v.tipo, marca: buscaModelos })
          : null,
      ]);
      setSugestoes({ marcas: m?.opcoes ?? [], modelos: d?.opcoes ?? [] });
    }, 300);
    return () => clearTimeout(espera);
  }, [manual, v.tipo, buscaModelos]);

  // A regra compara o nome exato da FIPE: quem digita "Chevrolet" precisa saber que lá é
  // "GM - Chevrolet", senão o carro sai como sem cobertura.
  const digitada = normalizar(v.marca);
  const parecidas =
    manual && v.tipo !== "caminhao" && digitada.length > 2 &&
    !sugestoes.marcas.some((m) => normalizar(m) === digitada)
      ? sugestoes.marcas.filter((m) => normalizar(m).includes(digitada)).slice(0, 3)
      : [];

  const limparVeiculo = { marca: "", modelo: "", ano_modelo: null, valor_fipe_centavos: null };
  const escolherAno = async (opcao: Opcao) => {
    if (!marca || !modelo) return;
    setAno(opcao);
    setDaFipe(null);
    setOutroValor(false);
    const anoLido = Number(opcao.codigo.split("-")[0]);
    mudar({ ano_modelo: anoLido, valor_fipe_centavos: null });
    const r = await consultar<{ preco: PrecoDaFipe }>("/api/fipe", { tipo: v.tipo, marca: marca.codigo, modelo: modelo.codigo, ano: opcao.codigo });
    if (!r) return semFipe();
    mudar({
      marca: r.preco.marca, modelo: r.preco.modelo, ano_modelo: r.preco.ano,
      valor_fipe_centavos: r.preco.valor_fipe_centavos,
    });
    setDaFipe(r.preco);
  };

  const estados = useMemo(
    () => Object.entries(ESTADOS).sort((a, b) => a[1].localeCompare(b[1], "pt-BR")),
    [],
  );

  // O que ainda segura o botão, dito antes do clique.
  const lidoAgora = DadosDaNegociacao.safeParse(v);
  const comErro = lidoAgora.success ? {} : errosDoFormulario(lidoAgora.error);
  const presos = (Object.keys(NOME_DO_CAMPO) as (keyof Valores)[]).filter((c) => comErro[c]);
  const vazios = presos.filter((c) => v[c] === "" || v[c] === null);
  const buscando = naFipe && ano !== null && daFipe === null;
  const faltam = vazios.filter((c) => c !== "valor_fipe_centavos" || manual || outroValor);
  const tortos = presos.filter((c) => !vazios.includes(c));
  const pendencia = [
    faltam.length > 0 && `Falta preencher: ${juntar(faltam.map((c) => NOME_DO_CAMPO[c]))}.`,
    tortos.length > 0 && `Confira: ${juntar(tortos.map((c) => NOME_DO_CAMPO[c]))}.`,
    buscando && "Buscando o valor FIPE.",
  ].filter(Boolean).join(" ");

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    setFalha(null);
    const lido = DadosDaNegociacao.safeParse(v);
    if (!lido.success) {
      const novos = errosDoFormulario(lido.error);
      setErros(novos);
      const primeiro = Object.keys(novos)[0];
      requestAnimationFrame(() => document.getElementById(primeiro)?.focus());
      return;
    }
    salvar(async () => {
      const r = await aoSalvar(v);
      if (!r.ok) return setFalha(r.erro);
      roteador.push(depois ? depois(r.id) : `/negociacoes/${r.id}`);
    });
  };

  const entrada = (campo: keyof Valores) => ({
    id: campo,
    className: "entrada",
    "aria-invalid": erros[campo] ? (true as const) : undefined,
    "aria-describedby": erros[campo] ? `${campo}-erro` : undefined,
  });

  return (
    <form onSubmit={enviar} noValidate className="grid items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr]">
      <div className="grid gap-4 lg:row-span-2">
        <fieldset className="cartao grid gap-4">
          <legend className="sr-only">Cliente</legend>
          <h2 aria-hidden>Cliente</h2>
          <Campo id="cliente_nome" rotulo="Nome" erro={erros.cliente_nome}>
            <input
              {...entrada("cliente_nome")} autoComplete="off" autoFocus={!inicial} maxLength={120}
              value={v.cliente_nome} onChange={(e) => mudar({ cliente_nome: e.target.value })}
            />
          </Campo>
          <Campo id="cliente_celular" rotulo="Celular com WhatsApp" erro={erros.cliente_celular}>
            <input
              {...entrada("cliente_celular")} type="tel" inputMode="numeric" autoComplete="off"
              placeholder="(11) 99999-9999" value={celular(v.cliente_celular)}
              onChange={(e) => mudar({ cliente_celular: soDigitos(e.target.value).slice(0, 11) })}
            />
          </Campo>
          <Campo id="cliente_email" rotulo="E-mail (opcional)" erro={erros.cliente_email}>
            <input
              {...entrada("cliente_email")} type="email" autoComplete="off"
              value={v.cliente_email} onChange={(e) => mudar({ cliente_email: e.target.value.trim() })}
            />
          </Campo>
        </fieldset>
        <FichaImpressa v={v} pronta={!pendencia} botao={botao} />
      </div>

      <fieldset className="cartao grid gap-4">
        <legend className="sr-only">Veículo</legend>
        <h2 aria-hidden>Veículo</h2>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Tipo do veículo">
          {TIPOS.map((t) => (
            <label key={t.valor} className="pilula">
              <input
                type="radio" name="tipo" checked={v.tipo === t.valor}
                onChange={() => {
                  mudar({ tipo: t.valor, ...limparVeiculo });
                  setMarca(null);
                  setModelo(null);
                  setAno(null);
                  setOutroValor(false);
                }}
              />
              <span>{t.nome}</span>
            </label>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="uf" rotulo="Estado onde circula" erro={erros.uf}>
            <select {...entrada("uf")} value={v.uf} onChange={(e) => mudar({ uf: e.target.value })}>
              <option value="">Escolha</option>
              {estados.map(([sigla, nome]) => <option key={sigla} value={sigla}>{nome}</option>)}
            </select>
          </Campo>
          <Campo id="placa" rotulo="Placa (opcional)" erro={erros.placa}>
            <input
              {...entrada("placa")} autoComplete="off" maxLength={8} placeholder="ABC1D23"
              value={v.placa} onChange={(e) => mudar({ placa: e.target.value.toUpperCase() })}
            />
          </Campo>
        </div>

        {fipeCaiu && (
          <Aviso>
            A FIPE não respondeu agora. Digite o veículo e o valor à mão, ou{" "}
            <button
              type="button" className="elo"
              onClick={() => {
                setFipeCaiu(false);
                setManual(false);
                setMarca(null);
                setModelo(null);
                setAno(null);
                setDaFipe(null);
                setOutroValor(false);
                mudar(limparVeiculo);
              }}
            >
              tente a FIPE de novo
            </button>.
          </Aviso>
        )}

        {manual ? (
          <>
            <Campo id="marca" rotulo="Marca" erro={erros.marca}>
              <input
                {...entrada("marca")} list="lista-marcas" autoComplete="off" maxLength={80}
                value={v.marca} onChange={(e) => mudar({ marca: e.target.value })}
              />
              <datalist id="lista-marcas">
                {v.tipo !== "caminhao" && sugestoes.marcas.map((m) => <option key={m} value={m} />)}
              </datalist>
              {parecidas.length > 0 && (
                <p className="dica mt-1.5" role="status">
                  Na FIPE o nome é{" "}
                  {parecidas.map((m, i) => (
                    <span key={m}>
                      {i > 0 && " ou "}
                      <button type="button" className="elo" onClick={() => mudar({ marca: m })}>{m}</button>
                    </span>
                  ))}
                  .
                </p>
              )}
            </Campo>
            <Campo
              id="modelo" rotulo="Modelo" erro={erros.modelo}
              dica="Escreva como aparece na tabela FIPE: é o nome que define a categoria."
            >
              <input
                {...entrada("modelo")} list="lista-modelos" autoComplete="off" maxLength={160}
                value={v.modelo} onChange={(e) => mudar({ modelo: e.target.value })}
              />
              <datalist id="lista-modelos">
                {v.tipo !== "caminhao" && sugestoes.modelos.map((m) => <option key={m} value={m} />)}
              </datalist>
            </Campo>
          </>
        ) : (
          <>
            <Campo id="marca" rotulo="Marca" erro={erros.marca}>
              <Combo
                id="marca" opcoes={marcas.opcoes} carregando={marcas.carregando} escolhida={marca}
                placeholder="Escreva para buscar"
                aoEscolher={(o) => {
                  setMarca(o);
                  setModelo(null);
                  setAno(null);
                  setOutroValor(false);
                  mudar({ ...limparVeiculo, marca: o.nome });
                }}
              />
            </Campo>
            <Campo id="modelo" rotulo="Modelo" erro={erros.modelo}>
              <Combo
                id="modelo" opcoes={modelos.opcoes} carregando={modelos.carregando} escolhida={modelo}
                desabilitado={!marca} placeholder={marca ? "Escreva para buscar" : "Escolha a marca primeiro"}
                aoEscolher={(o) => {
                  setModelo(o);
                  setAno(null);
                  setOutroValor(false);
                  mudar({ modelo: o.nome, ano_modelo: null, valor_fipe_centavos: null });
                }}
              />
            </Campo>
          </>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id="ano_modelo" rotulo="Ano do modelo" erro={erros.ano_modelo}>
            {manual ? (
              <input
                {...entrada("ano_modelo")} inputMode="numeric" autoComplete="off" placeholder="2022"
                value={v.ano_modelo === null ? "" : v.ano_modelo === ZERO_KM ? "0" : String(v.ano_modelo)}
                onChange={(e) => {
                  const d = soDigitos(e.target.value).slice(0, 4);
                  mudar({ ano_modelo: d === "" ? null : d === "0" ? ZERO_KM : Number(d) });
                }}
              />
            ) : (
              <Combo
                id="ano_modelo" opcoes={anos.opcoes} carregando={anos.carregando} escolhida={ano}
                desabilitado={!modelo} placeholder={modelo ? "Escolha" : "Escolha o modelo"}
                aoEscolher={escolherAno}
              />
            )}
          </Campo>
          <Campo
            id="valor_fipe_centavos" rotulo="Valor FIPE"
            erro={manual || ano ? erros.valor_fipe_centavos : undefined}
            dica={
              manual ? undefined
                : outroValor && daFipe ? <Impresso>{`Digitado por você. A FIPE de ${daFipe.referencia} diz ${reais(daFipe.valor_fipe_centavos)}.`}</Impresso>
                  : daFipe ? `Tabela de ${daFipe.referencia}.`
                    : "Aparece sozinho quando você escolhe o ano."
            }
          >
            <CampoReais
              id="valor_fipe_centavos" valor={v.valor_fipe_centavos} readOnly={!manual && !outroValor}
              placeholder={buscando ? "Buscando..." : "0,00"}
              aoMudar={(valor_fipe_centavos) => mudar({ valor_fipe_centavos })}
            />
            {!manual && ano && daFipe && (
              <button
                type="button" className="botao botao--claro botao--baixo justify-self-start"
                onClick={() => {
                  if (outroValor) mudar({ valor_fipe_centavos: daFipe.valor_fipe_centavos });
                  else requestAnimationFrame(() => {
                    const campo = document.getElementById("valor_fipe_centavos") as HTMLInputElement | null;
                    campo?.focus();
                    campo?.select();
                  });
                  setOutroValor(!outroValor);
                }}
              >
                {outroValor ? <><Undo2 size={15} aria-hidden /> Voltar ao valor da FIPE</> : <><Pencil size={15} aria-hidden /> Usar outro valor</>}
              </button>
            )}
          </Campo>
        </div>

        {!fipeCaiu && (
          <button
            type="button" className="elo justify-self-start text-sm"
            onClick={() => {
              setManual(!manual);
              setMarca(null);
              setModelo(null);
              setAno(null);
              setDaFipe(null);
              setOutroValor(false);
              if (manual) mudar(limparVeiculo);
            }}
          >
            {manual ? "Buscar na tabela FIPE" : "Digitar o veículo à mão"}
          </button>
        )}
      </fieldset>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {falha && <div className="grow basis-72"><Aviso tipo="perigo">{falha}</Aviso></div>}
        {pendencia && <p id="pendencia" className="grow basis-72 text-texto">{pendencia}</p>}
        <button type="button" className="botao botao--claro" onClick={() => roteador.back()}>
          Cancelar
        </button>
        {/* Apagado, mas não morto: quem clica mesmo assim é levado ao campo que falta. */}
        <BotaoEnviar
          enviando={salvando} className={pendencia && !salvando ? "botao--falta" : ""}
          aria-describedby={pendencia ? "pendencia" : undefined}
        >
          {pendencia && <Lock size={15} aria-hidden />}{botao}
        </BotaoEnviar>
      </div>
    </form>
  );
}

/** O que já foi preenchido, impresso na hora. Repete o formulário, então o leitor de tela pula. */
function FichaImpressa({ v, pronta, botao }: { v: Valores; pronta: boolean; botao: string }) {
  const linhas: [nome: string, valor: string | null][] = [
    ["Cliente", v.cliente_nome.trim() || null],
    ["Celular", v.cliente_celular.length >= 10 ? celular(v.cliente_celular) : null],
    ["Circula em", v.uf ? ESTADOS[v.uf] : null],
    ["Marca", v.marca || null],
    ["Modelo", v.modelo || null],
    ["Ano", v.ano_modelo ? anoModelo(v.ano_modelo) : null],
    ["Valor FIPE", v.valor_fipe_centavos ? reais(v.valor_fipe_centavos) : null],
  ];
  return (
    <div aria-hidden className="max-lg:hidden">
      <Recibo>
        <p className="miudo pb-2">Ficha do cliente</p>
        <dl className="conta">
          {linhas.map(([nome, valor]) => (
            <Linha key={nome} nome={nome}>
              {valor ? nome === "Modelo" ? valor : <Impresso>{valor}</Impresso> : <span className="text-fraco">falta</span>}
            </Linha>
          ))}
        </dl>
        {pronta && <p className="picote mt-2 pt-3 font-medium">Tudo certo. Agora clique em {botao}.</p>}
      </Recibo>
    </div>
  );
}
