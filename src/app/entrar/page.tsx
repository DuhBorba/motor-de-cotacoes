import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Topo } from "@/componentes/marca";
import { pessoaLogada } from "@/servidor/sessao";
import { FormularioDeLogin } from "./formulario";

export const metadata: Metadata = { title: "Entrar" };

export default async function Entrar() {
  if (await pessoaLogada()) redirect("/");
  return (
    <main className="min-h-dvh pb-16">
      <Topo />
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
    </main>
  );
}
