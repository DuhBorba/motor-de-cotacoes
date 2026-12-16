import type { Metadata } from "next";
import { Cabecalho } from "@/componentes/basicos";
import { exigirPessoa } from "@/servidor/sessao";
import { MeusDados, MinhaSenha } from "./formularios";

export const metadata: Metadata = { title: "Meu perfil" };

export default async function Pagina() {
  const p = await exigirPessoa();
  return (
    <>
      <Cabecalho titulo="Meu perfil" sub={`${p.email}, base ${p.base.nome}.`} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <MeusDados nome={p.nome} whatsapp={p.whatsapp ?? ""} />
        <MinhaSenha />
      </div>
    </>
  );
}
