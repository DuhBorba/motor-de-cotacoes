import Link from "next/link";
import { Topo } from "@/componentes/marca";

export default function NaoEncontrado() {
  return (
    <main className="min-h-dvh pb-16">
      <Topo />
      <div className="grid justify-items-center gap-3 px-5 pt-12 text-center">
        <h1>Não encontramos essa página</h1>
        <p className="max-w-[44ch] text-texto">
          Se você recebeu o link de uma proposta, confira se ele veio inteiro ou peça outro a quem enviou.
        </p>
        <Link href="/" className="elo mt-2">Ir para a página inicial</Link>
      </div>
    </main>
  );
}
