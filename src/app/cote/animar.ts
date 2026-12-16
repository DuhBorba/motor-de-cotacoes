import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

/** Um ponto da pista: onde fica, para onde aponta e em que rolagem o veículo passa por ele. */
type Trecho = { x: number; y: number; angulo: number; rolagem: number };
const PASSO = 8;
const ENTRADA = 0.92; // altura da tela em que o papel começa a ser impresso
const PARTIDA = 0.14; // a mesma fração da largura que está em `.na-pista`, no CSS

/**
 * Mede a pista e reparte a rolagem por ela. O veículo tenta ficar no meio da tela, e nas curvas
 * deitadas a pista cobra rolagem a mais, para ele não atravessar a página num salto.
 */
function medir(mapa: HTMLElement, pista: SVGPathElement): Trecho[] {
  const topo = mapa.getBoundingClientRect().top + scrollY;
  const total = pista.getTotalLength();
  const crus = Array.from({ length: Math.ceil(total / PASSO) + 1 }, (_, i) =>
    pista.getPointAtLength(Math.min(i * PASSO, total)));
  const inicio = Math.max(0, crus.findIndex((p) => p.x >= mapa.clientWidth * PARTIDA));
  const reta = crus[inicio].y;
  const curva = crus.findIndex((p) => p.y > reta + 2);
  const meio = innerHeight * 0.52;
  const naCurva = Math.max(140, reta + topo - meio);

  let rolagem = 0;
  const trechos = crus.slice(inicio).map((p, j) => {
    const i = inicio + j;
    const [antes, depois] = [crus[Math.max(0, i - 1)], crus[Math.min(crus.length - 1, i + 1)]];
    rolagem = i <= curva
      ? (naCurva * j) / Math.max(1, curva - inicio)
      : Math.max(rolagem + PASSO * 0.3, p.y + topo - meio);
    return {
      x: p.x, y: p.y, rolagem,
      angulo: (Math.atan2(depois.y - antes.y, depois.x - antes.x) * 180) / Math.PI + 90,
    };
  });
  // Estaciona um pouco antes do fim da página, para a vaga fechar com a pessoa olhando.
  const fim = document.documentElement.scrollHeight - innerHeight - 40;
  const sobra = trechos[trechos.length - 1].rolagem;
  if (sobra > fim) for (const t of trechos) t.rolagem *= fim / sobra;
  return trechos;
}

