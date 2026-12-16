import type { CookieOptionsWithName } from "@supabase/ssr";

/**
 * O padrão do Supabase deixa o JavaScript da página ler o cookie da sessão, porque supõe
 * um cliente no navegador. Aqui o navegador nunca fala com o banco, então não lê.
 */
export const COOKIE_DA_SESSAO: CookieOptionsWithName = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};
