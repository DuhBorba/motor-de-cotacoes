"use server";

import { z } from "zod";
import { bancoDoServico } from "@/servidor/banco";
import { dentroDoLimite, ipDeQuemChama, pessoaLogada } from "@/servidor/sessao";

/** Conta a visita do cliente. Quem está logado no sistema não conta: é a equipe conferindo. */
export async function registrarVisita(token: string): Promise<void> {
  const lido = z.uuid().safeParse(token);
  if (!lido.success || (await pessoaLogada())) return;
  if (!(await dentroDoLimite(`visita:${await ipDeQuemChama()}`, 30, 60))) return;
  const { error } = await bancoDoServico().rpc("registrar_visita", { p_token: lido.data });
  if (error) console.error("Visita não registrada:", error.message);
}
