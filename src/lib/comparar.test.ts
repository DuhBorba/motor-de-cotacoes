import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cotar, type Catalogo, type EntradaCotacao } from "@/motor";
import { compararPlanos, type Diferenca } from "./comparar";

const dados = JSON.parse(readFileSync("docs/teste/dados.json", "utf8")) as Catalogo;
function planos(uf: string, adicionais: EntradaCotacao["adicionais"] = {}) {
  const r = cotar(dados, {
    data: "2026-12-14", base: "ligados-internos", uf, tipo: "carro", marca: "Hyundai",
    modelo: "Creta Attitude 1.6 16V Flex Aut.", ano_modelo: 2018, valor_fipe_centavos: 7_782_900, adicionais,
  });
  if (r.status !== "ok") throw new Error(JSON.stringify(r));
  return r.planos;
}
/** "Assunto: do Essencial | do Principal", com "não inclui" onde falta. */
const escrito = (diferencas: Diferenca[]) =>
  diferencas.map((d) => `${d.assunto}: ${d.celulas.map((c) =>
    c.map((x) => x.texto + (x.adicional ? " (adicional)" : "")).join(" + ") || "não inclui").join(" | ")}`);
const plano = (...nomes: string[]) => ({ servicos: nomes.map((nome) => ({ nome, detalhe: null })), adicionais: [] });

describe("o que muda de um plano para o outro", () => {
  it("São Paulo: o que falta vem primeiro, e o mesmo serviço divide a linha", () => {
    const { comuns, diferencas } = compararPlanos(planos("SP"));
    expect(comuns).toHaveLength(15);
    expect(escrito(diferencas)).toEqual([
      "Carro reserva: não inclui | Até 30 dias",
      "Vidro lateral, vidro traseiro, para-brisa, retrovisores externos e lanternas: não inclui | 50%",
      "Terceiros: Até R$30.000,00 de prejuízo | Até R$100.000,00 de prejuízo",
      "Assistência 24h: 200km ida e 200km volta | 500km ida e 500km volta",
      "Assistência 24h em caso de EVENTO (colisão, perda total, roubo e furto): 200km de ida e 200km de volta | 500km de ida e 500km de volta",
      "Guincho/Reboque (até 24 utilizações por ano, consulte regras): 200km de ida e 200km de volta | 500km de ida e 500km de volta",
    ]);
  });

  it("Paraná: o para-brisa do Essencial não vira 'não inclui' no plano que cobre todos os vidros", () => {
    const linhas = escrito(compararPlanos(planos("PR")).diferencas);
    expect(linhas.join()).not.toContain("não inclui");
    expect(linhas).toContain("Carro reserva: 7 dias | Até 30 dias");
    expect(linhas).toContain(
      "Para-brisa: 50% do prejuízo ou troca | Vidro lateral, vidro traseiro, para-brisa, retrovisores externos e lanternas: 50%",
    );
  });

  it("nenhum serviço some, em nenhuma regional", () => {
    for (const uf of ["SP", "PR", "GO", "BA", "PA"]) {
      const dois = planos(uf);
      const { comuns, diferencas } = compararPlanos(dois);
      dois.forEach((p, i) =>
        expect(comuns.length + diferencas.flatMap((d) => d.celulas[i]).length, `${uf} ${p.nome}`).toBe(p.servicos.length));
    }
  });

  it("adicional marcado conta como coberto", () => {
    const linhas = escrito(compararPlanos(planos("SP", {
      essencial: ["carro_reserva_mais_15_dias", "vidros_75", "uso_em_aplicativo"], principal: ["terceiros_mais_20_mil"],
    })).diferencas);
    expect(linhas).toContain("Carro reserva: +15 dias (adicional) | Até 30 dias");
    expect(linhas.find((l) => l.startsWith("Vidro"))).toContain(": Vidros em geral: 75% (adicional) | 50%");
    expect(linhas).toContain(
      "Terceiros: Até R$30.000,00 de prejuízo | Até R$100.000,00 de prejuízo + + R$20.000,00 de terceiros (adicional)",
    );
    expect(linhas).toContain("Uber/99táxi/App: 100% liberado (adicional) | não inclui");
    const nosDois = compararPlanos(planos("SP", { essencial: ["uso_em_aplicativo"], principal: ["uso_em_aplicativo"] }));
    expect(nosDois.comuns.at(-1)).toEqual({ nome: "Uber/99táxi/App: 100% liberado", detalhe: "Adicional" });
  });
});

it("serviços diferentes com uma palavra em comum não viram o mesmo", () => {
  expect(escrito(compararPlanos([plano("Incêndio proveniente de colisão"), plano("Colisão")]).diferencas))
    .toEqual(["Incêndio proveniente de colisão: Inclui | não inclui", "Colisão: não inclui | Inclui"]);
});

it("nome que é o começo do outro vira o título da linha", () => {
  expect(escrito(compararPlanos([plano("Carro reserva"), plano("Carro reserva até 30 dias")]).diferencas))
    .toEqual(["Carro reserva: Inclui | Até 30 dias"]);
});

it("planos iguais não têm diferença, e três planos também se comparam", () => {
  expect(compararPlanos([plano("Colisão"), plano("Colisão")])).toEqual({
    comuns: [{ nome: "Colisão", detalhe: null }], diferencas: [],
  });
  expect(escrito(compararPlanos([plano("Guincho: 100km"), plano(), plano("Guincho: 300km", "Chaveiro")]).diferencas))
    .toEqual(["Guincho: 100km | não inclui | 300km", "Chaveiro: não inclui | não inclui | Inclui"]);
});
