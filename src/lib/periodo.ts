import { somarDias } from "@/motor";
import { dataBr, diasEntre, reais } from "./formatos";

/** O período da tela Vendas, sempre com outro do mesmo tamanho para comparar. */
export type Periodo = {
  chave: ChaveDoPeriodo;
  de: string; ate: string; antesDe: string; antesAte: string;
  /** "1 a 17 de dezembro" */
  nome: string; nomeAntes: string;
};
export const PERIODOS = [
  { chave: "hoje", nome: "Hoje" },
  { chave: "semana", nome: "7 dias" },
  { chave: "mes", nome: "Este mês" },
  { chave: "passado", nome: "Mês passado" },
  { chave: "trimestre", nome: "90 dias" },
  { chave: "datas", nome: "Escolher datas" },
] as const;
export type ChaveDoPeriodo = (typeof PERIODOS)[number]["chave"];
/** O banco recusa mais que isso. */
const MAXIMO_DE_DIAS = 366;

const MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];
const doisDigitos = (n: number) => String(n).padStart(2, "0");
const partes = (data: string) => data.split("-").map(Number) as [number, number, number];
const primeiroDia = (data: string) => `${data.slice(0, 8)}01`;
const dataCerta = (d: unknown): d is string =>
  typeof d === "string" && /^20\d\d-\d\d-\d\d$/.test(d) &&
  !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && new Date(`${d}T00:00:00Z`).toISOString().startsWith(d);

/** O mesmo dia no mês anterior. 31 de março vira 28 de fevereiro. */
function umMesAntes(data: string): string {
  const [ano, mes, dia] = partes(data);
  const ultimo = new Date(Date.UTC(ano, mes - 1, 0));
  return `${ultimo.getUTCFullYear()}-${doisDigitos(ultimo.getUTCMonth() + 1)}-${doisDigitos(Math.min(dia, ultimo.getUTCDate()))}`;
}

/** "17 de dezembro", "1 a 17 de dezembro", "28 de novembro a 4 de dezembro". */
export function nomeDoIntervalo(de: string, ate: string, hoje: string): string {
  const [anoDe, mesDe, diaDe] = partes(de);
  const [anoAte, mesAte, diaAte] = partes(ate);
  const anos = anoDe !== anoAte || anoAte !== partes(hoje)[0];
  if (anos && anoDe !== anoAte) return `${dataBr(de)} a ${dataBr(ate)}`;
  const fim = `${diaAte} de ${MESES[mesAte - 1]}${anos ? ` de ${anoAte}` : ""}`;
  if (de === ate) return fim;
  return mesDe === mesAte ? `${diaDe} a ${fim}` : `${diaDe} de ${MESES[mesDe - 1]} a ${fim}`;
}

/** Lê o período do endereço. O que não fizer sentido vira "Este mês". */
export function lerPeriodo(
  busca: { periodo?: unknown; de?: unknown; ate?: unknown }, hoje: string,
): Periodo {
  const montar = (chave: ChaveDoPeriodo, de: string, ate: string, antesDe: string, antesAte: string) => ({
    chave, de, ate, antesDe, antesAte,
    nome: nomeDoIntervalo(de, ate, hoje), nomeAntes: nomeDoIntervalo(antesDe, antesAte, hoje),
  });
  const emSeguida = (chave: ChaveDoPeriodo, de: string, ate: string) => {
    const dias = diasEntre(de, ate) + 1;
    return montar(chave, de, ate, somarDias(de, -dias), somarDias(de, -1));
  };

  switch (busca.periodo) {
    case "hoje": return emSeguida("hoje", hoje, hoje);
    case "semana": return emSeguida("semana", somarDias(hoje, -6), hoje);
    case "trimestre": return emSeguida("trimestre", somarDias(hoje, -89), hoje);
    case "passado": {
      const ate = somarDias(primeiroDia(hoje), -1);
      const antesAte = somarDias(primeiroDia(ate), -1);
      return montar("passado", primeiroDia(ate), ate, primeiroDia(antesAte), antesAte);
    }
    case "datas": {
      const { de, ate } = busca;
      if (dataCerta(de) && dataCerta(ate) && de <= ate && diasEntre(de, ate) < MAXIMO_DE_DIAS) {
        return emSeguida("datas", de, ate);
      }
    }
  }
  // Mês em andamento se compara com o mesmo pedaço do mês anterior.
  return montar("mes", primeiroDia(hoje), hoje, umMesAntes(primeiroDia(hoje)), umMesAntes(hoje));
}

