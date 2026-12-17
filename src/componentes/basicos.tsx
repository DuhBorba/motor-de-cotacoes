import { Check, ChevronRight, CircleAlert, CircleCheck, Info } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Impresso } from "./papel";

export function Cabecalho({
  titulo, sub, voltar, children,
}: {
  titulo: ReactNode;
  sub?: ReactNode;
  voltar?: { href: string; texto: string };
  children?: ReactNode;
}) {
  return (
    <header className="mb-5 flex flex-wrap items-end gap-x-6 gap-y-3">
      <div className="digitado grow basis-80">
        {voltar && (
          <Link href={voltar.href} className="elo mb-1 inline-block text-sm">
            {voltar.texto}
          </Link>
        )}
        <h1>{typeof titulo === "string" ? <Impresso>{titulo}</Impresso> : titulo}</h1>
        {sub && <p className="mt-1 max-w-[70ch] text-fraco">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </header>
  );
}

const PASSOS = ["Cliente e veículo", "Planos e preços", "Enviar a proposta"];

/** Onde a pessoa está, do cadastro até a proposta. No celular, só o passo atual leva o nome. */
export function Passos({ atual, anterior }: { atual: 1 | 2 | 3; anterior?: string }) {
  return (
    <ol aria-label="Passos da cotação" className="mb-5 flex flex-wrap items-center gap-y-1.5 text-[14px]">
      {PASSOS.map((nome, i) => {
        const n = i + 1;
        const feito = n < atual;
        const aqui = n === atual;
        const texto = (
          <>
            <span
              aria-hidden
              className={`numeros grid size-6 flex-none place-items-center rounded-full border text-[13px] font-bold ${
                aqui ? "border-tinta bg-tinta text-papel" : "border-contorno"
              }`}
            >
              {feito ? <Check size={13} strokeWidth={3} /> : n}
            </span>
            <span className={aqui ? "font-semibold" : "max-sm:sr-only"}>{nome}</span>
          </>
        );
        return (
          <li key={nome} aria-current={aqui ? "step" : undefined} className="flex items-center">
            {i > 0 && <ChevronRight size={17} aria-hidden className="mx-2 flex-none text-fraco" />}
            {feito && anterior && n === atual - 1 ? (
              <Link href={anterior} title={`Voltar e corrigir: ${nome}`} className="flex items-center gap-2 text-texto hover:underline">
                {texto}
              </Link>
            ) : (
              <span className={`flex items-center gap-2 ${n > atual ? "opacity-45" : ""}`}>{texto}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function Aviso({
  tipo = "info", children,
}: {
  tipo?: "info" | "perigo" | "certo";
  children: ReactNode;
}) {
  const Icone = tipo === "perigo" ? CircleAlert : tipo === "certo" ? CircleCheck : Info;
  const cor = tipo === "perigo" ? "text-perigo" : tipo === "certo" ? "text-certo" : "text-atencao";
  return (
    <div
      className={`aviso ${tipo === "info" ? "" : `aviso--${tipo}`}`}
      role={tipo === "perigo" ? "alert" : "status"}
    >
      <Icone size={18} className={cor} aria-hidden />
      <div className="grow">{children}</div>
    </div>
  );
}

export function Vazio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-2 px-4 py-10 text-center">
      <p className="font-bold">{titulo}</p>
      {children && <div className="max-w-[46ch] text-fraco">{children}</div>}
    </div>
  );
}

export function Campo({
  id, rotulo, dica, erro, className = "", children,
}: {
  id: string;
  rotulo: string;
  dica?: ReactNode;
  erro?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`campo ${className}`}>
      <label htmlFor={id}>{rotulo}</label>
      {children}
      {erro ? (
        <p className="erro-campo" id={`${id}-erro`}>{erro}</p>
      ) : (
        dica && <p className="dica">{dica}</p>
      )}
    </div>
  );
}
