/** Formatos de tela. Nada aqui calcula preço: isso é do motor. */

const REAIS = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function reais(centavos: number): string {
  return REAIS.format(centavos / 100).replace(/ /g, " ");
}

/** Pontos-base -> "7%", "3,5%". */
export const porcento = (bps: number) => `${String(bps / 100).replace(".", ",")}%`;

/** "R$ 77.829,00", "77829", "77829.50" -> centavos. Devolve null se não for valor. */
export function lerReais(texto: string): number | null {
  let limpo = texto.replace(/[R$\s ]/g, "");
  if (!/^\d[\d.,]*$/.test(limpo)) return null;
  if (limpo.includes(",")) {
    limpo = limpo.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(limpo)) {
    limpo = limpo.replace(/\./g, "");
  }
  if (!/^\d+(\.\d{0,2})?$/.test(limpo)) return null;
  const [inteiros, quebrados = ""] = limpo.split(".");
  const centavos = Number(inteiros) * 100 + Number(quebrados.padEnd(2, "0"));
  return Number.isSafeInteger(centavos) ? centavos : null;
}

/** Pontos de milhar e até dois centavos, sem mexer no que falta digitar. Null se passar de 9 dígitos. */
function arrumarReais(texto: string): string | null {
  const [inteiros, ...centavos] = texto.replace(/[^\d,]/g, "").split(",");
  const limpos = inteiros.replace(/^0+(?=\d)/, "");
  if (limpos.length > 9) return null;
  const milhares = limpos.replace(/\B(?=(\d{3})+$)/g, ".");
  return centavos.length ? `${milhares || "0"},${centavos.join("").slice(0, 2)}` : milhares;
}

/**
 * O campo de dinheiro a cada tecla: o texto arrumado e onde o cursor fica. O ponto que a tela pôs
 * não conta como letra, e `apagandoParaFrente` pula por cima dele. Null recusa a tecla.
 */
export function digitarReais(
  texto: string, cursor: number, apagandoParaFrente = false,
): { texto: string; cursor: number } | null {
  const arrumado = arrumarReais(texto);
  if (arrumado === null) return null;
  let faltam = (arrumarReais(texto.slice(0, cursor)) ?? "").replace(/\./g, "").length;
  let onde = 0;
  for (; faltam > 0 && onde < arrumado.length; onde++) if (arrumado[onde] !== ".") faltam--;
  if (apagandoParaFrente && arrumado[onde] === ".") onde++;
  return { texto: arrumado, cursor: onde };
}

export const soDigitos = (texto: string) => texto.replace(/\D/g, "");

export function celular(digitos: string): string {
  const d = soDigitos(digitos);
  if (d.length < 10) return d;
  const corte = d.length === 11 ? 7 : 6;
  return `(${d.slice(0, 2)}) ${d.slice(2, corte)}-${d.slice(corte, 11)}`;
}

export function placa(texto: string | null): string {
  if (!texto) return "Sem placa";
  return /^[A-Z]{3}\d{4}$/.test(texto) ? `${texto.slice(0, 3)}-${texto.slice(3)}` : texto;
}

/** A FIPE usa 32000 para zero km. */
export const ZERO_KM = 32000;
export function anoModelo(ano: number | null): string {
  if (ano === null) return "Ano não informado";
  return ano === ZERO_KM ? "Zero km" : String(ano);
}

/** Data pura `AAAA-MM-DD` -> `DD/MM/AAAA`, sem passar por fuso. */
export function dataBr(data: string): string {
  const [ano, mes, dia] = data.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

const FUSO = "America/Sao_Paulo";
const DATA_HORA = new Intl.DateTimeFormat("pt-BR", {
  timeZone: FUSO, day: "2-digit", month: "2-digit", year: "numeric",
  hour: "2-digit", minute: "2-digit",
});
/** Instante gravado em UTC -> horário de Brasília. */
export function dataHoraBr(instante: string): string {
  return DATA_HORA.format(new Date(instante)).replace(",", " às");
}

const DIA_ISO = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit",
});
export const hojeEmBrasilia = (agora = new Date()) => DIA_ISO.format(agora);

/** Dias inteiros entre duas datas puras (positivo se `ate` está no futuro). */
export function diasEntre(de: string, ate: string): number {
  return Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000);
}

/** "há 3 dias", "hoje". */
export function haQuanto(instante: string, hoje = hojeEmBrasilia()): string {
  const dias = diasEntre(hojeEmBrasilia(new Date(instante)), hoje);
  if (dias <= 0) return "hoje";
  return dias === 1 ? "ontem" : `há ${dias} dias`;
}

export const numeroCotacao = (numero: number) => String(numero).padStart(6, "0");

export function linkWhatsApp(digitos: string, texto: string): string {
  return `https://wa.me/55${soDigitos(digitos)}?text=${encodeURIComponent(texto)}`;
}

export const ESTADOS: Record<string, string> = {
  AC: "Acre", AL: "Alagoas", AM: "Amazonas", AP: "Amapá", BA: "Bahia", CE: "Ceará",
  DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão",
  MG: "Minas Gerais", MS: "Mato Grosso do Sul", MT: "Mato Grosso", PA: "Pará", PB: "Paraíba",
  PE: "Pernambuco", PI: "Piauí", PR: "Paraná", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte",
  RO: "Rondônia", RR: "Roraima", RS: "Rio Grande do Sul", SC: "Santa Catarina", SE: "Sergipe",
  SP: "São Paulo", TO: "Tocantins",
};

export const ETAPAS = ["novo_lead", "cotacao", "em_negociacao", "venda", "perdida"] as const;
export type Etapa = (typeof ETAPAS)[number];
export const NOME_ETAPA: Record<Etapa, string> = {
  novo_lead: "Novo lead",
  cotacao: "Cotação",
  em_negociacao: "Em negociação",
  venda: "Venda",
  perdida: "Perdida",
};

export const NOME_MOTIVO: Record<string, string> = {
  nao_coberto: "Sem plano para esse veículo",
  ano_nao_coberto: "Ano não coberto",
  sem_faixa: "Sem tabela de preços",
  acima_do_teto: "Acima do teto",
};
/** "Fora da tabela: acima do teto". Para onde o motivo aparece sem uma coluna que o explique. */
export const foraDaTabela = (motivo: string | null) => {
  const nome = NOME_MOTIVO[motivo ?? ""];
  return nome ? `Fora da tabela: ${nome.toLowerCase()}` : "Fora da tabela";
};

/** Quem chegou pelo site e parou no contato ainda não tem veículo. */
export const nomeDoVeiculo = (n: { marca: string | null; modelo: string | null }) =>
  n.marca ? `${n.marca} ${n.modelo}` : "Ainda não escolheu o veículo";

/** "Nome Novo!" -> "nome_novo", para o identificador de um cadastro novo. */
export function identificador(nome: string, separador = "_"): string {
  return nome
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, separador)
    .replace(new RegExp(`^\\${separador}+|\\${separador}+$`, "g"), "")
    .slice(0, 40);
}
