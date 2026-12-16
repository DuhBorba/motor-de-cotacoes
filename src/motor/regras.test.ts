import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cotar } from "./cotar";
import { somarDias } from "./datas";
import { aplicarCupom, percentualEmBps } from "./dinheiro";
import { normalizar } from "./normalizar";
import type { Catalogo, EntradaCotacao, ResultadoOk } from "./tipos";

const dados = JSON.parse(readFileSync("docs/teste/dados.json", "utf8")) as Catalogo;

/** Cópia do catálogo para o teste mexer sem afetar os outros. */
function catalogoCom(mexer: (c: Catalogo) => void): Catalogo {
  const copia = structuredClone(dados);
  mexer(copia);
  return copia;
}

const CRETA: EntradaCotacao = {
  data: "2026-12-14",
  base: "ligados-internos",
  uf: "SP",
  tipo: "carro",
  marca: "Hyundai",
  modelo: "Creta Attitude 1.6 16V Flex Aut.",
  ano_modelo: 2018,
  valor_fipe_centavos: 7782900,
};

function ok(entrada: Partial<EntradaCotacao> = {}, catalogo = dados): ResultadoOk {
  const r = cotar(catalogo, { ...CRETA, ...entrada });
  if (r.status !== "ok") throw new Error(`esperava ok, veio ${JSON.stringify(r)}`);
  return r;
}

function codigo(entrada: Partial<EntradaCotacao>, catalogo = dados): string {
  const r = cotar(catalogo, { ...CRETA, ...entrada });
  return r.status === "erro" ? r.codigo : r.status;
}

describe("regional (R1 a R3)", () => {
  it("aceita o estado em minúscula e com espaço", () => {
    expect(ok({ uf: " sp " }).regional).toBe("sudeste");
  });
  it("recusa estado fora de qualquer regional", () => {
    expect(codigo({ uf: "XX" })).toBe("uf_sem_regional");
  });
  it("sem estado, base com várias regionais pede o estado", () => {
    expect(codigo({ uf: null })).toBe("uf_obrigatoria");
    expect(codigo({ uf: "" })).toBe("uf_obrigatoria");
  });
  it("sem estado, base com uma regional só usa essa regional", () => {
    const c = catalogoCom((c) => {
      c.bases[5].regionais = ["sul"];
    });
    expect(ok({ uf: undefined }, c).regional).toBe("sul");
  });
  it("recusa regional que a base não atende e base que não existe", () => {
    const c = catalogoCom((c) => {
      c.bases[5].regionais = ["sul"];
    });
    expect(codigo({ uf: "SP" }, c)).toBe("regional_fora_da_base");
    expect(codigo({ base: "nao-existe" })).toBe("base_inexistente");
  });
});

describe("vigência (R4)", () => {
  it.each([
    ["2026-09-18", "sudeste-2026-09-18"],
    ["2026-09-29", "sudeste-2026-09-18"],
    ["2026-09-30", "sudeste-2026-09-30"],
    ["2030-01-01", "sudeste-2026-09-30"],
  ])("em %s vale %s", (data, tabela) => {
    expect(ok({ data }).tabela).toBe(tabela);
  });
  it("antes da primeira tabela é erro", () => {
    expect(codigo({ data: "2026-09-17" })).toBe("sem_tabela_vigente");
    expect(codigo({ data: "2026-09-29", uf: "PR" })).toBe("sem_tabela_vigente");
  });
  it("em sobreposição, vence a de início mais recente, em qualquer ordem", () => {
    const c = catalogoCom((c) => {
      const antiga = c.tabelas.find((t) => t.id === "sudeste-2026-09-18")!;
      antiga.vigente_ate = null;
    });
    expect(ok({}, c).tabela).toBe("sudeste-2026-09-30");
    c.tabelas.reverse();
    expect(ok({}, c).tabela).toBe("sudeste-2026-09-30");
  });
});

