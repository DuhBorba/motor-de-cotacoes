import { Check } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { Aviso } from "@/componentes/basicos";
import { Marca, MarcaGrande, NOME_DA_MARCA } from "@/componentes/marca";
import { Dinheiro, Linha } from "@/componentes/papel";
import { DIAS_DE_VALIDADE } from "@/motor";
import { dentroDoLimite, ipDeQuemChama } from "@/servidor/sessao";
import { donoDoLink, vitrine, type PlanoDaVitrine } from "@/servidor/site";
import { Atalho } from "./atalho";
import { FormularioDoSite } from "./formulario";
import { EscolhaDoTipo } from "./tipo";
import { Via } from "./via";
import "./cote.css";

const DUVIDAS = [
  ["Preciso pagar para cotar?", `Não. A cotação é de graça e os valores ficam garantidos por ${DIAS_DE_VALIDADE} dias.`],
  ["O que é a adesão?", "Um valor pago uma vez só, na entrada."],
  ["O que é a participação?", "É a sua parte no custo quando acontece um evento, como uma batida ou um roubo. O valor aparece na proposta, antes de você fechar."],
  ["Quem vê os meus dados?", "Só o vendedor que atende você e o administrador do sistema."],
];

/** A porta de entrada do cliente. Com o código de um vendedor, o pedido vai direto para ele. */
export async function Site({ codigo }: { codigo: string | null }) {
  // A CSP muda a cada visita. Página montada no build sairia sem o nonce, e o navegador barraria os scripts.
  await connection();
  // Sem código a página sai da cópia da vitrine, sem tocar no banco. Com código há uma busca, e ela tem teto.
  if (codigo && !(await dentroDoLimite(`pagina-do-site:${await ipDeQuemChama()}`, 120, 60))) {
    return (
      <main className="grid min-h-dvh place-items-center p-6">
        <Aviso>Muitos acessos seguidos. Espere um minuto e abra a página de novo.</Aviso>
      </main>
    );
  }
  const [dono, planos] = await Promise.all([codigo ? donoDoLink(codigo) : null, vitrine()]);

  return (
    <main className="via-pagina" data-veiculo="carro">
      <div className="largada">
        <div className="luz" data-luz aria-hidden />
        <header className="caixa flex items-center justify-between py-5">
          <Marca altura={40} clara />
          <Link href="/entrar" className="elo text-[14px] focus-visible:outline-white">Área da equipe</Link>
        </header>
        <div className="caixa pb-9 pt-6 lg:pb-24 lg:pt-16">
          <div className="lg:w-[56%]">
            {dono && <p className="etiqueta etiqueta--faixa mb-4">Atendimento de {dono.nome}</p>}
            <h1 className="titulao text-balance">Quanto custa proteger o seu veículo?</h1>
            <p className="mt-5 max-w-[40ch] text-[17px] text-linha lg:text-[19px]">
              Cote o seu carro ou a sua moto em um minuto e saia com a proposta pronta para guardar.
            </p>
          </div>
        </div>
        <div className="pista-do-topo" />
      </div>

      <div className="mapa">
        <i data-ponto className="ponto ponto-entrada" />
        <i data-ponto className="ponto left-[85%] top-[120px] lg:left-1/2 lg:top-[150px]" />
        <Via />

        <div className="caixa lg:grid lg:grid-cols-[minmax(0,1fr)_420px]">
          <section id="cotar" aria-label="Cotação" className="recibo relative z-10 mt-4 scroll-mt-4 lg:col-start-2 lg:row-start-1 lg:-mt-[400px]">
            <div className="px-5 py-5 sm:px-7">
              <FormularioDoSite codigo={dono?.codigo ?? null} />
            </div>
          </section>
          <h2 className="relative pl-[72px] pt-16 text-[30px] lg:col-start-1 lg:row-start-1 lg:pl-0 lg:pt-20 lg:text-[40px]">
            <i data-ponto className="ponto left-[24px] top-0 lg:hidden" />
            Como funciona
          </h2>
        </div>

        <ol className="caixa pb-10 pt-4 lg:pt-10">
          <Parada n={1} nome="Deixe o seu contato" texto="Nome, WhatsApp e o estado do veículo. Nada de cadastro nem senha.">
            <dl className="conta">
              <Linha nome="Nome">o seu</Linha>
              <Linha nome="WhatsApp">para a proposta</Linha>
              <Linha nome="Estado">onde ele circula</Linha>
            </dl>
          </Parada>
          <Parada n={2} nome="Escolha o veículo" texto="O valor vem da tabela FIPE do mês. Troque aqui e veja quem está na pista.">
            <EscolhaDoTipo nome="tipo-na-pista" rotulo="Veículo na pista" />
          </Parada>
          <Parada n={3} nome="Veja o preço na hora" texto="Cada plano com a mensalidade, a adesão e o que está incluído.">
            <p className="miudo">A partir de, por mês</p>
            <dl className="conta">
              {planos.map((p) => <Linha key={p.id} nome={p.nome}><Dinheiro centavos={p.desde_centavos} /></Linha>)}
            </dl>
          </Parada>
          <Parada n={4} balao nome="Feche pelo WhatsApp" texto="Um vendedor já está com a sua cotação na mão.">
            <p>Olá! Recebi o seu pedido de cotação pelo site. Posso ajudar com alguma dúvida?</p>
          </Parada>
        </ol>

        <section className="caixa relative pt-28 lg:pt-32">
          <i data-ponto className="ponto left-[calc(100%-42px)] top-[170px] md:left-[62%]" />
          <h2 data-imprime className="text-[30px] lg:text-[40px]">Os planos</h2>
          <p className="mt-2 max-w-[42ch] pr-20 text-[16px] text-texto lg:pr-0">
            O preço depende do valor do veículo e do estado onde ele circula. Estes são os menores da tabela de hoje.
          </p>
          <ul className="relative mt-10 grid gap-8 md:grid-cols-3 md:gap-0">
            {planos.map((p) => <Plano key={p.id} p={p} />)}
          </ul>
          <i data-ponto className="ponto bottom-0 left-1/2" />
        </section>

        <section className="caixa relative gap-x-14 pb-28 pt-32 lg:grid lg:grid-cols-[1fr_2fr] lg:pb-36 lg:pt-40">
          <i data-ponto className="ponto left-[calc(100%-42px)] top-[148px] lg:left-[10%] lg:top-[250px]" />
          <div className="lg:col-start-2">
            <h2 data-imprime className="text-[clamp(25px,7.7vw,30px)] lg:text-[40px]">Antes de cotar</h2>
            <div className="cartao relative z-5 mt-6 px-5! py-1!">
              {DUVIDAS.map(([pergunta, resposta]) => (
                <details key={pergunta} className="border-b border-linha last:border-0">
                  <summary className="cursor-pointer py-4 text-[16px] font-semibold">{pergunta}</summary>
                  <p className="-mt-2 max-w-[65ch] pb-4 text-texto">{resposta}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="chegada">
          <div className="caixa relative grid justify-items-center gap-x-14 gap-y-10 py-24 lg:grid-cols-[1fr_2fr] lg:items-center lg:justify-items-start lg:py-32">
            <div className="local-da-vaga lg:ml-[40%]" data-parada="40">
              <svg viewBox="0 0 132 218" className="vaga" aria-hidden>
                <path pathLength="1" d="M66 3H111Q129 3 129 21V197Q129 215 111 215H21Q3 215 3 197V21Q3 3 21 3Z" />
              </svg>
              <i data-ponto className="ponto" />
            </div>
            <div className="relative z-5 w-full">
              <h2 className="text-[34px]! leading-[1.05]! lg:text-[60px]!">Agora falta o seu.</h2>
              <p className="mb-7 mt-4 max-w-[44ch] text-[17px] text-linha">
                Dois passos e a proposta é sua. O preço fica garantido por {DIAS_DE_VALIDADE} dias.
              </p>
              <a href="#cotar" className="botao botao--faixa min-h-[54px]! px-7! text-[17px]!">Cotar o meu veículo</a>
            </div>
          </div>
        </section>
      </div>

      <footer className="bg-tinta pb-8 text-linha">
        <div className="caixa">
          <MarcaGrande />
          <p className="mt-8 max-w-[62ch] text-[14px]">
            A {NOME_DA_MARCA} é uma marca fictícia, criada para um teste de seleção. Nenhuma proteção é vendida aqui.
          </p>
        </div>
      </footer>
      <Atalho />
    </main>
  );
}

function Parada({ n, nome, texto, balao, children }: {
  n: number; nome: string; texto: string; balao?: boolean; children: ReactNode;
}) {
  return (
    <li className="parada" data-parada>
      <i data-ponto className="ponto" />
      <span className="numero-da-parada numeros" aria-hidden>{n}</span>
      <h3 className="font-titulo text-[23px] leading-tight lg:text-[30px]">{nome}</h3>
      <p className="mt-2 max-w-[42ch] text-[16px] text-texto">{texto}</p>
      <div className={`papelzinho ${balao ? "balao" : ""}`}>{children}</div>
    </li>
  );
}

function Plano({ p }: { p: PlanoDaVitrine }) {
  return (
    <li className="group flex flex-col">
      <div className="fenda md:group-not-first:rounded-l-none md:group-not-last:rounded-r-none" />
      <div className="saida">
        <div className="recibo" data-recibo>
          <div className="recibo-do-plano">
            <h3 className="font-titulo text-[23px]">{p.nome}</h3>
            <p className="text-texto">{p.descricao}</p>
            <p className="mt-4 text-[13px] text-texto">A partir de</p>
            <p className="text-texto"><Dinheiro centavos={p.desde_centavos} grande className="text-[38px] text-tinta md:max-lg:text-[31px]" /> <span className="whitespace-nowrap">por mês</span></p>
            <ul className="picote mt-4 grow pt-3">
              {p.servicos.map((s) => (
                <li key={s} className="flex items-start gap-2.5 py-1">
                  <Check size={16} strokeWidth={2.5} aria-hidden className="mt-0.5 flex-none" /> {s}
                </li>
              ))}
            </ul>
            <a href="#cotar" className="botao botao--claro mt-5">Ver o preço do meu veículo</a>
          </div>
        </div>
      </div>
    </li>
  );
}
