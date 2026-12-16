import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Topo } from "@/componentes/marca";
import { pessoaLogada } from "@/servidor/sessao";
import { FormularioDeLogin } from "./formulario";

export const metadata: Metadata = { title: "Entrar" };

export default async function Entrar() {
  if (await pessoaLogada()) redirect("/");
  return (
    <main className="min-h-dvh pb-16">
      <Topo volta />
      <section className="recibo mx-auto -mt-6 w-[min(420px,calc(100vw-28px))] before:hidden">
        <div>
          <div className="pista" />
          <div className="px-6 pb-5 pt-6 sm:px-8">
            <h1>Entrar</h1>
            <p className="mb-6 mt-1 text-texto">
              Use o e-mail da sua equipe. Quem cria a conta é o administrador.
            </p>
            <FormularioDeLogin />
          </div>
        </div>
      </section>
      {/* Sem prefetch: "/" é outra página depois do login, e a cópia guardada seria a do visitante. */}
      <p className="mt-6 text-center">
        <Link href="/" prefetch={false} className="elo inline-flex items-center gap-1.5">
          <ArrowLeft size={16} aria-hidden /> Voltar para a página principal
        </Link>
      </p>
    </main>
  );
}
