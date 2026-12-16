"use client";

import { Printer } from "lucide-react";
import { useEffect } from "react";
import { registrarVisita } from "./acoes";

/** Roda no navegador: robô de prévia do WhatsApp não executa isto e não conta como visita. */
export function AvisarVisita({ token }: { token: string }) {
  useEffect(() => {
    const marca = `visita:${token}`;
    try {
      if (sessionStorage.getItem(marca)) return;
      sessionStorage.setItem(marca, "1");
    } catch {
      // Sem armazenamento, conta a cada abertura. Não atrapalha ninguém.
    }
    void registrarVisita(token);
  }, [token]);
  return null;
}

export function Imprimir() {
  return (
    <button type="button" className="botao botao--claro" onClick={() => window.print()}>
      <Printer size={17} aria-hidden /> Imprimir ou salvar PDF
    </button>
  );
}
