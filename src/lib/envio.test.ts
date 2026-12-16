import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// O `vercel deploy` não segue o .gitignore: em 16/12/2026 ele levou os .env de produção
// junto com o código. Quem segura é o .vercelignore.
it.each([".gitignore", ".vercelignore"])("%s deixa todo .env fora do envio", (arquivo) => {
  const regras = readFileSync(arquivo, "utf8").split(/\r?\n/).map((l) => l.trim());
  expect(regras).toContain(".env*");
  // Só o modelo em branco pode voltar.
  const voltam = regras.filter((r) => r.startsWith("!") && r.includes(".env"));
  expect(voltam.filter((r) => r !== "!.env.local.example")).toEqual([]);
});
