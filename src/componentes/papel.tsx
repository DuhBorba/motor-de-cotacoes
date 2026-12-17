import { Fragment, type ReactNode } from "react";
import { reais } from "@/lib/formatos";
import type { PlanoCotado } from "@/motor";

/** Dinheiro impresso: lê como "R$ 350,15", com o "R$" e os centavos menores. */
export function Dinheiro({ centavos, sinal = "", grande, className = "" }: {
  centavos: number; sinal?: "" | "+ " | "- "; grande?: boolean; className?: string;
}) {
  const [inteiro, quebrado] = reais(centavos).slice(3).split(",");
  return (
    <span className={`dinheiro ${grande ? "dinheiro--grande" : ""} ${className}`}>
      {sinal}<small>R$ </small>{inteiro}<small>,{quebrado}</small>
    </span>
  );
}

// Número solto vira impressora. O de dentro de uma palavra ("16V", "X2") fica como está.
const NUMERO = /(R\$ [\d.]+,\d{2}|(?<!\w)\(?\d(?:[\d/.:,()%-]*[\d%)])?(?: \d[\d-]{3,})?(?!\w))/;

/** Texto com dinheiro, datas ou porcentagens no meio: só os números saem de impressora. */
export function Impresso({ children }: { children: string }) {
  return children.split(NUMERO).map((parte, i) => {
    if (i % 2 === 0) return <Fragment key={i}>{parte}</Fragment>;
    if (!parte.startsWith("R$")) {
      return <span key={i} className="numeros whitespace-nowrap">{parte}</span>;
    }
    const [inteiro, quebrado] = parte.slice(3).split(",");
    return (
      <span key={i} className="dinheiro"><small>R$ </small>{inteiro}<small>,{quebrado}</small></span>
    );
  });
}

/** As linhas em que o valor é texto que alguém digitou. */
const DIGITADAS = ["Cliente", "E-mail", "Veículo", "Marca", "Modelo"];

/** Linha de conta, dentro de um `dl.conta`: nome, pontinhos, valor. */
export function Linha({ nome, children }: { nome: string; children: ReactNode }) {
  return <div><dt>{nome}</dt><dd className={DIGITADAS.includes(nome) ? "digitado" : undefined}>{children}</dd></div>;
}

export function Recibo({ children }: { children: ReactNode }) {
  return <div className="recibo"><div className="px-5 py-4">{children}</div></div>;
}

/** Como a mensalidade saiu: tabela, adicionais, cupom e o total. */
export function Conta({ plano: p, cupom }: { plano: PlanoCotado; cupom: number | null }) {
  const desconto =
    p.mensalidade_original_centavos + p.adicionais_centavos - p.mensalidade_final_centavos;
  return (
    <>
      <dl className="conta conta--soma">
        <Linha nome="Tabela"><Dinheiro centavos={p.mensalidade_original_centavos} /></Linha>
        {p.adicionais.filter((a) => a.marcado).map((a) => (
          <Linha key={a.adicional} nome={a.nome}><Dinheiro centavos={a.preco_centavos} sinal="+ " /></Linha>
        ))}
        {cupom !== null && cupom > 0 && (
          <Linha nome={`Cupom de ${cupom}%`}><Dinheiro centavos={desconto} sinal="- " /></Linha>
        )}
      </dl>
      <p className="picote mt-2 flex items-baseline justify-between gap-2 pt-3">
        <span className="miudo">Por mês</span>
        <Dinheiro centavos={p.mensalidade_final_centavos} grande className="text-[30px]" />
      </p>
    </>
  );
}

// Intercalado 2 de 5: cada algarismo são cinco barras, e duas delas são largas.
const LARGAS = ["nnwwn", "wnnnw", "nwnnw", "wwnnn", "nnwnw", "wnwnn", "nwwnn", "nnnww", "wnnwn", "nwnwn"];

/** Código de barras do número da cotação, no padrão intercalado 2 de 5. */
export function Barras({ numero }: { numero: string }) {
  const digitos = [...(numero.length % 2 ? `0${numero}` : numero)].map((d) => LARGAS[Number(d)]);
  let tracos = "nnnn";
  for (let i = 0; i < digitos.length; i += 2) {
    for (let j = 0; j < 5; j++) tracos += digitos[i][j] + digitos[i + 1][j];
  }
  tracos += "wnn";
  let x = 0;
  const barras = [...tracos].map((t, i) => {
    const largura = t === "w" ? 3 : 1;
    x += largura;
    return i % 2 ? null : <rect key={i} x={x - largura} width={largura} height="1" />;
  });
  return (
    <div className="grid justify-items-center gap-1.5">
      <svg
        viewBox={`0 0 ${x} 1`} preserveAspectRatio="none" aria-hidden="true"
        className="h-9 w-[200px] max-w-full fill-tinta" shapeRendering="crispEdges"
      >
        {barras}
      </svg>
      <span className="numeros text-[13px] tracking-[0.3em]! text-fraco">{numero}</span>
    </div>
  );
}