export function animar(mapa: HTMLElement, carro: HTMLElement, pista: SVGPathElement) {
  gsap.registerPlugin(ScrollTrigger);
  const raiz = mapa.closest("main")!;
  const comMouse = matchMedia("(hover: hover) and (pointer: fine)").matches;

  // No toque a rolagem do aparelho já é suave, então o Lenis fica só para a roda do mouse.
  const lenis = comMouse
    ? new Lenis({ anchors: true, lerp: 0.11, respectReducedMotion: false, prevent: (no) => no.role === "listbox" })
    : null;
  const passo = (t: number) => lenis?.raf(t * 1000);
  if (lenis) {
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(passo);
    gsap.ticker.lagSmoothing(0);
  }

  let trechos = medir(mapa, pista);
  const paradas = Array.from(mapa.querySelectorAll<HTMLElement>("[data-parada]"));
  let chegada: number[] = [];
  // O papel sai assim que entra na tela, antes de o veículo chegar. Só a vaga espera por ele.
  const marcarParadas = () => {
    const topo = mapa.getBoundingClientRect().top;
    chegada = paradas.map((p) => {
      const papel = p.querySelector(".papelzinho");
      if (papel) return papel.getBoundingClientRect().top + scrollY - innerHeight * ENTRADA;
      const y = p.getBoundingClientRect().top - topo + Number(p.dataset.parada);
      return (trechos.find((t) => t.y >= y) ?? trechos[trechos.length - 1]).rolagem;
    });
  };
  marcarParadas();

  const onde = { rolagem: scrollY };
  let ultima = onde.rolagem;
  let alvo = onde.rolagem;
  const colocar = () => {
    const r = onde.rolagem;
    let [a, b] = [0, trechos.length - 1];
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (trechos[m].rolagem <= r) a = m;
      else b = m;
    }
    const [p, q] = [trechos[a], trechos[b]];
    const f = gsap.utils.clamp(0, 1, (r - p.rolagem) / (q.rolagem - p.rolagem || 1));
    const [x, y, giro] = [p.x + (q.x - p.x) * f, p.y + (q.y - p.y) * f, p.angulo + (q.angulo - p.angulo) * f];
    carro.style.transform = `translate3d(${x}px,${y}px,0) rotate(${giro}deg)`;
    if (Math.abs(r - ultima) > 0.5) {
      carro.toggleAttribute("data-re", r < ultima);
      ultima = r;
    }
    paradas.forEach((parada, i) => {
      const ate = parada.classList.contains("parada") ? alvo : r;
      parada.toggleAttribute("data-passou", ate >= chegada[i] - 1);
    });
  };
  const ir = gsap.quickTo(onde, "rolagem", { duration: 0.55, ease: "power3", onUpdate: colocar });
  // Direto do navegador: quando a página muda de altura, o ScrollTrigger mede tudo de novo a
  // partir do zero e avisa essa rolagem falsa, que mandava o veículo de volta para a largada.
  const seguir = () => {
    alvo = scrollY;
    ir(alvo);
  };
  addEventListener("scroll", seguir, { passive: true });

  const contexto = gsap.context(() => {
    // Os recibos dos planos saem da fenda linha a linha, como na impressora.
    gsap.utils.toArray<HTMLElement>("[data-recibo]").forEach((recibo, i) => {
      gsap.fromTo(recibo, { yPercent: -101 }, {
        yPercent: 0, ease: "steps(22)",
        scrollTrigger: {
          trigger: recibo.parentElement, scrub: 0.4,
          start: () => `top ${innerWidth < 768 ? 98 : 98 - i * 4}%`, end: "+=340",
        },
      });
    });

    // Título que ainda não apareceu é impresso da esquerda para a direita.
    gsap.utils.toArray<HTMLElement>("h2[data-imprime]").forEach((titulo) => {
      if (titulo.getBoundingClientRect().top < innerHeight) return;
      gsap.from(titulo, {
        clipPath: "inset(-10% 100% -10% 0)", duration: 0.9, ease: "steps(20)",
        scrollTrigger: { trigger: titulo, start: "top 96%", once: true },
      });
    });

    // O "i" do logo é a pista: as faixas entram uma a uma, na direção de quem chega.
    gsap.from("[data-faixa]", {
      scaleY: 0, transformOrigin: "50% 0%", stagger: 0.25, ease: "power2.out",
      scrollTrigger: { trigger: "[data-marca]", start: "top 96%", end: "bottom bottom", scrub: 0.5 },
    });
  }, raiz);

  // No topo, a luz segue o mouse pelo asfalto.
  const luz = raiz.querySelector<HTMLElement>("[data-luz]");
  const largada = luz?.parentElement;
  const luzX = luz && gsap.quickTo(luz, "x", { duration: 0.7, ease: "power3" });
  const luzY = luz && gsap.quickTo(luz, "y", { duration: 0.7, ease: "power3" });
  const iluminar = (e: PointerEvent) => {
    const r = largada!.getBoundingClientRect();
    luzX?.(e.clientX - r.left - luz!.offsetLeft - luz!.offsetWidth / 2);
    luzY?.(e.clientY - r.top - luz!.offsetTop - luz!.offsetHeight / 2);
  };
  if (comMouse) largada?.addEventListener("pointermove", iluminar);

  raiz.dataset.viva = "";
  colocar();
  seguir();
  let remedir = 0;

  return {
    refazer() {
      trechos = medir(mapa, pista);
      marcarParadas();
      colocar();
      // Uma pergunta abrindo muda a altura a cada quadro. Os gatilhos esperam ela parar.
      clearTimeout(remedir);
      remedir = window.setTimeout(() => ScrollTrigger.refresh(), 150);
    },
    parar() {
      clearTimeout(remedir);
      removeEventListener("scroll", seguir);
      largada?.removeEventListener("pointermove", iluminar);
      gsap.ticker.remove(passo);
      lenis?.destroy();
      gsap.killTweensOf(onde);
      contexto.revert();
      delete raiz.dataset.viva;
    },
  };
}
