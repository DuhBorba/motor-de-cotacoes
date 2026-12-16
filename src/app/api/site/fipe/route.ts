import { NextResponse, type NextRequest } from "next/server";
import { FipeIndisponivel, consultarFipe, lerConsulta } from "@/servidor/fipe";
import { dentroDoLimite, ipDeQuemChama } from "@/servidor/sessao";

const UM_DIA = 86_400;

/**
 * Consulta da página pública, sem login. A FIPE aceita 500 buscas por dia para todo mundo,
 * então o site tem dois tetos: por visitante e, no total, 300 buscas novas por dia. As
 * outras 200 ficam para a equipe. Busca repetida sai da cópia e não conta.
 */
export async function GET(req: NextRequest) {
  const lido = lerConsulta(req.nextUrl.searchParams);
  if (!lido.success || lido.data.tipo === "caminhao") {
    return NextResponse.json({ erro: "Consulta inválida." }, { status: 400 });
  }
  if (!(await dentroDoLimite(`fipe-site:${await ipDeQuemChama()}`, 120, UM_DIA))) {
    return NextResponse.json({ erro: "Muitas consultas seguidas." }, { status: 429 });
  }
  const { tipo, marca = "", modelo = "", ano = "" } = lido.data;
  const nova = await dentroDoLimite(`fipe-busca:${tipo}/${marca}/${modelo}/${ano}`, 1, UM_DIA);
  if (nova && !(await dentroDoLimite("fipe-site-no-dia", 300, UM_DIA))) {
    return NextResponse.json({ erro: "A FIPE não respondeu." }, { status: 503 });
  }
  try {
    return NextResponse.json(await consultarFipe(lido.data));
  } catch (e) {
    if (!(e instanceof FipeIndisponivel)) throw e;
    return NextResponse.json({ erro: "A FIPE não respondeu." }, { status: 503 });
  }
}