describe("categoria do veículo (R5 a R8)", () => {
  it("normaliza como o playbook manda", () => {
    expect(normalizar("VW - VolksWagen")).toBe("VWVOLKSWAGEN");
    expect(normalizar("Toro Freedom 2.0 16V")).toBe("TOROFREEDOM2016V");
    expect(normalizar("Citroën Ë-Jumpy")).toBe("CITROENEJUMPY");
  });
  it("T-Cross é caminhonete e Gol é carro, os dois por família", () => {
    const vw = { marca: "VW - VolksWagen", ano_modelo: 2020 };
    expect(ok({ ...vw, modelo: "T-Cross Sense 200 TSI 1.0 Flex 12V 5p Aut." }).categoria).toBe(
      "caminhonete_especial",
    );
    expect(ok({ ...vw, modelo: "Gol City (Trend) 1.0 Mi Total Flex 8V 4p" }).categoria).toBe(
      "carro",
    );
  });
  it("versão exata vence família, mesmo de categoria com desempate pior", () => {
    const c = catalogoCom((c) => {
      const lista = c.listas_de_veiculos["sudeste-2026-09-30"]!;
      lista.caminhonete_especial!.find((m) => m.marca === "HYUNDAI")!.familias.push(
        "CRETA ATTITUDE",
      );
    });
    expect(ok({}, c).categoria).toBe("carro");
  });
  it("entre famílias, vence a mais longa", () => {
    const c = catalogoCom((c) => {
      const lista = c.listas_de_veiculos["sudeste-2026-09-30"]!;
      const hyundai = (cat: string) => lista[cat]!.find((m) => m.marca === "HYUNDAI")!;
      hyundai("caminhonete_especial").familias.push("NOVO");
      hyundai("carro").familias.push("NOVO SUV");
    });
    expect(ok({ modelo: "Novo SUV 2.0" }, c).categoria).toBe("carro");
    expect(ok({ modelo: "Novo Sedan 2.0" }, c).categoria).toBe("caminhonete_especial");
  });
  it("no empate, vence o menor desempate (tabela antiga do Sudeste)", () => {
    const antiga = { data: "2026-09-25" };
    // Versão igual em carro (4) e caminhonete (1).
    expect(ok({ ...antiga }).categoria).toBe("caminhonete_especial");
    // Versão igual em carro (4) e importado (3).
    expect(
      ok({ ...antiga, marca: "Fiat", modelo: "500 Cult 1.4 Flex 8V EVO Mec." }).categoria,
    ).toBe("importado");
    // Família igual em carro (4) e caminhonete (1).
    expect(ok({ ...antiga, marca: "Kia Motors", modelo: "Sportage EX 2.0" }).categoria).toBe(
      "caminhonete_especial",
    );
    // Família igual em caminhonete (1) e van (2).
    expect(ok({ ...antiga, marca: "Peugeot", modelo: "Boxer 2.3 Furgão" }).categoria).toBe(
      "caminhonete_especial",
    );
  });
  it("usa a lista da tabela escolhida, não a atual", () => {
    expect(ok({ data: "2026-09-25" }).categoria).toBe("caminhonete_especial");
    expect(ok({ data: "2026-12-14" }).categoria).toBe("carro");
  });
  it("não mistura tipo: moto não acha carro, carro não acha moto", () => {
    expect(codigo({ tipo: "moto" })).toBe("fora_da_tabela");
    expect(codigo({ marca: "Honda", modelo: "CB 500F" })).toBe("fora_da_tabela");
  });
  it("modelo vazio não casa com família nenhuma", () => {
    expect(codigo({ modelo: " - " })).toBe("fora_da_tabela");
  });
});

