import { describe, expect, it } from "vitest";
import {
  acumular, emColunas, leituraDoCaminho, lerPeriodo, nomeDoIntervalo, tetoDoEixo,
} from "./periodo";

const HOJE = "2026-12-17";

describe("período da tela Vendas", () => {
  it.each([
    ["hoje", "2026-12-17", "2026-12-17", "2026-12-16", "2026-12-16"],
    ["semana", "2026-12-11", "2026-12-17", "2026-12-04", "2026-12-10"],
    ["mes", "2026-12-01", "2026-12-17", "2026-11-01", "2026-11-17"],
    ["passado", "2026-11-01", "2026-11-30", "2026-10-01", "2026-10-31"],
    ["trimestre", "2026-09-19", "2026-12-17", "2026-06-21", "2026-09-18"],
  ])("%s", (periodo, de, ate, antesDe, antesAte) =>
    expect(lerPeriodo({ periodo }, HOJE)).toMatchObject({ chave: periodo, de, ate, antesDe, antesAte }));

  it("no dia 31, compara com o mês anterior inteiro", () =>
    expect(lerPeriodo({}, "2027-03-31")).toMatchObject({ antesDe: "2027-02-01", antesAte: "2027-02-28" }));

  it("em janeiro, o mês anterior é do outro ano", () =>
    expect(lerPeriodo({ periodo: "passado" }, "2027-01-05"))
      .toMatchObject({ de: "2026-12-01", ate: "2026-12-31", antesDe: "2026-11-01" }));

  it("datas escolhidas, com o trecho anterior do mesmo tamanho", () =>
    expect(lerPeriodo({ periodo: "datas", de: "2026-12-01", ate: "2026-12-10" }, HOJE))
      .toMatchObject({ chave: "datas", antesDe: "2026-11-21", antesAte: "2026-11-30" }));

  it.each([
    [{ periodo: "qualquer" }], [{ periodo: "datas" }], [{ periodo: ["hoje", "mes"] }],
    [{ periodo: "datas", de: "2026-12-10", ate: "2026-12-01" }],
    [{ periodo: "datas", de: "2026-02-31", ate: "2026-03-01" }],
    [{ periodo: "datas", de: "2020-01-01", ate: "2026-12-01" }],
    [{ periodo: "datas", de: "'; drop table", ate: "2026-12-01" }],
  ])("endereço torto vira Este mês: %j", (busca) => expect(lerPeriodo(busca, HOJE).chave).toBe("mes"));

  it("escreve o intervalo como se fala", () => {
    expect(nomeDoIntervalo("2026-12-17", "2026-12-17", HOJE)).toBe("17 de dezembro");
    expect(nomeDoIntervalo("2026-12-01", "2026-12-17", HOJE)).toBe("1 a 17 de dezembro");
    expect(nomeDoIntervalo("2026-11-28", "2026-12-04", HOJE)).toBe("28 de novembro a 4 de dezembro");
    expect(nomeDoIntervalo("2025-03-01", "2025-03-31", HOJE)).toBe("1 a 31 de março de 2025");
    expect(nomeDoIntervalo("2025-12-20", "2026-01-05", HOJE)).toBe("20/12/2025 a 05/01/2026");
  });
});

describe("gráficos", () => {
  const dias = [
    { dia: "2026-12-01", vendas: 2, mensalidades: 500 },
    { dia: "2026-12-09", vendas: 1, mensalidades: 300 },
  ];

  it("até um mês, uma coluna por dia, com os dias vazios", () => {
    const { passo, pontos } = emColunas(dias, "2026-12-01", "2026-12-17");
    expect(passo).toBe("dia");
    expect(pontos).toHaveLength(17);
    expect(pontos[8]).toEqual({ de: "2026-12-09", ate: "2026-12-09", vendas: 1, mensalidades: 300 });
  });

  it("noventa dias, por semana de segunda a domingo, sem perder nem repetir dia", () => {
    const { passo, pontos } = emColunas(dias, "2026-09-19", "2026-12-17");
    expect(passo).toBe("semana");
    expect(pontos[0]).toMatchObject({ de: "2026-09-19", ate: "2026-09-20" });
    expect(pontos[1]).toMatchObject({ de: "2026-09-21", ate: "2026-09-27" });
    expect(pontos.at(-1)?.ate).toBe("2026-12-17");
    expect(pontos.reduce((s, p) => s + p.vendas, 0)).toBe(3);
  });

  it("um ano, por mês", () => {
    const { passo, pontos } = emColunas(dias, "2026-01-15", "2026-12-17");
    expect(passo).toBe("mês");
    expect(pontos.map((p) => p.de).slice(0, 2)).toEqual(["2026-01-15", "2026-02-01"]);
    expect(pontos).toHaveLength(12);
  });

  it("acumula dia a dia", () =>
    expect(acumular(dias, "2026-12-01", "2026-12-10", "vendas")).toEqual([2, 2, 2, 2, 2, 2, 2, 2, 3, 3]));

  it.each([[0, 4], [3, 4], [5, 6], [7, 8], [11, 12], [23, 24], [95, 100], [413000, 500000]])(
    "o topo do eixo de %i é %i, e a metade é inteira", (maior, teto) => {
      expect(tetoDoEixo(maior)).toBe(teto);
      expect(teto % 2).toBe(0);
    });
  it("o topo nunca corta a maior coluna", () => {
    for (let n = 1; n < 5000; n++) expect(tetoDoEixo(n)).toBeGreaterThanOrEqual(n);
  });
});

describe("leitura do caminho do cliente", () => {
  it("diz quanto fecha e onde para", () =>
    expect(leituraDoCaminho({ chegaram: 20, receberam: 18, abriram: 16, fecharam: 6 })).toBe(
      "De cada 10 clientes que chegaram, 3 já fecharam. Onde mais gente parou: depois de abrir a proposta. Ligue enquanto está quente.",
    ));
  it("sem ninguém, sem venda e com todos fechados", () => {
    expect(leituraDoCaminho({ chegaram: 0, receberam: 0, abriram: 0, fecharam: 0 })).toMatch(/^Ninguém chegou/);
    expect(leituraDoCaminho({ chegaram: 3, receberam: 0, abriram: 0, fecharam: 0 })).toMatch(/fechou ainda.*Cote mais rápido/);
    expect(leituraDoCaminho({ chegaram: 2, receberam: 2, abriram: 2, fecharam: 2 })).toBe("De cada 10 clientes que chegaram, 10 já fecharam.");
  });
});
