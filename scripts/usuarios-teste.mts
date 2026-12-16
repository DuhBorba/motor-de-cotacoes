/**
 * Cria (ou troca a senha de) um administrador e um vendedor de demonstração.
 * Local:    npm run usuarios:teste
 * Produção: node --env-file=.env.producao scripts/usuarios-teste.mts
 *
 * A senha nasce aleatória e vai para o arquivo .env.acessos, fora do Git. Ela não
 * aparece no terminal.
 */
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: chave } = process.env;
const contas = [
  {
    email: process.env.TESTE_ADMIN_EMAIL,
    nome: "Ana Administradora",
    papel: "admin",
    base_id: "ligados-internos",
    whatsapp: "11900000001",
  },
  {
    email: process.env.TESTE_VENDEDOR_EMAIL,
    nome: "Vitor Vendedor",
    papel: "vendedor",
    base_id: "ligados-internos",
    whatsapp: "11900000002",
  },
];
if (!url || !chave || contas.some((c) => !c.email)) {
  console.error("Preencha a URL, a chave secreta e os dois TESTE_*_EMAIL no arquivo de ambiente.");
  process.exit(1);
}

const banco = createClient(url, chave, { auth: { persistSession: false } });
const { data: existentes, error: erroLista } = await banco.from("perfis").select("id, email");
if (erroLista) throw new Error(erroLista.message);

const linhas: string[] = [`# Acessos de demonstração de ${url}`];
for (const { email, ...perfil } of contas) {
  const senha = randomBytes(9).toString("base64url");
  let id = existentes.find((p) => p.email === email)?.id as string | undefined;
  if (id) {
    const { error } = await banco.auth.admin.updateUserById(id, { password: senha });
    if (error) throw new Error(error.message);
  } else {
    const { data, error } = await banco.auth.admin.createUser({
      email,
      password: senha,
      email_confirm: true,
    });
    if (error) throw new Error(error.message);
    id = data.user.id;
  }
  const { error } = await banco.from("perfis").upsert({ id, email, ativo: true, ...perfil });
  if (error) throw new Error(error.message);
  linhas.push(`${perfil.papel.toUpperCase()}_EMAIL=${email}`, `${perfil.papel.toUpperCase()}_SENHA=${senha}`);
}
writeFileSync(".env.acessos", `${linhas.join("\n")}\n`);
console.log("Usuários prontos. E-mails e senhas em .env.acessos");
