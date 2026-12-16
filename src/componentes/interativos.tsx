"use client";

import { Check, Copy, X } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { lerReais, reais } from "@/lib/formatos";

/** A faixa da pista correndo: o sinal de espera do sistema. O pai precisa ser `relative`. */
export const Correndo = ({ ativa }: { ativa: boolean }) => (
  <span className="correndo" data-ativa={ativa ? "" : undefined} aria-hidden />
);

/** Vai dentro de um Link e corre enquanto a próxima tela não abre. */
export const Abrindo = () => <Correndo ativa={useLinkStatus().pending} />;

/** Link com cara de botão. */
export function LinkBotao({ children, className = "", ...resto }: ComponentProps<typeof Link>) {
  return <Link {...resto} className={`botao ${className}`}>{children}<Abrindo /></Link>;
}

/** Botão de envio: trava e avisa enquanto a ação roda, sem mudar de tamanho. */
export function BotaoEnviar({
  children, enviando, className = "", disabled, ...resto
}: ComponentProps<"button"> & { enviando?: boolean }) {
  const { pending } = useFormStatus();
  const ocupado = enviando ?? pending;
  return (
    <button
      type="submit"
      {...resto}
      className={`botao ${className}`}
      disabled={ocupado || disabled}
      aria-busy={ocupado}
    >
      <span className={`inline-flex items-center gap-[inherit] ${ocupado ? "invisible" : ""}`}>{children}</span>
      {ocupado && <span className="absolute inset-0 grid place-items-center whitespace-nowrap">Aguarde...</span>}
      <Correndo ativa={!!ocupado} />
    </button>
  );
}

/** Janela por cima da tela. O `dialog` nativo cuida do foco e do Esc. */
export function Janela({
  aberta, aoFechar, titulo, larga, children,
}: {
  aberta: boolean;
  aoFechar: () => void;
  titulo: string;
  larga?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (aberta && !d.open) d.showModal();
    if (!aberta && d.open) d.close();
  }, [aberta]);
  return (
    <dialog
      ref={ref}
      className={`janela ${larga ? "janela--larga" : ""}`}
      aria-labelledby={id}
      onClose={aoFechar}
      onClick={(e) => e.target === ref.current && aoFechar()}
    >
      {aberta && (
        <>
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 id={id} className="text-[21px]">{titulo}</h2>
            <button type="button" className="botao-icone -mr-2 -mt-1" onClick={aoFechar}>
              <X size={20} aria-hidden />
              <span className="sr-only">Fechar</span>
            </button>
          </div>
          {children}
        </>
      )}
    </dialog>
  );
}

/** Campo em reais. Guarda centavos e arruma o texto ao sair do campo. */
export function CampoReais({
  id, valor, aoMudar, baixa, vazio = false, semPrefixo = false, ...resto
}: {
  id: string;
  valor: number | null;
  aoMudar: (centavos: number | null) => void;
  baixa?: boolean;
  /** Aceita ficar em branco (null). */
  vazio?: boolean;
  /** Em tabela estreita, o "R$" fica no cabeçalho da coluna. */
  semPrefixo?: boolean;
} & Omit<ComponentProps<"input">, "value" | "onChange" | "id">) {
  const [texto, setTexto] = useState(() => (valor === null ? "" : reais(valor).slice(3)));
  const [ultimo, setUltimo] = useState(valor);
  // O valor mudou por fora (a FIPE respondeu, por exemplo): atualiza o texto.
  if (valor !== ultimo) {
    setUltimo(valor);
    if (lerReais(texto) !== valor) setTexto(valor === null ? "" : reais(valor).slice(3));
  }
  const invalido = texto.trim() !== "" ? lerReais(texto) === null : !vazio && resto.required;
  return (
    <div className="relative">
      {!semPrefixo && (
        <span
          className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-fraco"
          aria-hidden
        >
          R$
        </span>
      )}
      <input
        {...resto}
        id={id}
        inputMode="decimal"
        autoComplete="off"
        className={`entrada numeros ${semPrefixo ? "" : "pl-10!"} ${baixa ? "entrada--baixa" : ""} ${resto.className ?? ""}`}
        value={texto}
        aria-invalid={invalido && texto !== "" ? true : undefined}
        onChange={(e) => {
          setTexto(e.target.value);
          const lido = e.target.value.trim() === "" ? null : lerReais(e.target.value);
          setUltimo(lido);
          aoMudar(lido);
        }}
        onBlur={(e) => {
          const lido = lerReais(texto);
          if (lido !== null) setTexto(reais(lido).slice(3));
          resto.onBlur?.(e);
        }}
      />
    </div>
  );
}

export function Copiar({ texto, children }: { texto: string; children: ReactNode }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <button
      type="button"
      className="botao botao--claro"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto);
        } catch {
          window.prompt("Copie o link:", texto);
          return;
        }
        setCopiado(true);
        setTimeout(() => setCopiado(false), 2500);
      }}
    >
      {copiado ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />}
      <span aria-live="polite">{copiado ? "Link copiado" : children}</span>
    </button>
  );
}
