"use server";

import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { bancoDaSessao, falha, type Resposta } from "@/servidor/banco";
import { dentroDoLimite, ipDeQuemChama, zerarLimite } from "@/servidor/sessao";

const Login = z.object({
  email: z.email().max(254).transform((e) => e.toLowerCase()),
  senha: z.string().min(1).max(200),
});

export async function entrar(_: Resposta | null, form: FormData): Promise<Resposta> {
  const lido = Login.safeParse({
    email: String(form.get("email") ?? "").trim(),
    senha: form.get("senha"),
  });
  if (!lido.success) return falha("Preencha o e-mail e a senha.");
  // Um escritório inteiro sai pelo mesmo IP: o limite apertado é por pessoa e zera quando
  // ela acerta. O do IP é folgado e segura quem testa uma senha em muitos e-mails.
  const ip = await ipDeQuemChama();
  const tentativas = `entrar:${ip}:${createHash("sha256").update(lido.data.email).digest("hex")}`;
  if (!(await dentroDoLimite(`entrar:${ip}`, 200, 900)) || !(await dentroDoLimite(tentativas, 10, 900))) {
    return falha("Muitas tentativas. Espere alguns minutos e tente de novo.");
  }

  const banco = await bancoDaSessao();
  const { data, error } = await banco.auth.signInWithPassword({
    email: lido.data.email,
    password: lido.data.senha,
  });
  // A mesma resposta para e-mail que não existe e senha errada.
  if (error) return falha("E-mail ou senha não conferem.");
  await zerarLimite(tentativas);

  const { data: perfil } = await banco
    .from("perfis").select("ativo").eq("id", data.user.id).maybeSingle();
  if (!perfil?.ativo) {
    await banco.auth.signOut({ scope: "local" });
    return falha("Esse acesso está desativado. Fale com o administrador.");
  }
  redirect("/");
}

export async function sair() {
  await (await bancoDaSessao()).auth.signOut({ scope: "local" });
  redirect("/entrar");
}
