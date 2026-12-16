"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { soDigitos } from "@/lib/formatos";
import { bancoDaSessao, falha, falhaDoBanco, type Resposta } from "@/servidor/banco";
import { dentroDoLimite, exigirPessoa } from "@/servidor/sessao";

const Perfil = z.object({
  nome: z.string().trim().min(2, "Informe o seu nome.").max(80),
  whatsapp: z.string().transform(soDigitos)
    .refine((d) => d.length === 10 || d.length === 11, "Informe o WhatsApp com DDD."),
});

export async function salvarPerfil(_: Resposta | null, form: FormData): Promise<Resposta> {
  const pessoa = await exigirPessoa();
  const lido = Perfil.safeParse({ nome: form.get("nome"), whatsapp: form.get("whatsapp") });
  if (!lido.success) return falha(lido.error.issues[0].message);
  const { error } = await (await bancoDaSessao())
    .from("perfis").update(lido.data).eq("id", pessoa.id);
  if (error) return falhaDoBanco(error);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function trocarSenha(_: Resposta | null, form: FormData): Promise<Resposta> {
  const pessoa = await exigirPessoa();
  const lido = z
    .object({ atual: z.string().min(1), nova: z.string().min(10).max(72) })
    .safeParse({ atual: form.get("atual"), nova: form.get("nova") });
  if (!lido.success) return falha("A senha nova precisa de pelo menos 10 letras ou números.");
  if (!(await dentroDoLimite(`senha:${pessoa.id}`, 10, 900))) {
    return falha("Muitas tentativas. Espere alguns minutos.");
  }
  const banco = await bancoDaSessao();
  // Pede a senha atual: um computador esquecido aberto não basta para tomar a conta.
  const confere = await banco.auth.signInWithPassword({
    email: pessoa.email, password: lido.data.atual,
  });
  if (confere.error) return falha("A senha atual não confere.");
  const { error } = await banco.auth.updateUser({ password: lido.data.nova });
  if (error) return falha("Essa senha não foi aceita. Tente outra, diferente da atual.");
  // Quem troca a senha porque alguém a descobriu espera que esse alguém saia.
  await banco.auth.signOut({ scope: "others" });
  return { ok: true };
}
