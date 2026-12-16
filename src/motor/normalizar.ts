/**
 * Normalização de marca e modelo (R7): tira acento, passa para maiúscula e
 * apaga tudo que não for letra ou número. "VW - VolksWagen" -> "VWVOLKSWAGEN".
 */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}
