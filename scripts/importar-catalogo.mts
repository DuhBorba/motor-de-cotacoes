/**
 * Carrega o docs/teste/dados.json no banco, numa transação só.
 * Local:    npm run db:seed
 * Produção: node --env-file=.env.producao scripts/importar-catalogo.mts
 *
 * Recusa banco que já tem dados: nunca sobrescreve o que o administrador editou.
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { normalizar } from "../src/motor/normalizar.ts";

const url = process.env.SUPABASE_URL;
const chave = process.env.SUPABASE_SECRET_KEY;
if (!url || !chave) {
  console.error("Faltam SUPABASE_URL e SUPABASE_SECRET_KEY no arquivo de ambiente.");
  process.exit(1);
}

type Marca = { marca: string; marca_norm?: string };
const dados = JSON.parse(readFileSync("docs/teste/dados.json", "utf8")) as {
  listas_de_veiculos: Record<string, Record<string, Marca[]>>;
};
for (const lista of Object.values(dados.listas_de_veiculos)) {
  for (const marcas of Object.values(lista)) {
    for (const m of marcas) m.marca_norm = normalizar(m.marca);
  }
}

const banco = createClient(url, chave, { auth: { persistSession: false } });
const { data, error } = await banco.rpc("importar_catalogo", { p: dados });
if (error) {
  console.error(`Não importou: ${error.message}`);
  process.exit(1);
}
console.log("Catálogo importado:", data);
