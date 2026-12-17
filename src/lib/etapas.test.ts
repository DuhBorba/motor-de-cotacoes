import { describe, expect, it } from "vitest";
import { proximoPasso, travaDaEtapa, type Andamento } from "./etapas";
import { ETAPAS, type Etapa } from "./formatos";

const HOJE = "2026-12-17";
const SEM: Andamento = { temVeiculo: true, temCotacao: false, validade: null };
const FORA: Andamento = { temVeiculo: true, temCotacao: true, validade: null };
const VENCIDA: Andamento = { temVeiculo: true, temCotacao: true, validade: "2026-12-16" };
const VALIDA: Andamento = { temVeiculo: true, temCotacao: true, validade: HOJE };
const livres = (atual: Etapa, a: Andamento) =>
  ETAPAS.filter((e) => e !== atual && !travaDaEtapa(e, atual, a, HOJE));

describe("etapas que dá para escolher", () => {
  it.each([
    ["sem cotação, só perde", "novo_lead", SEM, ["perdida"]],
    ["fora da tabela, só perde", "cotacao", FORA, ["perdida"]],
    ["proposta vencida negocia, mas não fecha", "cotacao", VENCIDA, ["em_negociacao", "perdida"]],
    ["proposta que vence hoje ainda fecha", "cotacao", VALIDA, ["em_negociacao", "venda", "perdida"]],
    ["em negociação volta para Cotação", "em_negociacao", VALIDA, ["cotacao", "venda", "perdida"]],
    ["perdida sem cotação volta a ser lead", "perdida", SEM, ["novo_lead"]],
    ["perdida com cotação não volta a ser lead", "perdida", VALIDA, ["cotacao", "em_negociacao", "venda"]],
    ["venda pode ser desfeita", "venda", VALIDA, ["cotacao", "em_negociacao", "perdida"]],
  ] as const)("%s", (_, atual, a, esperado) => expect(livres(atual, a)).toEqual(esperado));
});

it("sempre diz o próximo passo, menos na venda fechada", () => {
  for (const a of [SEM, FORA, VENCIDA, VALIDA]) {
    for (const e of ETAPAS) expect(proximoPasso(e, a, HOJE) === null, e).toBe(e === "venda");
  }
  expect(proximoPasso("novo_lead", { ...SEM, temVeiculo: false }, HOJE)).toContain("Complete o veículo");
  expect(proximoPasso("cotacao", VALIDA, HOJE)).toContain("Envie a proposta");
  expect(proximoPasso("cotacao", { ...VALIDA, abriu: true }, HOJE)).toContain("chame agora");
});
