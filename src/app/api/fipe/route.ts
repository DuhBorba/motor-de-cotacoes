import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  FipeIndisponivel, anosDaFipe, marcasDaFipe, modelosDaFipe, precoDaFipe,
} from "@/servidor/fipe";
import { dentroDoLimite, pessoaLogada } from "@/servidor/sessao";

const Codigo = z.string().regex(/^\d{1,8}$/);
const Pedido = z.object({
  tipo: z.enum(["carro", "moto", "caminhao"]),
  marca: Codigo.optional(),
  modelo: Codigo.optional(),
  ano: z.string().regex(/^\d{1,5}-\d{1,2}$/).optional(),
});

/** marcas -> modelos -> anos -> preço, conforme o que vier preenchido. Só leitura. */
export async function GET(req: NextRequest) {
  const pessoa = await pessoaLogada();
  if (!pessoa) return NextResponse.json({ erro: "Entre para continuar." }, { status: 401 });

  const lido = Pedido.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!lido.success) return NextResponse.json({ erro: "Consulta inválida." }, { status: 400 });
  if (!(await dentroDoLimite(`fipe:${pessoa.id}`, 300, 3600))) {
    return NextResponse.json({ erro: "Muitas consultas seguidas." }, { status: 429 });
  }

  const { tipo, marca, modelo, ano } = lido.data;
  try {
    if (marca && modelo && ano) {
      return NextResponse.json({ preco: await precoDaFipe(tipo, marca, modelo, ano) });
    }
    const opcoes =
      marca && modelo
        ? await anosDaFipe(tipo, marca, modelo)
        : marca
          ? await modelosDaFipe(tipo, marca)
          : await marcasDaFipe(tipo);
    return NextResponse.json({ opcoes });
  } catch (e) {
    if (!(e instanceof FipeIndisponivel)) throw e;
    return NextResponse.json({ erro: "A FIPE não respondeu." }, { status: 503 });
  }
}
