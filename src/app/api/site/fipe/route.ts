import { NextResponse, type NextRequest } from "next/server";
import { FipeIndisponivel, consultarFipe, lerConsulta } from "@/servidor/fipe";
import { dentroDoLimite, ipDeQuemChama } from "@/servidor/sessao";
import { buscaDoSite } from "@/servidor/site";

const UM_DIA = 86_400;

/** Consulta da página pública, sem login. Tem teto por visitante e o teto do dia, em `buscaDoSite`. */
export async function GET(req: NextRequest) {
  const lido = lerConsulta(req.nextUrl.searchParams);
  if (!lido.success || lido.data.tipo === "caminhao") {
    return NextResponse.json({ erro: "Consulta inválida." }, { status: 400 });
  }
  if (!(await dentroDoLimite(`fipe-site:${await ipDeQuemChama()}`, 120, UM_DIA))) {
    return NextResponse.json({ erro: "Muitas consultas seguidas." }, { status: 429 });
  }
  try {
    return NextResponse.json(await buscaDoSite(lido.data, () => consultarFipe(lido.data)));
  } catch (e) {
    if (!(e instanceof FipeIndisponivel)) throw e;
    return NextResponse.json({ erro: "A FIPE não respondeu." }, { status: 503 });
  }
}
