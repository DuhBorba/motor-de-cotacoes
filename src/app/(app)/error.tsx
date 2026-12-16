"use client";

export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="cartao mx-auto mt-10 grid max-w-[480px] justify-items-center gap-3 p-8! text-center">
      <h1>Essa tela não abriu</h1>
      <p className="text-fraco">O que você já salvou está guardado. Tente abrir de novo.</p>
      <button type="button" className="botao mt-2" onClick={reset}>Tentar de novo</button>
    </div>
  );
}
