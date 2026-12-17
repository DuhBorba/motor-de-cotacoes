"use client";

import {
  Building2, ChartColumn, CirclePlus, CircleUser, ClipboardCheck, CopyPlus, House, LogOut, MapPinned,
  Menu as Barras, ReceiptText, ShieldCheck, SquareKanban, Table2, UsersRound, Wrench, X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Abrindo, Correndo } from "./interativos";
import { Marca } from "./marca";

const GRUPOS = [
  { nome: null, itens: [{ href: "/", nome: "Início", Icone: House }] },
  {
    nome: "Negociações",
    itens: [
      { href: "/negociacoes", nome: "Funil", Icone: SquareKanban },
      { href: "/negociacoes/nova", nome: "Nova negociação", Icone: CirclePlus },
    ],
  },
  {
    nome: "Cotações",
    itens: [{ href: "/cotacoes", nome: "Histórico e propostas", Icone: ReceiptText }],
  },
];
/** Os números da equipe ficam logo abaixo do Início, só para quem administra. */
const GRUPOS_DO_ADMIN = [
  { nome: null, itens: [...GRUPOS[0].itens, { href: "/vendas", nome: "Vendas", Icone: ChartColumn }] }, ...GRUPOS.slice(1),
];
const CONFIGURACAO = {
  nome: "Configuração",
  itens: [
    { href: "/configuracao/regionais", nome: "Regionais", Icone: MapPinned },
    { href: "/configuracao/bases", nome: "Bases", Icone: Building2 },
    { href: "/configuracao/servicos", nome: "Serviços", Icone: Wrench },
    { href: "/configuracao/adicionais", nome: "Adicionais", Icone: CopyPlus },
    { href: "/configuracao/planos", nome: "Planos", Icone: ShieldCheck },
    { href: "/configuracao/tabelas", nome: "Tabelas de preços", Icone: Table2 },
    { href: "/configuracao/usuarios", nome: "Usuários", Icone: UsersRound },
    { href: "/configuracao/conferencia", nome: "Conferência", Icone: ClipboardCheck },
  ],
};

export function Menu({
  pessoa, sair,
}: {
  pessoa: { nome: string; papel: "admin" | "vendedor"; base: string };
  sair: () => Promise<void>;
}) {
  const caminho = usePathname();
  const [aberto, setAberto] = useState(false);
  const grupos = pessoa.papel === "admin" ? [...GRUPOS_DO_ADMIN, CONFIGURACAO] : GRUPOS;
  // O item mais específico que casa com o endereço é o ativo.
  const ativo = grupos
    .flatMap((g) => g.itens)
    .filter((i) => caminho === i.href || (i.href !== "/" && caminho.startsWith(`${i.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <>
      <div className="nao-imprime sticky top-0 z-30 flex items-center justify-between border-b border-linha bg-papel px-4 py-2 lg:hidden">
        <Link href="/" aria-label="Ir para o Início"><Marca altura={28} /></Link>
        <button
          type="button" className="botao-icone" aria-expanded={aberto} aria-controls="menu"
          onClick={() => setAberto(!aberto)}
        >
          {aberto ? <X size={22} aria-hidden /> : <Barras size={22} aria-hidden />}
          <span className="sr-only">{aberto ? "Fechar o menu" : "Abrir o menu"}</span>
        </button>
      </div>
      {aberto && (
        <button
          type="button" aria-label="Fechar o menu" onClick={() => setAberto(false)}
          className="fixed inset-0 z-30 bg-tinta/50 lg:hidden"
        />
      )}
      <nav
        id="menu" aria-label="Principal"
        className={`nao-imprime ${aberto ? "flex" : "hidden"} fixed inset-y-0 left-0 z-40 w-[min(300px,86vw)] flex-col overflow-y-auto border-r border-linha bg-papel lg:sticky lg:top-0 lg:z-10 lg:flex lg:h-dvh lg:w-[246px] lg:flex-none`}
      >
        <Link href="/" className="px-6.5 pb-3 pt-6" aria-label="Ir para o Início"><Marca /></Link>
        <div className="grow px-3 pb-4">
          {grupos.map((g) => (
            <div key={g.nome ?? "inicio"}>
              {g.nome && (
                <p className="miudo px-3.5 pb-1.5 pt-5">{g.nome}</p>
              )}
              {g.itens.map(({ href, nome, Icone }) => (
                <Link
                  key={href} href={href} onClick={() => setAberto(false)}
                  aria-current={ativo === href ? "page" : undefined}
                  className={`relative mb-0.5 flex min-h-[42px] items-center gap-3 rounded-campo px-3.5 py-1.5 lg:min-h-[38px] ${
                    ativo === href
                      ? "bg-fundo font-semibold before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-tinta"
                      : "font-medium text-texto hover:bg-chao"
                  }`}
                >
                  <Icone size={17} strokeWidth={ativo === href ? 2.4 : 1.9} aria-hidden className="flex-none" />
                  {nome}
                  <Abrindo />
                </Link>
              ))}
            </div>
          ))}
        </div>
        <div className="border-t border-linha p-3">
          <Link
            href="/perfil" onClick={() => setAberto(false)}
            className="flex items-center gap-2.5 rounded-campo px-3 py-2 hover:bg-chao"
          >
            <CircleUser size={22} aria-hidden className="flex-none text-texto" />
            <span className="leading-tight">
              <span className="block truncate font-medium">{pessoa.nome}</span>
              <span className="block truncate text-[13px] text-fraco">
                {pessoa.papel === "admin" ? "Administrador" : "Vendas"}, {pessoa.base}
              </span>
            </span>
          </Link>
          <form action={sair}>
            <Sair />
          </form>
        </div>
      </nav>
    </>
  );
}

function Sair() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit" disabled={pending} aria-busy={pending}
      className="relative flex min-h-[38px] w-full items-center gap-2.5 rounded-campo px-3 py-1.5 font-medium hover:bg-chao"
    >
      <LogOut size={18} aria-hidden className="ml-0.5 mr-0.5 text-texto" /> {pending ? "Saindo..." : "Sair"}
      <Correndo ativa={pending} />
    </button>
  );
}
