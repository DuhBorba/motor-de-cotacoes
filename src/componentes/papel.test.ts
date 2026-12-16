import { Fragment, createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { reais } from "@/lib/formatos";
import { Barras, Dinheiro, Impresso } from "./papel";

const texto = (elemento: Parameters<typeof renderToStaticMarkup>[0]) =>
  renderToStaticMarkup(elemento).replace(/<[^>]+>/g, "");
const impresso = (t: string) => createElement(Fragment, null, Impresso({ children: t }));

describe("número impresso", () => {
  it("o dinheiro lê igual ao valor formatado", () => {
    for (const centavos of [0, 5, 99, 100, 35015, 7782900, 1_234_567_89]) {
      expect(texto(createElement(Dinheiro, { centavos }))).toBe(reais(centavos));
      expect(texto(createElement(Dinheiro, { centavos, sinal: "- " }))).toBe(`- ${reais(centavos)}`);
    }
  });

  it("só muda a letra, nunca o texto", () => {
    for (const t of [
      "Tabela R$ 329,05, mais R$ 60,00 de adicionais, menos R$ 38,90 do cupom",
      "R$ 5.448,03, 7% da FIPE", "R$ 199,90 no Principal ou R$ 249,99 no Essencial",
      "Gerada em 15/12/2026 às 18:05", "(11) 95555-0178", "Tabela 2026, Sudeste (30/09), desde 30/09/2026",
      "BMW X2 SDRIVE 20i", "Sem placa", "",
    ]) {
      expect(texto(impresso(t))).toBe(t);
    }
  });

  it("número dentro de palavra fica com a letra do texto", () => {
    const html = renderToStaticMarkup(impresso("X2 20i 16V 24h 2018"));
    expect(html).toBe('X2 20i 16V 24h <span class="numeros whitespace-nowrap">2018</span>');
  });
});

it("o código de barras abre, traz os seis algarismos e fecha", () => {
  const html = renderToStaticMarkup(createElement(Barras, { numero: "000012" }));
  // 2 barras na abertura, 5 por algarismo ímpar e 2 no fechamento. Largura: 4 + 6 x 9 + 5.
  expect(html.match(/<rect/g)).toHaveLength(2 + 3 * 5 + 2);
  expect(html).toContain('viewBox="0 0 63 1"');
});