describe("fora da tabela (R9 a R11)", () => {
  const fora = (entrada: Partial<EntradaCotacao>) => {
    const r = cotar(dados, { ...CRETA, ...entrada });
    if (r.status !== "fora_da_tabela") throw new Error(`veio ${r.status}`);
    return r;
  };

  it("veículo mais velho que o ano mínimo informa a partir de quando cobre", () => {
    const ford = { marca: "Ford", modelo: "Escort 1.8 GL", valor_fipe_centavos: 800000 };
    expect(fora({ ...ford, ano_modelo: 1992 })).toMatchObject({
      motivo: "ano_nao_coberto",
      cobre_desde: 1993,
      categoria: "carro",
    });
    expect(ok({ ...ford, ano_modelo: 1993 }).categoria).toBe("carro");
    expect(ok({ ...ford, ano_modelo: null }).categoria).toBe("carro");
  });
  it("teto: no valor exato cota, um centavo acima não", () => {
    expect(ok({ valor_fipe_centavos: 15000000 }).faixa).toEqual([14000001, 15000000]);
    expect(fora({ valor_fipe_centavos: 15000001 })).toMatchObject({
      motivo: "acima_do_teto",
      teto_centavos: 15000000,
    });
  });
  it("o teto é da tabela vigente: importado no Sudeste em setembro era 140 mil", () => {
    const bmw = { marca: "BMW", modelo: "X2 SDRIVE 20i", valor_fipe_centavos: 14500000 };
    expect(fora({ ...bmw, data: "2026-09-25" }).teto_centavos).toBe(14000000);
    expect(ok(bmw).planos[0].mensalidade_final_centavos).toBe(65430);
  });
  it("van e caminhão não têm faixa", () => {
    expect(fora({ marca: "Renault", modelo: "Master 2.3 Furgão" })).toMatchObject({
      motivo: "sem_faixa",
      categoria: "van",
    });
    expect(fora({ tipo: "caminhao", marca: "Scania", modelo: "R-450" })).toMatchObject({
      motivo: "sem_faixa",
      categoria: "caminhao",
    });
  });
  it("marca fora da lista não tem plano", () => {
    expect(fora({ marca: "Ferrari", modelo: "F40" })).toMatchObject({
      motivo: "nao_coberto",
      categoria: null,
    });
  });
});

describe("planos (R12 e R13)", () => {
  it("plano que não atende a regional não aparece", () => {
    const c = catalogoCom((c) => {
      c.planos[0].regionais = ["sul"];
    });
    expect(ok({}, c).planos.map((p) => p.plano)).toEqual(["principal"]);
  });
  it("segue a ordem do cadastro, não a do arquivo", () => {
    const c = catalogoCom((c) => {
      c.planos.reverse();
    });
    expect(ok({}, c).planos.map((p) => p.plano)).toEqual(["essencial", "principal"]);
  });
  it("faixa sem plano e plano fora da oferta são erro", () => {
    const c = catalogoCom((c) => {
      for (const t of c.tabelas) for (const f of t.faixas) f.mensalidades = {};
    });
    expect(codigo({}, c)).toBe("sem_plano_na_faixa");
    expect(codigo({ plano: "motocicleta" })).toBe("plano_indisponivel");
  });
});

describe("dinheiro (R14 a R17, R20 a R24)", () => {
  it("os exemplos do playbook", () => {
    expect(percentualEmBps(7782900, 700)).toBe(544803);
    expect(percentualEmBps(2580150, 700)).toBe(180611);
    expect(aplicarCupom(26467, 10)).toBe(23820);
  });
  it("arredonda igual à conta exata em todo valor de uma faixa larga", () => {
    for (let v = 0; v <= 15_000_000; v += 37) {
      const exato = (BigInt(v) * 700n * 2n + 10_000n) / 20_000n;
      expect(BigInt(percentualEmBps(v, 700)) === exato, `valor ${v}`).toBe(true);
    }
  });
  it("adesão da faixa vence a padrão da tabela", () => {
    const c = catalogoCom((c) => {
      for (const t of c.tabelas) for (const f of t.faixas) f.adesao_centavos = 100;
    });
    expect(ok({}, c).adesao_final_centavos).toBe(100);
  });
  it("cupom incide sobre mensalidade + adicionais, em todos os planos", () => {
    const r = ok({ cupom_pct: 15, adicionais: { essencial: ["vidros_75"] } });
    expect(r.planos.map((p) => p.mensalidade_final_centavos)).toEqual([
      28479, // (27505 + 6000) × 0,85 = 28479,25
      27969, // 32905 × 0,85 = 27969,25
    ]);
    expect(r.adesao_final_centavos).toBe(24999);
    expect(r.participacao.valor_centavos).toBe(544803);
    expect(r.planos[0].mensalidade_original_centavos).toBe(27505);
  });
  it.each([0, 1, 7, 20, 100, -10, 5.5])("cupom de %s%% é inválido", (cupom_pct) => {
    expect(codigo({ cupom_pct })).toBe("entrada_invalida");
  });
  it("adesão combinada vale por plano e aceita zero", () => {
    const r = ok({ plano: "principal", adesoes: { principal: 0, essencial: 10000 } });
    expect(r.adesao_final_centavos).toBe(0);
    expect(r.planos.map((p) => p.adesao_final_centavos)).toEqual([10000, 0]);
    expect(r.planos.every((p) => p.adesao_original_centavos === 24999)).toBe(true);
  });
  it("sem plano escolhido, a adesão da cotação é a de tabela", () => {
    expect(ok({ adesoes: { principal: 0 } }).adesao_final_centavos).toBe(24999);
  });
  it("recusa adesão negativa ou quebrada e valor FIPE inválido", () => {
    expect(codigo({ adesoes: { principal: -1 } })).toBe("entrada_invalida");
    expect(codigo({ adesoes: { principal: 10.5 } })).toBe("entrada_invalida");
    expect(codigo({ valor_fipe_centavos: -1 })).toBe("entrada_invalida");
    expect(codigo({ valor_fipe_centavos: Number.NaN })).toBe("entrada_invalida");
  });
});

