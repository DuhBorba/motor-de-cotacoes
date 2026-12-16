import { describe, expect, it } from "vitest";
import {
  celular, dataBr, dataHoraBr, hojeEmBrasilia, identificador, lerReais, placa, reais,
} from "./formatos";

describe("dinheiro na tela", () => {
  it.each([
    ["77.829,00", 7782900], ["R$ 77.829,00", 7782900], ["77829", 7782900],
    ["77.829", 7782900], ["77829.5", 7782950], ["0,05", 5], ["0", 0], ["1.234.567,89", 123456789],
  ])("lê %s", (texto, centavos) => expect(lerReais(texto)).toBe(centavos));

  it.each(["", "abc", "-5", "1,234", "1,2,3", "12,345", "10.00.00"])("recusa %s", (texto) =>
    expect(lerReais(texto)).toBeNull());

  it("lê de volta o que escreve, sem perder centavo", () => {
    for (const c of [0, 1, 29, 1999, 544803, 1234567, 100000000]) {
      expect(lerReais(reais(c))).toBe(c);
    }
  });
});

it("formata celular, placa e data", () => {
  expect(celular("11955550142")).toBe("(11) 95555-0142");
  expect(celular("1133334444")).toBe("(11) 3333-4444");
  expect(placa("ABC1234")).toBe("ABC-1234");
  expect(placa("ABC1D23")).toBe("ABC1D23");
  expect(dataBr("2026-12-21")).toBe("21/12/2026");
});

it("usa o dia de Brasília, não o de Londres", () => {
  // 23h30 de 14/12 em Brasília já é 15/12 em UTC.
  expect(hojeEmBrasilia(new Date("2026-12-15T02:30:00Z"))).toBe("2026-12-14");
  expect(dataHoraBr("2026-12-15T02:30:00Z")).toBe("14/12/2026 às 23:30");
});

it("gera identificador limpo", () => {
  expect(identificador("  Proteção Máxima! ")).toBe("protecao_maxima");
  expect(identificador("Base São José", "-")).toBe("base-sao-jose");
});
