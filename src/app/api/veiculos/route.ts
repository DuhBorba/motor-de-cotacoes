import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { normalizar } from "@/motor";
import { bancoDaSessao } from "@/servidor/banco";
import { pessoaLogada } from "@/servidor/sessao";

const Pedido = z.object({
  tipo: z.enum(["carro", "moto"]),
  marca: z.string().max(80).optional(),
});

/** Sugestões da nossa lista de veículos, para quem digita à mão sem a FIPE. */
export async function GET(req: NextRequest) {
  if (!(await pessoaLogada())) {
    return NextResponse.json({ erro: "Entre para continuar." }, { status: 401 });
  }
  const lido = Pedido.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!lido.success) return NextResponse.json({ opcoes: [] });

  const banco = await bancoDaSessao();
  const { tipo, marca } = lido.data;
  const porTipo = banco
    .from("lista_marcas")
    .select("marca, versoes, categorias!inner(tipo_veiculo)")
    .eq("categorias.tipo_veiculo", tipo);
  const { data } = await (marca ? porTipo.eq("marca_norm", normalizar(marca)) : porTipo);

  const nomes = new Set((data ?? []).flatMap((m) => (marca ? m.versoes : [m.marca])));
  return NextResponse.json({
    opcoes: [...nomes].map((n) => n.trim()).sort((a, b) => a.localeCompare(b, "pt-BR")),
  });
}