describe("serviços e adicionais (R18 a R21)", () => {
  it("composição muda por regional", () => {
    const nomes = (uf: string) => ok({ uf }).planos[0].servicos.map((s) => s.nome);
    expect(nomes("SP")).not.toContain("Carro reserva: 7 dias");
    expect(nomes("PR")).toContain("Carro reserva: 7 dias");
  });
  it("traz o detalhe do serviço", () => {
    expect(ok().planos[1].servicos.find((s) => s.nome.startsWith("Guincho"))?.detalhe).toBe(
      "500km de ida e 500km de volta",
    );
  });
  it("ignora adicional que não existe e não soma o repetido duas vezes", () => {
    const r = ok({ adicionais: { essencial: ["vidros_75", "vidros_75", "nao_existe"] } });
    expect(r.planos[0].adicionais_centavos).toBe(6000);
    expect(r.planos[1].adicionais_centavos).toBe(0);
  });
  it("conflito vale nos dois sentidos, e só dentro do mesmo plano", () => {
    const c = catalogoCom((c) => {
      c.adicionais.find((a) => a.id === "vidros_75")!.conflita_com = ["terceiros_mais_20_mil"];
    });
    const par = ["terceiros_mais_20_mil", "vidros_75"];
    expect(codigo({ adicionais: { principal: par } }, c)).toBe("adicionais_conflitantes");
    expect(codigo({ adicionais: { principal: [...par].reverse() } }, c)).toBe(
      "adicionais_conflitantes",
    );
    expect(codigo({ adicionais: { essencial: [par[0]], principal: [par[1]] } }, c)).toBe("ok");
  });
});

describe("datas (R25)", () => {
  it("soma 7 dias virando mês, ano e fevereiro", () => {
    expect(somarDias("2026-12-28", 7)).toBe("2027-01-04");
    expect(somarDias("2028-02-25", 7)).toBe("2028-03-03");
  });
  it.each(["2026-02-30", "14/12/2026", "", "2026-13-01"])("recusa a data %s", (data) => {
    expect(codigo({ data })).toBe("entrada_invalida");
  });
});

describe("varredura das 298 faixas, nas duas bordas (R10)", () => {
  const UF: Record<string, string> = {
    sul: "PR", sudeste: "SP", centro_oeste: "GO", nordeste: "BA", norte: "PA",
  };
  const VEICULO: Record<string, Partial<EntradaCotacao>> = {
    carro: { marca: "Honda", modelo: "Civic EXL 2.0" },
    importado: { marca: "BMW", modelo: "320iA 2.0" },
    caminhonete_especial: { marca: "Honda", modelo: "HR-V EX 1.8" },
    moto: { tipo: "moto", marca: "HONDA", modelo: "CB 500F" },
  };
  it("cada faixa responde com os seus valores", () => {
    let conferidas = 0;
    for (const t of dados.tabelas) {
      for (const f of t.faixas) {
        for (const valor of [f.fipe_de_centavos, f.fipe_ate_centavos]) {
          const r = ok({
            ...VEICULO[f.categoria],
            data: t.vigente_de,
            uf: UF[t.regional],
            valor_fipe_centavos: valor,
          });
          expect(r).toMatchObject({
            tabela: t.id,
            categoria: f.categoria,
            faixa: [f.fipe_de_centavos, f.fipe_ate_centavos],
          });
          expect(
            Object.fromEntries(r.planos.map((p) => [p.plano, p.mensalidade_final_centavos])),
          ).toEqual(f.mensalidades);
        }
        conferidas++;
      }
    }
    expect(conferidas).toBe(298);
  });
});
