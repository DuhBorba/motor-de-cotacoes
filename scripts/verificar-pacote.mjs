// Procura segredo no JavaScript que vai para o navegador. Rode depois do `npm run build`.
// Mostra o arquivo e o nome do que achou, nunca o valor.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const PASTA = ".next/static";
const NOMES = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY", "FIPE_TOKEN"];
const FORMATOS = [
  ["chave secreta do Supabase", /sb_secret_[A-Za-z0-9_-]{10,}/],
  ["chave pública do Supabase", /sb_publishable_[A-Za-z0-9_-]{10,}/],
  ["token JWT", /eyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\./],
];

const arquivos = readdirSync(PASTA, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && /\.(js|css|map|json)$/.test(e.name))
  .map((e) => join(e.parentPath, e.name));
if (arquivos.length < 5) {
  console.error(`Só ${arquivos.length} arquivos em ${PASTA}. Rode \`npm run build\` antes.`);
  process.exit(1);
}

const achados = [];
for (const arquivo of arquivos) {
  const texto = readFileSync(arquivo, "utf8");
  for (const nome of NOMES) {
    const valor = process.env[nome];
    if (texto.includes(nome)) achados.push(`${arquivo}: cita a variável ${nome}`);
    if (valor && texto.includes(valor)) achados.push(`${arquivo}: contém o valor de ${nome}`);
  }
  for (const [nome, formato] of FORMATOS) {
    if (formato.test(texto)) achados.push(`${arquivo}: parece ter uma ${nome}`);
  }
}
if (achados.length) {
  console.error(`Segredo no navegador:\n${achados.join("\n")}`);
  process.exit(1);
}
console.log(`${arquivos.length} arquivos do navegador, nenhum segredo.`);
