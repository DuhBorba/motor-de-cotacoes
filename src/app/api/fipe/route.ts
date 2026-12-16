import { NextResponse, type NextRequest } from "next/server";
import { FipeIndisponivel, consultarFipe, lerConsulta } from "@/servidor/fipe";
import { dentroDoLimite, pessoaLogada } from "@/servidor/sessao";

/** Consulta da equipe. A do site é outra rota, com teto próprio. Só leitura. */
export async function GET(req: NextRequest) {
  const pessoa = await pessoaLogada();
  if (!pessoa) return NextResponse.json({ erro: "Entre para continuar." }, { status: 401 });

  const lido = lerConsulta(req.nextUrl.searchParams);
  if (!lido.success) return NextResponse.json({ erro: "Consulta inválida." }, { status: 400 });
  if (!(await dentroDoLimite(`fipe:${pessoa.id}`, 300, 3600))) {
    return NextResponse.json({ erro: "Muitas consultas seguidas." }, { status: 429 });
  }
  try {
    return NextResponse.json(await consultarFipe(lido.data));
  } catch (e) {
    if (!(e instanceof FipeIndisponivel)) throw e;
    return NextResponse.json({ erro: "A FIPE não respondeu." }, { status: 503 });
  }
}
