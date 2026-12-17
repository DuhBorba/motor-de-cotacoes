import { readFileSync, readdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { entrar } from "./apoio";

/** Endereço é texto que qualquer um escreve. Valor torto é ignorado, nunca derruba a tela. */
const PASTA = "src/app/(app)";
// A lista de telas sai do código: a próxima que ler o endereço entra aqui sozinha.
const TELAS = readdirSync(PASTA, { recursive: true, encoding: "utf8" })
  .map((arquivo) => arquivo.replaceAll("\\", "/"))
  .filter((a) => a.endsWith("page.tsx") && !a.includes("["))
  .filter((a) => readFileSync(`${PASTA}/${a}`, "utf8").includes("searchParams"))
  .map((a) => `/${a.replace(/\/?page\.tsx$/, "")}`);
const CAMPOS = [
  "vendas", "busca", "ordem", "novo_lead", "cotacao", "venda", "periodo", "de", "ate", "vendedor", "base", "tipo",
  "origem", "medida", "caso", "situacao", "pagina",
];
const TORTOS = [
  "-".repeat(36), "a".repeat(36), "a".repeat(300), "__proto__", "\u0000", "'", '"),or(id.neq.0', "%", "\\", "-1", "1e99",
  "9".repeat(30), "0000-00-00", "😀",
];

test("endereço adulterado não derruba nenhuma tela", async ({ page }) => {
  await entrar(page, "ADMIN");
  expect(TELAS).toEqual(expect.arrayContaining(["/negociacoes", "/vendas", "/cotacoes", "/negociacoes/nova"]));
  const caiu: string[] = [];
  for (const tela of TELAS) {
    for (const torto of TORTOS) {
      for (const campos of [CAMPOS.map((c) => [c, torto]), [["busca", torto], ["busca", torto]]]) {
        const r = await page.request.get(`${tela}?${new URLSearchParams(campos)}`);
        if (r.status() !== 200) caiu.push(`${r.status()} ${tela} com ${JSON.stringify(torto.slice(0, 40))}`);
      }
    }
  }
  expect(caiu).toEqual([]);
});
