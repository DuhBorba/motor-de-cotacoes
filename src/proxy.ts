import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_DA_SESSAO } from "@/lib/cookie-da-sessao";
import { rumoDoVisitante } from "@/lib/enderecos";

/**
 * Renova a sessão, manda para o login quem não entrou e define a CSP.
 *
 * O redirecionamento é conforto: cada página e cada action conferem de novo quem é a
 * pessoa, e o banco confere mais uma vez pela RLS.
 */

function politica(nonce: string): string {
  const dev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export async function proxy(pedido: NextRequest) {
  const csp = politica(Buffer.from(crypto.randomUUID()).toString("base64"));
  const comPolitica = () => {
    const headers = new Headers(pedido.headers);
    headers.set("Content-Security-Policy", csp);
    return { request: { headers } };
  };
  const seguir = () => NextResponse.next(comPolitica());
  let resposta = seguir();

  const url = process.env.SUPABASE_URL;
  const chave = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !chave) throw new Error("Faltam SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY.");

  const banco = createServerClient(url, chave, {
    cookieOptions: COOKIE_DA_SESSAO,
    cookies: {
      getAll: () => pedido.cookies.getAll(),
      setAll: (novos) => {
        for (const { name, value } of novos) pedido.cookies.set(name, value);
        resposta = seguir();
        for (const { name, value, options } of novos) resposta.cookies.set(name, value, options);
      },
    },
  });
  const { data } = await banco.auth.getClaims();

  const rumo = data?.claims ? "seguir" : rumoDoVisitante(pedido.nextUrl.pathname);
  if (rumo === "recusar") {
    return NextResponse.json({ erro: "Entre para continuar." }, { status: 401 });
  }
  if (rumo !== "seguir") {
    const destino = pedido.nextUrl.clone();
    destino.search = "";
    if (rumo === "entrar") {
      destino.pathname = "/entrar";
      return NextResponse.redirect(destino);
    }
    // A página principal é a do cliente; para quem já entrou, a raiz é o Início. Endereço que
    // não é de ninguém vai para um que não existe, e o Next responde 404.
    destino.pathname = rumo === "site" ? "/cote" : "/endereco-que-nao-existe";
    resposta = NextResponse.rewrite(destino, comPolitica());
  }

  resposta.headers.set("Content-Security-Policy", csp);
  return resposta;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icon.svg|favicon.ico|robots.txt).*)"],
};
