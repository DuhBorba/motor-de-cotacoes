import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_DA_SESSAO } from "@/lib/cookie-da-sessao";

/**
 * Renova a sessão, manda para o login quem não entrou e define a CSP.
 *
 * O redirecionamento é conforto: cada página e cada action conferem de novo quem é a
 * pessoa, e o banco confere mais uma vez pela RLS.
 */
const PUBLICAS = [
  /^\/entrar$/, /^\/p\/[^/]+$/, /^\/cote(\/[^/]+)?$/, /^\/api\/site\/fipe$/,
];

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
  const seguir = () => {
    const cabecalhos = new Headers(pedido.headers);
    cabecalhos.set("Content-Security-Policy", csp);
    return NextResponse.next({ request: { headers: cabecalhos } });
  };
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

  const caminho = pedido.nextUrl.pathname;
  if (!data?.claims && !PUBLICAS.some((p) => p.test(caminho))) {
    if (caminho.startsWith("/api/")) {
      return NextResponse.json({ erro: "Entre para continuar." }, { status: 401 });
    }
    const destino = pedido.nextUrl.clone();
    // Quem chega na raiz sem login é cliente: vê a página de cotação, que leva à entrada.
    destino.pathname = caminho === "/" ? "/cote" : "/entrar";
    destino.search = "";
    return NextResponse.redirect(destino);
  }

  resposta.headers.set("Content-Security-Policy", csp);
  return resposta;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icon.svg|favicon.ico|robots.txt).*)"],
};
