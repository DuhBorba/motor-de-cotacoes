import type { ResultadoCotacao } from "./tipos";

/**
 * Compara o resultado com o esperado de um caso de conferência. Devolve a lista do que
 * não bateu: vazia quer dizer que bateu ao centavo. `qtd_servicos` é o único campo do
 * esperado que não existe no resultado: é quantos serviços o plano lista.
 */
export function diferencas(obtido: ResultadoCotacao, esperado: unknown): string[] {
  const comparavel =
    obtido.status === "ok"
      ? {
          ...obtido,
          planos: obtido.planos.map(({ servicos, ...p }) => ({ ...p, qtd_servicos: servicos.length })),
        }
      : obtido;
  return comparar(comparavel, esperado, "");
}

function comparar(obtido: unknown, esperado: unknown, onde: string): string[] {
  if (Array.isArray(esperado)) {
    if (!Array.isArray(obtido) || obtido.length !== esperado.length) {
      return [`${onde}: esperava ${esperado.length} itens, veio ${Array.isArray(obtido) ? obtido.length : "nenhum"}`];
    }
    return esperado.flatMap((e, i) => comparar(obtido[i], e, `${onde}[${i + 1}]`));
  }
  if (esperado !== null && typeof esperado === "object") {
    const o = (obtido ?? {}) as Record<string, unknown>;
    return Object.entries(esperado).flatMap(([campo, e]) =>
      comparar(o[campo], e, onde ? `${onde}.${campo}` : campo),
    );
  }
  return obtido === esperado ? [] : [`${onde}: esperava ${esperado}, veio ${obtido}`];
}
