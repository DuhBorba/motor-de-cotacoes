/**
 * Preenche o .env.local com o Supabase LOCAL, sem mostrar nenhum valor.
 * Uso: npm run env:local (depois de `npx supabase start`).
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const ARQUIVO = ".env.local";

const saida = execFileSync(
  process.execPath,
  ["node_modules/supabase/dist/supabase.js", "status", "-o", "env"],
  { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
);
const status = Object.fromEntries(
  [...saida.matchAll(/^([A-Z0-9_]+)="?(.*?)"?\r?$/gm)].map(([, nome, valor]) => [nome, valor]),
);

const novos = {
  SUPABASE_URL: status.API_URL,
  SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY ?? status.ANON_KEY,
  SUPABASE_SECRET_KEY: status.SECRET_KEY ?? status.SERVICE_ROLE_KEY,
  APP_URL: "http://localhost:3000",
  TESTE_ADMIN_EMAIL: "admin@exemplo.com.br",
  TESTE_VENDEDOR_EMAIL: "vendedor@exemplo.com.br",
};

const faltando = Object.keys(novos).filter((nome) => !novos[nome]);
if (faltando.length > 0) {
  console.error(`O Supabase local não informou: ${faltando.join(", ")}. Ele está no ar?`);
  process.exit(1);
}

// Mantém o que a pessoa já tinha e que este script não gerencia.
const anteriores = existsSync(ARQUIVO)
  ? readFileSync(ARQUIVO, "utf8")
      .split(/\r?\n/)
      .filter((l) => l.trim() && !Object.keys(novos).some((n) => l.startsWith(`${n}=`)))
  : [];
const linhas = [...anteriores, ...Object.entries(novos).map(([n, v]) => `${n}=${v}`)];
writeFileSync(ARQUIVO, `${linhas.join("\n")}\n`);
console.log(`${ARQUIVO} pronto: ${Object.keys(novos).join(", ")}`);
