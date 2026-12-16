import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const caminho = (relativo: string) => fileURLToPath(new URL(relativo, import.meta.url));

export default defineConfig({
  resolve: {
    alias: { "@": caminho("./src"), "server-only": caminho("./testes/apoio/vazio.ts") },
  },
  test: {
    include: ["src/**/*.test.ts", "testes/**/*.test.ts"],
    // Os testes de banco dividem o mesmo catálogo: um arquivo por vez.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
