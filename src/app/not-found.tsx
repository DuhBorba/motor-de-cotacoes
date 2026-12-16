import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Topo } from "@/componentes/marca";
import { Veiculo } from "./cote/veiculos";

export const metadata: Metadata = { title: "Página não encontrada" };

const LISTRAS = "repeating-linear-gradient(-55deg, var(--color-faixa) 0 22px, var(--color-tinta) 0 44px)";

/** A linha da pista desce do "i" do logo, e o carro para na barreira onde o asfalto acaba. */
export default async function NaoEncontrado() {
  // A CSP muda a cada visita: pronta no build, a página teria os scripts barrados.
  await connection();
  return (
    <main className="min-h-dvh pb-16">
      <Topo volta>
        <div aria-hidden className="relative -mb-14 mt-5 flex flex-col items-center">
          {/* O recorte segura a luz do farol na barreira. */}
          <div className="flex -translate-x-[3px] flex-col items-center [clip-path:inset(0_-40px_-64px)]">
            <div
              className="h-14 w-[11px] sm:h-24"
              style={{ background: "repeating-linear-gradient(var(--color-faixa) 0 20px, transparent 0 34px)" }}
            />
            <Veiculo farol className="mt-2 rotate-180 overflow-visible [&_.so-moto]:hidden" />
          </div>
          <div className="relative z-10 -mb-5 mt-9 flex w-[min(400px,86vw)] flex-col">
            <div className="flex justify-between px-9">
              <i className="size-3.5 rounded-t-full bg-faixa" /><i className="size-3.5 rounded-t-full bg-faixa" />
            </div>
            <div className="h-9 rounded-[4px] border-[3px] border-papel" style={{ background: LISTRAS }} />
            <div className="flex justify-between px-10">
              <i className="h-6 w-2.5 rounded-b-[2px] bg-tinta" /><i className="h-6 w-2.5 rounded-b-[2px] bg-tinta" />
            </div>
          </div>
        </div>
      </Topo>
      <div className="grid justify-items-center gap-3 px-5 pt-10 text-center sm:pt-14">
        <h1>Esta via não tem saída</h1>
        <p className="max-w-[46ch] text-texto">
          Erro 404: esse endereço não existe ou mudou de lugar. Se era o link de uma proposta,
          peça outro a quem enviou.
        </p>
        <Link href="/" prefetch={false} className="botao mt-3">Ir para a página principal</Link>
      </div>
    </main>
  );
}
