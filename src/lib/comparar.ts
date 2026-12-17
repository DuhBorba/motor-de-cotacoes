import { normalizar, type PlanoCotado } from "@/motor";

type Item = { nome: string; detalhe: string | null };
type Plano = Pick<PlanoCotado, "servicos" | "adicionais">;

/** O que um plano dá naquele assunto. Vazia quer dizer que não inclui. */
export type Celula = { texto: string; adicional: boolean }[];
export type Diferenca = { assunto: string; celulas: Celula[] };

/**
 * O que os planos têm de igual e o que muda de um para o outro, na ordem do cadastro.
 *
 * Os serviços vêm do cadastro como texto, sem dizer que "Terceiros até R$ 30 mil" e "Terceiros até
 * R$ 100 mil" são a mesma coisa. Aqui os parecidos dividem a linha, e cada plano mostra o próprio
 * texto. Serviço sem par fica sozinho, e o outro plano aparece como "não inclui".
 */
export function compararPlanos(planos: Plano[]): { comuns: Item[]; diferencas: Diferenca[] } {
  const temIgual = (p: Plano, s: Item) => p.servicos.some((x) => x.nome === s.nome && x.detalhe === s.detalhe);
  const comuns = (planos[0]?.servicos ?? []).filter((s) => planos.every((p) => temIgual(p, s)));

  const linhas: (Item | null)[][] = [];
  planos.forEach((p, i) => {
    let soltos = p.servicos.filter((s) => !planos.every((o) => temIgual(o, s)));
    // Do par mais certo para o menos: mesmo nome, só o número muda, mesmo assunto.
    for (const combina of [mesmoNome, mesmoMolde, mesmoAssunto]) {
      soltos = soltos.filter((s) => {
        const linha = linhas.find((l) => !l[i] && l.some((x) => x && combina(x.nome, s.nome)));
        if (linha) linha[i] = s;
        return !linha;
      });
    }
    for (const s of soltos) linhas.push(planos.map((_, j) => (j === i ? s : null)));
  });

  const diferencas = linhas.map((itens) => {
    const assunto = tituloDaLinha(itens.filter((x) => x !== null));
    return { assunto, nomes: itens.flatMap((x) => x?.nome ?? []), celulas: itens.map((x) => (x ? [celula(x, assunto)] : [])) };
  });

  // O adicional marcado também cobre. Sem ele, a linha diria "não inclui" de algo que está no preço.
  const marcados = planos.map((p) => p.adicionais.filter((a) => a.marcado).map((a) => a.nome));
  for (const nome of new Set(marcados.flat())) {
    const tem = marcados.map((m) => m.includes(nome));
    const linha = diferencas.find((d) => d.nomes.some((n) => mesmoAssunto(n, nome)));
    const item = { nome, detalhe: null };
    if (linha) {
      tem.forEach((sim, i) => sim && linha.celulas[i].push(celula(item, linha.assunto, true)));
    } else if (tem.every(Boolean)) {
      comuns.push({ nome, detalhe: "Adicional" });
    } else {
      const assunto = tituloDaLinha([item]);
      diferencas.push({ assunto, nomes: [nome], celulas: tem.map((sim) => (sim ? [celula(item, assunto, true)] : [])) });
    }
  }

  // Primeiro o que um tem e o outro não. Depois o que os dois têm com limite diferente.
  const falta = (d: Diferenca) => d.celulas.some((c) => c.length === 0);
  return {
    comuns,
    diferencas: [...diferencas.filter(falta), ...diferencas.filter((d) => !falta(d))]
      .map(({ assunto, celulas }) => ({ assunto, celulas })),
  };
}

const mesmoNome = (a: string, b: string) => a === b;
const molde = (nome: string) => nome.replace(/\d[\d.,]*/g, "#");
const mesmoMolde = (a: string, b: string) => molde(a) === molde(b);
const mesmoAssunto = (a: string, b: string) => {
  const deles = assuntos(b);
  return assuntos(a).some((x) => deles.includes(x));
};

const LIGACAO = new Set(["A", "O", "E", "DE", "DA", "DO", "DAS", "DOS", "EM", "ATE", "COM", "SEM", "POR", "MAIS"]);

/** A primeira palavra que diz alguma coisa em cada item do nome, sem plural: "Vidro lateral, para-brisa" dá VIDRO e PARABRISA. */
function assuntos(nome: string): string[] {
  return nome
    .replace(/\(.*?\)/g, " ").replace(/(R\$ ?)?\d[\d.,]*\p{L}*/gu, " ")
    .split(":")[0].split(/,| e /)
    .flatMap((item) => item.split(/[\s/+]+/).map(normalizar).find((p) => p && !LIGACAO.has(p)) ?? [])
    .map((p) => (p.length > 3 ? p.replace(/S$/, "") : p));
}

/** O começo que os nomes têm em comum, ou o que vem antes dos dois pontos. */
function tituloDaLinha(itens: Item[]): string {
  const nomes = [...new Set(itens.map((x) => x.nome))];
  const antes = (nome: string) => nome.split(/:\s/)[0];
  if (nomes.length === 1) return itens.some((x) => x.detalhe) ? nomes[0] : antes(nomes[0]);
  const palavras = nomes.map((n) => n.split(" "));
  const muda = palavras[0].findIndex((p, i) => palavras.some((o) => o[i] !== p));
  const iguais = muda < 0 ? palavras[0] : palavras[0].slice(0, muda);
  while (iguais.length && LIGACAO.has(normalizar(iguais[iguais.length - 1]))) iguais.pop();
  return iguais.join(" ").replace(/:$/, "") || nomes.map(antes).sort((a, b) => a.length - b.length)[0];
}

/** O texto do plano sem repetir o título da linha. */
function celula(item: Item, assunto: string, adicional = false): Celula[number] {
  const resto = item.nome.startsWith(assunto) ? item.nome.slice(assunto.length).replace(/^:/, "").trim() : item.nome;
  const texto = [resto, item.detalhe].filter(Boolean).join(": ") || "Inclui";
  return { texto: texto[0].toUpperCase() + texto.slice(1), adicional };
}
