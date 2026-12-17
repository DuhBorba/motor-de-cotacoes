"use client";

import { Lock } from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";
import { Aviso } from "@/componentes/basicos";
import { BotaoEnviar, Janela } from "@/componentes/interativos";
import type { Resposta } from "@/servidor/banco";
import { apagar } from "./acoes";

/** Botão que abre uma janela com formulário. O formulário recebe como fechar. */
export function AbrirJanela({ botao, titulo, classe = "botao botao--claro botao--baixo", larga, rotulo, children }: {
  botao: ReactNode;
  titulo: string;
  classe?: string;
  larga?: boolean;
  rotulo?: string;
  children: (fechar: () => void) => ReactNode;
}) {
  const [aberta, setAberta] = useState(false);
  const fechar = () => setAberta(false);
  return (
    <>
      <button type="button" className={classe} aria-label={rotulo} onClick={() => setAberta(true)}>
        {botao}
      </button>
      <Janela aberta={aberta} aoFechar={fechar} titulo={titulo} larga={larga}>
        {children(fechar)}
      </Janela>
    </>
  );
}

/** Envia, mostra o erro no lugar e fecha quando dá certo. */
export function useSalvar(aoTerminar: () => void) {
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, salvar] = useTransition();
  const enviar = (acao: () => Promise<Resposta>) => {
    setErro(null);
    salvar(async () => {
      const r = await acao();
      if (r.ok) aoTerminar();
      else setErro(r.erro);
    });
  };
  return { erro, setErro, salvando, enviar };
}

export function Rodape({ erro, salvando, aoCancelar, apagavel, botao = "Salvar" }: {
  erro: string | null;
  salvando: boolean;
  aoCancelar: () => void;
  apagavel?: ReactNode;
  botao?: string;
}) {
  return (
    <div className="grid gap-3">
      {erro && <Aviso tipo="perigo">{erro}</Aviso>}
      <div className="flex flex-wrap items-center justify-end gap-3">
        {apagavel && <div className="mr-auto">{apagavel}</div>}
        <button type="button" className="botao botao--claro" onClick={aoCancelar}>Cancelar</button>
        <BotaoEnviar enviando={salvando}>{botao}</BotaoEnviar>
      </div>
    </div>
  );
}

/** Apagar pede confirmação no próprio lugar e diz o que acontece. Em uso, já nasce travado. */
export function Apagar({ tabela, id, aviso, emUso, aoApagar }: {
  tabela: Parameters<typeof apagar>[0]["tabela"];
  id: string;
  aviso: string;
  /** Por que não dá para apagar agora. Quem barra de verdade é o banco. */
  emUso?: string | false;
  aoApagar: () => void;
}) {
  const [pergunta, setPergunta] = useState(false);
  const { erro, salvando, enviar } = useSalvar(aoApagar);
  if (emUso) {
    return (
      <div className="grid max-w-[300px] justify-items-start gap-1.5">
        <button type="button" className="botao botao--perigo" disabled>
          <Lock size={15} aria-hidden /> Apagar
        </button>
        <p className="dica">{emUso}</p>
      </div>
    );
  }
  if (!pergunta) {
    return (
      <button type="button" className="botao botao--perigo" onClick={() => setPergunta(true)}>Apagar</button>
    );
  }
  return (
    <div className="grid max-w-[360px] gap-2">
      <p>{erro ?? aviso}</p>
      <div className="flex gap-2">
        <button type="button" className="botao botao--claro botao--baixo" onClick={() => setPergunta(false)}>Não</button>
        <BotaoEnviar
          type="button" className="botao--perigo botao--baixo" enviando={salvando}
          onClick={() => enviar(() => apagar({ tabela, id }))}
        >
          Sim, apagar
        </BotaoEnviar>
      </div>
    </div>
  );
}

/** Lista de caixas de marcar para relações (regionais da base, conflitos do adicional). */
export function Marcar({ legenda, opcoes, marcadas, aoMudar, dica }: {
  legenda: string;
  opcoes: { id: string; nome: string }[];
  marcadas: string[];
  aoMudar: (ids: string[]) => void;
  dica?: string;
}) {
  return (
    <fieldset>
      <legend className="rotulo mb-2">{legenda}</legend>
      <div className="flex flex-wrap gap-2">
        {opcoes.map((o) => (
          <label key={o.id} className="pilula">
            <input
              type="checkbox" checked={marcadas.includes(o.id)}
              onChange={(e) =>
                aoMudar(e.target.checked ? [...marcadas, o.id] : marcadas.filter((x) => x !== o.id))
              }
            />
            <span className="whitespace-normal!">{o.nome}</span>
          </label>
        ))}
      </div>
      {dica && <p className="dica mt-2">{dica}</p>}
    </fieldset>
  );
}
