/** Páginas e rotas que funcionam sem login. O resto nasce fechado. */
const PUBLICAS = [
  /^\/entrar$/, /^\/p\/[^/]+$/, /^\/cote(\/[^/]+)?$/, /^\/api\/site\/fipe$/,
];

/** As telas do sistema. Pasta nova em `app/(app)` entra aqui, e o teste cobra. */
export const PARTES_DO_SISTEMA = ["vendas", "negociacoes", "cotacoes", "perfil", "configuracao"];

export type Rumo = "seguir" | "site" | "entrar" | "recusar" | "inexistente";

/** Para onde vai quem não entrou. Só o que está na lista de públicas segue adiante. */
export function rumoDoVisitante(caminho: string): Rumo {
  if (PUBLICAS.some((p) => p.test(caminho))) return "seguir";
  if (caminho === "/") return "site";
  if (caminho.startsWith("/api/")) return "recusar";
  return PARTES_DO_SISTEMA.includes(caminho.split("/")[1]) ? "entrar" : "inexistente";
}
