"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { soDigitos } from "@/lib/formatos";
import { bancoDoServico, falha, falhaDoBanco, type Resposta } from "@/servidor/banco";
import { exigirAdmin } from "@/servidor/sessao";

/*
 * Conta de acesso só se mexe com a chave de serviço, que ignora a RLS. Por isso a
 * conferência de administrador vem antes de qualquer outra coisa.
 */

const Dados = {
  nome: z.string().trim().min(2, "Informe o nome.").max(80),
  whatsapp: z
    .string()
    .transform((w) => soDigitos(w) || null)
    .refine((d) => d === null || d.length === 10 || d.length === 11, "Informe o WhatsApp com DDD."),
  papel: z.enum(["admin", "vendedor"]),
  base_id: z.string().min(1, "Escolha a base.").max(60),
};

// Sem letra que se confunde (l, I, O, 0, 1): a senha costuma ser ditada.
const LETRAS = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
const senhaNova = () =>
  Array.from({ length: 14 }, () => LETRAS[randomInt(LETRAS.length)]).join("");

const Novo = z.object({ ...Dados, email: z.email("Esse e-mail não parece certo.").max(254) });

export async function criarUsuario(dados: z.input<typeof Novo>): Promise<Resposta<{ senha: string }>> {
  await exigirAdmin();
  const l = Novo.safeParse(dados);
  if (!l.success) return falha(l.error.issues[0].message);
  const { email: digitado, ...perfil } = l.data;
  const email = digitado.toLowerCase();
  const banco = bancoDoServico();
  const senha = senhaNova();
  const { data, error } = await banco.auth.admin.createUser({
    email, password: senha, email_confirm: true,
  });
  if (error) {
    return falha(
      error.code === "email_exists" ? "Já existe uma pessoa com esse e-mail." : "Não deu para criar o acesso.",
    );
  }
  const gravado = await banco.from("perfis").insert({ id: data.user.id, email, ...perfil });
  if (gravado.error) {
    // Sem perfil a conta não serve para nada: desfaz.
    await banco.auth.admin.deleteUser(data.user.id);
    return falhaDoBanco(gravado.error);
  }
  revalidatePath("/configuracao/usuarios");
  return { ok: true, senha };
}

const Edicao = z.object({ ...Dados, id: z.uuid(), ativo: z.boolean() });

export async function editarUsuario(dados: z.input<typeof Edicao>): Promise<Resposta> {
  const admin = await exigirAdmin();
  const l = Edicao.safeParse(dados);
  if (!l.success) return falha(l.error.issues[0].message);
  const { id, ...perfil } = l.data;
  // Assim sempre sobra pelo menos um administrador: quem está fazendo a mudança.
  if (id === admin.id && (!perfil.ativo || perfil.papel !== "admin")) {
    return falha("Você não pode tirar o seu próprio acesso de administrador.");
  }
  const banco = bancoDoServico();
  const { data, error } = await banco
    .from("perfis").update(perfil).eq("id", id).select("id").maybeSingle();
  if (error) return falhaDoBanco(error);
  if (!data) return falha("Pessoa não encontrada.");
  // O perfil desativado já fecha tudo pela RLS. O bloqueio impede também um login novo.
  const bloqueio = await banco.auth.admin.updateUserById(id, {
    ban_duration: perfil.ativo ? "none" : "876000h",
  });
  if (bloqueio.error) console.error("Bloqueio do login não aplicado:", bloqueio.error.message);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function gerarSenha(id: string): Promise<Resposta<{ senha: string }>> {
  const admin = await exigirAdmin();
  const lido = z.uuid().safeParse(id);
  if (!lido.success) return falha("Pessoa não encontrada.");
  if (lido.data === admin.id) return falha("Para a sua senha, use Meu perfil.");
  const senha = senhaNova();
  const { error } = await bancoDoServico().auth.admin.updateUserById(lido.data, { password: senha });
  if (error) return falha("Não deu para trocar a senha.");
  return { ok: true, senha };
}
