"use client";

import { useEffect, useState } from "react";

/** Botão fixo que leva ao formulário. Some quando o formulário ou a chegada estão na tela. */
export function Atalho() {
  const [visivel, setVisivel] = useState(false);
  useEffect(() => {
    const naTela = new Set<Element>();
    const olheiro = new IntersectionObserver((vistos) => {
      for (const v of vistos) {
        if (v.isIntersecting) naTela.add(v.target);
        else naTela.delete(v.target);
      }
      setVisivel(naTela.size === 0);
    });
    document.querySelectorAll("#cotar, .chegada").forEach((e) => olheiro.observe(e));
    return () => olheiro.disconnect();
  }, []);
  return (
    <a href="#cotar" className="atalho botao botao--faixa" data-visivel={visivel ? "" : undefined}>
      Cotar agora
    </a>
  );
}
