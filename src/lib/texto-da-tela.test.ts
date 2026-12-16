import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

/** Convenção do projeto: texto que a pessoa lê não leva travessão. */
it("nenhuma tela tem travessão", () => {
  const arquivos = ["src/app", "src/componentes", "src/lib", "src/motor", "src/servidor", "supabase/migrations"]
    .flatMap((pasta) =>
      readdirSync(pasta, { recursive: true, withFileTypes: true })
        .filter((e) => e.isFile() && /\.(tsx?|sql)$/.test(e.name) && !e.name.includes(".test."))
        .map((e) => join(e.parentPath, e.name)),
    );
  expect(arquivos.length).toBeGreaterThan(50);
  const achados = arquivos.flatMap((arquivo) =>
    readFileSync(arquivo, "utf8").split("\n").flatMap((linha, i) =>
      // O nome das tabelas vem com travessão nos dados. Quem troca por vírgula pode citá-lo.
      /[—–]/.test(linha.replace(/\.replace\(\/.*?\/g?,/g, "")) ? [`${arquivo}:${i + 1}`] : [],
    ),
  );
  expect(achados).toEqual([]);
});
