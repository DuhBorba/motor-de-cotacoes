import { Check } from "lucide-react";
import Link from "next/link";
import { Aviso } from "@/componentes/basicos";
import { Marca, NOME_DA_MARCA } from "@/componentes/marca";
import { Dinheiro } from "@/componentes/papel";
import { DIAS_DE_VALIDADE } from "@/motor";
import { dentroDoLimite, ipDeQuemChama } from "@/servidor/sessao";
import { donoDoLink, vitrine, type PlanoDaVitrine } from "@/servidor/site";
import { FormularioDoSite } from "./formulario";

const PASSOS = [
  { nome: "Deixe o seu contato", texto: "Nome, WhatsApp e o estado do veículo." },
  { nome: "Escolha o veículo", texto: "O valor vem da tabela FIPE do mês." },
  { nome: "Veja o preço na hora", texto: "Cada plano com a mensalidade, a adesão e o que está incluído." },
  { nome: "Feche pelo WhatsApp", texto: "Um vendedor já recebe a sua cotação e tira as dúvidas." },
];
const DUVIDAS = [
  ["Preciso pagar para cotar?", `Não. A cotação é de graça e os valores ficam garantidos por ${DIAS_DE_VALIDADE} dias.`],
  ["O que é a adesão?", "Um valor pago uma vez só, na entrada."],
  ["O que é a participação?", "É a sua parte no custo quando acontece um evento, como uma batida ou um roubo. O valor aparece na proposta, antes de você fechar."],
  ["Quem vê os meus dados?", "Só o vendedor que atende você e o administrador do sistema."],
];

/** A porta de entrada do cliente. Com o código de um vendedor, o pedido vai direto para ele. */
export async function Site({ codigo }: { codigo: string | null }) {
  if (!(await dentroDoLimite(`pagina-do-site:${await ipDeQuemChama()}`, 120, 60))) {
    return (
      <main className="grid min-h-dvh place-items-center p-6">
        <Aviso>Muitos acessos seguidos. Espere um minuto e abra a página de novo.</Aviso>
      </main>
    );
  }
  const [dono, planos] = await Promise.all([codigo ? donoDoLink(codigo) : null, vitrine()]);

  return (
    <main>
      <div className="bg-tinta text-white">
        <header className="mx-auto flex w-[min(1120px,calc(100vw-32px))] items-center justify-between py-5">
          <Marca altura={40} clara />
          <Link href="/entrar" className="elo text-[14px] focus-visible:outline-white">Área da equipe</Link>
        </header>
        <div className="mx-auto w-[min(1120px,calc(100vw-32px))] pb-32 pt-4 lg:pb-24 lg:pt-14">
          <div className="lg:w-[52%]">
            {dono && <p className="etiqueta etiqueta--faixa mb-4">Atendimento de {dono.nome}</p>}
            <h1 className="text-balance text-[36px]! leading-[1.08]! sm:text-[52px]!">Quanto custa proteger o seu veículo?</h1>
            <p className="mt-4 max-w-[44ch] text-[17px] text-linha">
              Cote o seu carro ou a sua moto em um minuto e saia com a proposta pronta para guardar.
            </p>
          </div>
        </div>
        <div className="pista" />
      </div>

      <div className="mx-auto w-[min(1120px,calc(100vw-32px))]">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start lg:gap-16">
        <section id="cotar" aria-label="Cotação" className="recibo relative -mt-28 scroll-mt-4 lg:col-start-2 lg:row-start-1 lg:-mt-[300px]">
          <div className="px-5 py-5 sm:px-7">
            <FormularioDoSite codigo={dono?.codigo ?? null} />
          </div>
        </section>

        <section className="pt-14 lg:col-start-1 lg:row-start-1">
          <h2 className="mb-6 text-[26px]">Como funciona</h2>
          <ol className="estrada">
            {PASSOS.map((p) => (
              <li key={p.nome}>
                <h3 className="text-[17px]">{p.nome}</h3>
                <p className="mt-1 text-texto">{p.texto}</p>
              </li>
            ))}
          </ol>
        </section>
        </div>

        <section className="pt-16">
          <h2 className="text-[26px]">Os planos</h2>
          <p className="mt-1 max-w-[60ch] text-texto">
            O preço depende do valor do veículo e do estado onde ele circula. Estes são os menores da tabela de hoje.
          </p>
          <ul className="mt-6 grid items-stretch gap-4 md:grid-cols-3">
            {planos.map((p) => <Plano key={p.id} p={p} />)}
          </ul>
        </section>

        <section className="grid gap-x-14 gap-y-5 py-16 lg:grid-cols-[1fr_2fr]">
          <h2 className="text-[26px]">Antes de cotar</h2>
          <div>
            {DUVIDAS.map(([pergunta, resposta]) => (
              <details key={pergunta} className="picote py-3.5 last:border-b-[1.5px]">
                <summary className="text-[16px] font-semibold">{pergunta}</summary>
                <p className="mt-2 max-w-[65ch] text-texto">{resposta}</p>
              </details>
            ))}
          </div>
        </section>
      </div>

      <footer className="bg-tinta text-linha">
        <div className="mx-auto flex w-[min(1120px,calc(100vw-32px))] flex-wrap items-center justify-between gap-x-10 gap-y-4 py-8">
          <Marca altura={32} clara />
          <p className="max-w-[58ch] text-[14px]">
            A {NOME_DA_MARCA} é uma marca fictícia, criada para um teste de seleção. Nenhuma proteção é vendida aqui.
          </p>
        </div>
      </footer>
    </main>
  );
}

function Plano({ p }: { p: PlanoDaVitrine }) {
  return (
    <li className="cartao flex flex-col">
      <h3 className="font-titulo text-[21px]">{p.nome}</h3>
      <p className="text-texto">{p.descricao}</p>
      <p className="mt-4 text-[13px] text-texto">A partir de</p>
      <p className="text-texto"><Dinheiro centavos={p.desde_centavos} grande className="text-[34px] text-tinta" /> por mês</p>
      <ul className="picote mt-4 grow pt-3">
        {p.servicos.map((s) => (
          <li key={s} className="flex items-start gap-2.5 py-1">
            <Check size={16} strokeWidth={2.5} aria-hidden className="mt-0.5 flex-none" /> {s}
          </li>
        ))}
      </ul>
      <a href="#cotar" className="botao botao--claro mt-5">Ver o preço do meu veículo</a>
    </li>
  );
}
