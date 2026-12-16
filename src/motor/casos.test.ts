import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { diferencas } from "./conferir";
import { cotar } from "./cotar";
import type { Catalogo, EntradaCotacao } from "./tipos";

type Caso = { id: string; titulo: string; entrada: EntradaCotacao; esperado: object };
const dados = JSON.parse(readFileSync("docs/teste/dados.json", "utf8")) as Catalogo & {
  casos_de_conferencia: { casos: Caso[] };
};
const { casos } = dados.casos_de_conferencia;

describe("casos de conferência do teste, ao centavo", () => {
  it("são os 10 casos", () => expect(casos).toHaveLength(10));

  it.each(casos)("$id: $titulo", ({ entrada, esperado }) => {
    expect(diferencas(cotar(dados, entrada), esperado)).toEqual([]);
  });

  it("a comparação acusa um centavo, um plano a mais e um campo trocado", () => {
    const { entrada, esperado } = structuredClone(casos[0]) as {
      entrada: EntradaCotacao;
      esperado: { categoria: string; planos: { mensalidade_final_centavos: number }[] };
    };
    const r = cotar(dados, entrada);
    esperado.planos[1].mensalidade_final_centavos += 1;
    expect(diferencas(r, esperado)).toEqual([
      "planos[2].mensalidade_final_centavos: esperava 32906, veio 32905",
    ]);
    esperado.planos.pop();
    expect(diferencas(r, esperado)).toEqual(["planos: esperava 1 itens, veio 2"]);
    expect(diferencas(r, { categoria: "moto" })).toHaveLength(1);
  });
});
