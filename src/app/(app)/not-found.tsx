import type { Metadata } from "next";
import { LinkBotao } from "@/componentes/interativos";

export const metadata: Metadata = { title: "Não encontrado" };

/** Registro que não existe, ou que é de outra pessoa: a resposta é a mesma, sem dizer qual. */
export default function NaoEncontrado() {
  return (
    <div className="cartao mx-auto mt-10 grid max-w-[480px] justify-items-center gap-3 p-8! text-center">
      <h1>Não encontramos esse registro</h1>
      <p className="text-fraco">Ele pode ter sido apagado, ou não faz parte das suas negociações.</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <LinkBotao href="/">Ir para o Início</LinkBotao>
        <LinkBotao href="/negociacoes" className="botao--claro">Ver o funil</LinkBotao>
      </div>
    </div>
  );
}
