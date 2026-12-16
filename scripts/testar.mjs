/**
 * Chama o Vitest com a letra do disco em maiúscula.
 *
 * No Windows, um terminal aberto em `c:` minúsculo faz o Vitest carregar duas cópias de si
 * mesmo, e todo arquivo falha com "no tests". Nos outros sistemas nada muda.
 *
 * Uso: node scripts/testar.mjs run src
 */
import { spawnSync } from "node:child_process";

const pasta = process.cwd().replace(/^[a-z]:/, (disco) => disco.toUpperCase());
const { status } = spawnSync(
  process.execPath,
  [`${pasta}/node_modules/vitest/vitest.mjs`, ...process.argv.slice(2)],
  { cwd: pasta, stdio: "inherit" },
);
process.exit(status ?? 1);
