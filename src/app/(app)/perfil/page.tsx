import type { Metadata } from "next";
import { Cabecalho } from "@/componentes/basicos";
import { Copiar } from "@/componentes/interativos";
import { exigirPessoa } from "@/servidor/sessao";
import { linkParaCotar } from "@/servidor/site";
import { MeusDados, MinhaSenha } from "./formularios";

export const metadata: Metadata = { title: "Meu perfil" };

export default async function Pagina() {
  const p = await exigirPessoa();
  const link = linkParaCotar(p.codigo_do_link);
  return (
    <>
      <Cabecalho titulo="Meu perfil" sub={`${p.email}, base ${p.base.nome}.`} />
      <section className="cartao mb-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="grow basis-80">
          <h2>Seu link para o cliente cotar sozinho</h2>
          <p className="mt-1 text-fraco">
            Quem cotar por ele cai direto na sua lista, com o nome, o WhatsApp e o veículo preenchidos.
          </p>
          <p className="numeros mt-2 break-all">{link}</p>
        </div>
        <a href={link} target="_blank" rel="noreferrer" className="elo">Ver a página</a>
        <Copiar texto={link}>Copiar o link</Copiar>
      </section>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <MeusDados nome={p.nome} whatsapp={p.whatsapp ?? ""} />
        <MinhaSenha />
      </div>
    </>
  );
}
