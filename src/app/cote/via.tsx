"use client";

import { useEffect, useRef } from "react";
import { Veiculo } from "./veiculos";

export type Ponto = { x: number; y: number };

/** A pista passa por cada marca `data-ponto` da página. Quem decide onde elas ficam é o CSS. */
function tracar(mapa: HTMLElement): string {
  const r = mapa.getBoundingClientRect();
  const marcas = Array.from(mapa.querySelectorAll<HTMLElement>("[data-ponto]")).filter((m) => m.offsetParent);
  const [entrada, ...resto]: Ponto[] = marcas.map((marca) => {
    const m = marca.getBoundingClientRect();
    return { x: m.left + m.width / 2 - r.left, y: m.top + m.height / 2 - r.top };
  });
  if (!resto.length) return "";
  const raio = Math.min(120, Math.abs(resto[0].x - entrada.x), resto[0].y - entrada.y);
  let { x, y } = { x: resto[0].x, y: entrada.y + raio };
  let d = `M-160 ${entrada.y}H${x - raio}Q${x} ${entrada.y} ${x} ${y}`;
  for (const p of resto) {
    const meio = (p.y - y) / 2;
    d += `C${x} ${y + meio} ${p.x} ${p.y - meio} ${p.x} ${p.y}`;
    ({ x, y } = p);
  }
  return d;
}

/**
 * A pista que atravessa a página e o veículo que anda nela. O desenho é leve e entra junto com
 * a página. GSAP e Lenis só baixam no primeiro movimento da pessoa, e nunca na economia de dados.
 * A preferência por menos movimento não vale aqui, por decisão do dono: o Windows com os efeitos
 * desligados deixava o veículo parado, e ele só anda quando a pessoa rola.
 */
export function Via() {
  const pista = useRef<SVGSVGElement>(null);
  const carro = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mapa = pista.current?.parentElement;
    if (!mapa || !pista.current || !carro.current) return;
    const tracos = pista.current.querySelectorAll("path");
    let animacao: { refazer: () => void; parar: () => void } | null = null;
    let saiu = false;
    let quadro = 0;
    const desenhar = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        const d = tracar(mapa);
        tracos.forEach((t) => t.setAttribute("d", d));
        animacao?.refazer();
      });
    };
    const tamanho = new ResizeObserver(desenhar);
    tamanho.observe(mapa);

    const economia = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    const sinais = ["scroll", "wheel", "touchstart", "pointermove", "keydown"] as const;
    const esquecer = () => sinais.forEach((s) => removeEventListener(s, ligar));
    async function ligar() {
      esquecer();
      const { animar } = await import("./animar");
      if (!saiu && mapa && carro.current) animacao = animar(mapa, carro.current, tracos[0]);
    }
    if (!economia) {
      sinais.forEach((s) => addEventListener(s, ligar, { passive: true }));
      // Recarregou no meio da página: já entra andando.
      if (scrollY > 0) void ligar();
    }
    return () => {
      saiu = true;
      esquecer();
      tamanho.disconnect();
      cancelAnimationFrame(quadro);
      animacao?.parar();
    };
  }, []);

  return (
    <>
      <svg ref={pista} aria-hidden className="asfalto">
        <path className="asfalto-base" /><path className="asfalto-borda" />
        <path className="asfalto-miolo" /><path className="asfalto-faixa" />
      </svg>
      <div ref={carro} className="na-pista"><Veiculo farol /></div>
    </>
  );
}
