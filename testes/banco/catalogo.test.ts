import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { cotar, type Catalogo, type EntradaCotacao, type TipoVeiculo } from "@/motor";
import { lerCatalogo } from "@/servidor/catalogo";
import { criarPessoa, type Pessoa } from "../apoio/banco";

type Caso = {
  id: string;
  titulo: string;
  entrada: EntradaCotacao;
  esperado: { planos?: unknown[] } & Record<string, unknown>;
};
const arquivo = JSON.parse(readFileSync("docs/teste/dados.json", "utf8")) as Catalogo & {
  casos_de_conferencia: { casos: Caso[] };
};

let vendedor: Pessoa;
beforeAll(async () => {
  vendedor = await criarPessoa("vendedor");
});

async function cotarPeloBanco(entrada: EntradaCotacao) {
  return cotar(await lerCatalogo(vendedor.banco, entrada), entrada);
}

describe("cotação lendo o banco, com login de vendedor", () => {
  it.each(arquivo.casos_de_conferencia.casos)("$id: $titulo", async ({ entrada, esperado }) => {
    const r = await cotarPeloBanco(entrada);
    const { planos, ...resto } = esperado;
    expect(r).toMatchObject(resto);
    if (r.status === "ok") {
      expect(
        r.planos.map(({ servicos, ...p }) => ({ ...p, qtd_servicos: servicos.length })),
      ).toMatchObject(planos ?? []);
    }
  });

  it("responde igual ao arquivo em 120 veículos de todas as tabelas", async () => {
    const UF: Record<string, string> = {
      sul: "RS", sudeste: "MG", centro_oeste: "DF", nordeste: "CE", norte: "AM",
    };
    const entradas: EntradaCotacao[] = [];
    for (const t of arquivo.tabelas) {
      const lista = arquivo.listas_de_veiculos[t.lista_de_veiculos]!;
      const modelos = Object.entries(lista).flatMap(([categoria, marcas]) =>
        marcas!.flatMap((m) =>
          [...m.versoes, ...m.familias.map((f) => `${f} qualquer 1.0`)].map((modelo) => ({
            tipo: (categoria === "moto" ? "moto" : "carro") as TipoVeiculo,
            marca: m.marca,
            modelo,
          })),
        ),
      );
      const passo = Math.floor(modelos.length / 20);
      for (let i = 0; i < 20; i++) {
        entradas.push({
          ...modelos[i * passo + (i % passo)],
          data: t.vigente_de,
          base: "parceiros-b",
          uf: UF[t.regional],
          ano_modelo: 2015,
          valor_fipe_centavos: 350_000 + i * 737_913,
          cupom_pct: [null, 5, 10, 15][i % 4],
        });
      }
    }
    expect(entradas).toHaveLength(120);
    const situacoes = new Set<string>();
    for (const entrada of entradas) {
      const peloBanco = await cotarPeloBanco(entrada);
      expect(peloBanco, JSON.stringify(entrada)).toEqual(cotar(arquivo, entrada));
      situacoes.add(peloBanco.status);
    }
    expect([...situacoes].sort()).toEqual(["fora_da_tabela", "ok"]);
  });

  it("sem estado, base com várias regionais pede o estado", async () => {
    const { entrada } = arquivo.casos_de_conferencia.casos[0];
    expect(await cotarPeloBanco({ ...entrada, uf: null })).toMatchObject({
      codigo: "uf_obrigatoria",
    });
  });
});