/** O que os gráficos mostram: quantas vendas, ou a soma das mensalidades vendidas. */
export type Medida = "vendas" | "mensalidades";
export const escrever = (valor: number, medida: Medida) =>
  medida === "vendas" ? String(valor) : reais(valor);

export type VendasDoDia = { dia: string; vendas: number; mensalidades: number };
export type Ponto = { de: string; ate: string; vendas: number; mensalidades: number };

/** Junta os dias em colunas que caibam na tela: por dia, por semana ou por mês. */
export function emColunas(
  dias: VendasDoDia[], de: string, ate: string,
): { passo: "dia" | "semana" | "mês"; pontos: Ponto[] } {
  const total = diasEntre(de, ate) + 1;
  const passo = total <= 31 ? "dia" : total <= 120 ? "semana" : "mês";
  const pontos: Ponto[] = [];
  for (let inicio = de; inicio <= ate;) {
    const fimDoMes = somarDias(umMesDepois(primeiroDia(inicio)), -1);
    // A semana começa na segunda, e a primeira e a última podem vir incompletas.
    const diaDaSemana = (new Date(`${inicio}T00:00:00Z`).getUTCDay() + 6) % 7;
    const fim = passo === "dia" ? inicio : passo === "semana" ? somarDias(inicio, 6 - diaDaSemana) : fimDoMes;
    const corte = fim > ate ? ate : fim;
    const dentro = dias.filter((d) => d.dia >= inicio && d.dia <= corte);
    pontos.push({
      de: inicio, ate: corte,
      vendas: dentro.reduce((s, d) => s + d.vendas, 0),
      mensalidades: dentro.reduce((s, d) => s + d.mensalidades, 0),
    });
    inicio = somarDias(corte, 1);
  }
  return { passo, pontos };
}

function umMesDepois(primeiro: string): string {
  const [ano, mes] = partes(primeiro);
  return mes === 12 ? `${ano + 1}-01-01` : `${ano}-${doisDigitos(mes + 1)}-01`;
}

/** O total somado dia a dia, um número por dia do período. */
export function acumular(dias: VendasDoDia[], de: string, ate: string, medida: Medida): number[] {
  const porDia = new Map(dias.map((d) => [d.dia, d[medida]]));
  let soma = 0;
  return Array.from({ length: diasEntre(de, ate) + 1 }, (_, i) => (soma += porDia.get(somarDias(de, i)) ?? 0));
}

/** Topo redondo para o eixo: 7 vira 8, 23 vira 25, 4.130,00 vira 5.000,00. */
export function tetoDoEixo(maior: number): number {
  if (maior <= 4) return 4;
  const casa = 10 ** Math.floor(Math.log10(maior));
  for (const passo of [1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10]) {
    const teto = Math.round(passo * casa);
    if (teto >= maior && teto % 2 === 0) return teto;
  }
  return casa * 10;
}

export type Caminho = { chegaram: number; receberam: number; abriram: number; fecharam: number };
/** A frase que resume o caminho do cliente: quanto fecha e onde se perde mais gente. */
export function leituraDoCaminho(c: Caminho): string {
  if (c.chegaram === 0) return "Ninguém chegou nesse período.";
  const dez = Math.round((10 * c.fecharam) / c.chegaram);
  const fecham =
    c.fecharam === 0 ? "Ninguém que chegou nesse período fechou ainda."
      : dez === 0 ? "Menos de 1 em cada 10 clientes que chegaram já fechou."
        : `De cada 10 clientes que chegaram, ${dez} já ${dez === 1 ? "fechou" : "fecharam"}.`;
  const quedas = [
    { perda: c.chegaram - c.receberam, onde: "antes de receber a proposta. Cote mais rápido." },
    { perda: c.receberam - c.abriram, onde: "sem abrir a proposta. Chame no WhatsApp e confirme se chegou." },
    { perda: c.abriram - c.fecharam, onde: "depois de abrir a proposta. Ligue enquanto está quente." },
  ];
  const maior = quedas.reduce((a, b) => (b.perda > a.perda ? b : a));
  return maior.perda <= 0 ? fecham : `${fecham} Onde mais gente parou: ${maior.onde}`;
}
