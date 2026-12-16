/**
 * Dinheiro é sempre inteiro, em centavos. Nunca passa por número quebrado:
 * `0.07 * valor` erra centavo em alguns valores, `valor * 700 / 10000` com
 * inteiros não.
 */

/** `numerador ÷ divisor`, com meio centavo para cima (R17). Só valores >= 0. */
export function dividirMeioParaCima(numerador: number, divisor: number): number {
  return Math.floor((numerador * 2 + divisor) / (divisor * 2));
}

/** `bps` são centésimos de por cento: 700 bps = 7% (R15). */
export function percentualEmBps(centavos: number, bps: number): number {
  return dividirMeioParaCima(centavos * bps, 10_000);
}

/** Aplica o cupom sobre a mensalidade já com os adicionais (R22). */
export function aplicarCupom(centavos: number, cupomPct: number | null): number {
  if (!cupomPct) return centavos;
  return dividirMeioParaCima(centavos * (100 - cupomPct), 100);
}

export function ehCentavosValido(valor: unknown): valor is number {
  return (
    typeof valor === "number" &&
    Number.isSafeInteger(valor) &&
    valor >= 0 &&
    valor <= 100_000_000_00
  );
}
