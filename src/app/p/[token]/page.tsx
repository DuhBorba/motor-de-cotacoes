import { Check, MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Aviso } from "@/componentes/basicos";
import { Marca, NOME_DA_MARCA, Topo } from "@/componentes/marca";
import { Barras, Dinheiro, Impresso, Linha } from "@/componentes/papel";
import {
  ESTADOS, anoModelo, celular, dataBr, hojeEmBrasilia, linkWhatsApp, numeroCotacao, placa, porcento,
  reais,
} from "@/lib/formatos";
import type { PlanoCotado } from "@/motor";
import { propostaPorToken } from "@/servidor/proposta";
import { dentroDoLimite, ipDeQuemChama } from "@/servidor/sessao";
import { AvisarVisita, Imprimir } from "./cliente";

export const metadata: Metadata = {
  title: "Sua proposta",
  description: "Proposta de proteção veicular.",
  robots: { index: false, follow: false },
};

export default async function Proposta({ params }: PageProps<"/p/[token]">) {
  if (!(await dentroDoLimite(`proposta:${await ipDeQuemChama()}`, 120, 60))) {
    return (
      <main className="grid min-h-dvh place-items-center p-6">
        <Aviso>Muitos acessos seguidos. Espere um minuto e abra o link de novo.</Aviso>
      </main>
    );
  }
  const p = await propostaPorToken((await params).token);
  if (!p) notFound();

  const { retrato: r, resultado } = p;
  const vencida = p.valida_ate < hojeEmBrasilia();
  const numero = numeroCotacao(p.numero);
  const veiculo = `${r.veiculo.marca} ${r.veiculo.modelo}`;
  const falar = (texto: string) =>
    r.vendedor.whatsapp ? linkWhatsApp(r.vendedor.whatsapp, texto) : null;
  const duvida = falar(
    vencida
      ? `Olá! A minha proposta nº ${numero} venceu e quero uma nova para o ${veiculo}.`
      : `Olá! Tenho uma dúvida sobre a proposta nº ${numero}, do ${veiculo}.`,
  );

  return (
    <main className="min-h-dvh pb-14">
      <AvisarVisita token={(await params).token} />
      <Topo />
      <article className="folha serrilha-embaixo mx-auto -mt-6 w-[min(840px,calc(100vw-24px))]">
        <div className="pista nao-imprime" />
        <div className="grid gap-5 px-5 pb-7 pt-6 sm:px-12 sm:pb-10 sm:pt-9">
          <header className="grid justify-items-center gap-1.5 text-center">
            <div className="so-imprime mb-2 hidden"><Marca altura={40} /></div>
            <h1 className="sm:text-[32px]!"><Impresso>{`Proposta nº ${numero}`}</Impresso></h1>
            <p className="miudo">Via do cliente</p>
            <p className={vencida ? "font-semibold text-perigo" : "text-texto"}>
              <Impresso>{`${vencida ? "Venceu em" : "Válida até"} ${dataBr(p.valida_ate)}`}</Impresso>
            </p>
          </header>

          {vencida && (
            <Aviso>
              Essa proposta venceu e os valores podem ter mudado. Fale com {r.vendedor.nome} para receber uma nova.
            </Aviso>
          )}

          <dl className="conta picote gap-12 pt-4 sm:columns-2 *:break-inside-avoid">
            <Linha nome="Cliente">{r.cliente.nome}</Linha>
            <Linha nome="Veículo">{veiculo}</Linha>
            <Linha nome="Ano do modelo"><Impresso>{anoModelo(r.veiculo.ano_modelo)}</Impresso></Linha>
            {r.veiculo.placa && (
              <Linha nome="Placa"><span className="numeros">{placa(r.veiculo.placa)}</span></Linha>
            )}
            <Linha nome="Valor FIPE"><Dinheiro centavos={r.veiculo.valor_fipe_centavos} /></Linha>
            {r.veiculo.uf && <Linha nome="Circula em">{ESTADOS[r.veiculo.uf]}</Linha>}
          </dl>

          <section className={`picote grid items-start gap-5 pt-5 ${resultado.planos.length > 1 ? "md:grid-cols-2 print:grid-cols-2" : ""}`}>
            {resultado.planos.map((plano) => (
              <Plano
                key={plano.plano} plano={plano}
                quero={vencida ? null : falar(`Olá! Quero fechar o plano ${plano.nome} da proposta nº ${numero}, do ${veiculo}.`)}
              />
            ))}
          </section>

          <section className="nao-quebra picote grid gap-x-12 gap-y-3 pt-4 sm:grid-cols-2">
            <Taxa nome="Adesão" valor={adesao(resultado.planos)} extra="Paga uma vez só, na entrada." />
            <Taxa
              nome="Participação" valor={reais(resultado.participacao.valor_centavos)}
              extra={`Paga só se houver um evento, como batida ou roubo. ${
                resultado.participacao.bps
                  ? `É ${porcento(resultado.participacao.bps)} do valor FIPE.`
                  : "É um valor fixo."
              }`}
            />
            {resultado.cobra_rastreador && (
              <Taxa nome="Rastreador" valor="Obrigatório" extra="Exigido para esse valor de veículo." />
            )}
          </section>

          <footer className="nao-quebra picote grid gap-6 pt-5">
            <div className="grid gap-6 sm:flex sm:items-end sm:justify-between">
              <div>
                <p className="miudo">Quem atende você</p>
                <p className="mt-1 text-[18px] font-semibold">{r.vendedor.nome}</p>
                {r.vendedor.whatsapp && <p className="numeros">{celular(r.vendedor.whatsapp)}</p>}
                {duvida && (
                  <a href={duvida} target="_blank" rel="noreferrer" className="botao botao--claro nao-imprime mt-3 max-sm:w-full">
                    <MessageCircle size={18} aria-hidden />
                    {vencida ? "Pedir nova proposta" : "Tirar dúvida no WhatsApp"}
                  </a>
                )}
              </div>
              <Barras numero={numero} />
            </div>
            <p className="text-center text-[13px] text-fraco">
              <Impresso>{`Proposta emitida pela ${NOME_DA_MARCA} em ${dataBr(p.data)}.`}</Impresso>{" "}
              Os valores valem até a data de validade, para o veículo e o estado informados acima.
            </p>
          </footer>
        </div>
      </article>
      <div className="nao-imprime mt-10 flex justify-center">
        <Imprimir />
      </div>
    </main>
  );
}

/** Um valor só quando é igual em todos os planos; senão, o de cada um. */
function adesao(planos: PlanoCotado[]): string {
  const valores = new Set(planos.map((p) => p.adesao_final_centavos));
  const escolhido = planos.find((p) => p.selecionado);
  if (valores.size === 1) return reais(planos[0].adesao_final_centavos);
  if (escolhido) return `${reais(escolhido.adesao_final_centavos)} no ${escolhido.nome}`;
  return planos.map((p) => `${reais(p.adesao_final_centavos)} no ${p.nome}`).join(" ou ");
}

function Taxa({ nome, valor, extra }: { nome: string; valor: string; extra: string }) {
  return (
    <div>
      <dl className="conta"><Linha nome={nome}><Impresso>{valor}</Impresso></Linha></dl>
      <p className="text-[14px] text-texto">{extra}</p>
    </div>
  );
}

function Servico({ s }: { s: PlanoCotado["servicos"][number] }) {
  return (
    <li className="flex items-start gap-2.5 py-1">
      <Check size={16} strokeWidth={2.5} aria-hidden className="mt-0.5 flex-none" />
      <span>
        {s.nome}
        {s.detalhe && <span className="block text-[13px] text-texto">{s.detalhe}</span>}
      </span>
    </li>
  );
}

function Plano({ plano: p, quero }: { plano: PlanoCotado; quero: string | null }) {
  const marcados = p.adicionais.filter((a) => a.marcado);
  const desconto =
    p.mensalidade_original_centavos + p.adicionais_centavos - p.mensalidade_final_centavos;
  const resto = p.servicos.slice(6);
  return (
    <section
      aria-label={`Plano ${p.nome}`}
      className={`py-5 md:rounded-cartao md:px-6 print:rounded-cartao print:px-5 ${
        p.selecionado
          ? "bg-faixa-clara max-md:order-first max-md:-mx-5 max-md:-mt-5 max-md:px-5 print:m-0! sm:max-md:-mx-12 sm:max-md:px-12"
          : "max-md:py-1 md:border md:border-linha-forte print:border print:border-linha-forte print:py-5!"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[24px]">{p.nome}</h2>
        {p.selecionado && <span className="etiqueta etiqueta--faixa">Escolhido</span>}
      </div>
      <p className="text-texto">{p.descricao}</p>
      <p className="mt-4 text-texto">
        <Dinheiro centavos={p.mensalidade_final_centavos} grande className="text-[42px] text-tinta" /> por mês
      </p>
      {desconto > 0 && (
        <p className="mt-2 font-medium text-certo">
          Você economiza <Dinheiro centavos={desconto} /> por mês com o cupom.
        </p>
      )}
      {marcados.length > 0 && (
        <div className="mt-4">
          <h3>Adicionais incluídos no valor</h3>
          <ul className="mt-1">
            {marcados.map((a) => <Servico key={a.adicional} s={{ nome: a.nome, detalhe: null }} />)}
          </ul>
        </div>
      )}
      <h3 className="mt-4">O que está incluído</h3>
      <ul className="mt-1">{p.servicos.slice(0, 6).map((s) => <Servico key={s.nome} s={s} />)}</ul>
      {resto.length > 0 && (
        <>
          <details className="nao-imprime pt-1">
            <summary className="-my-1.5 py-1.5 font-semibold">e mais {resto.length} serviços</summary>
            <ul className="mt-2">{resto.map((s) => <Servico key={s.nome} s={s} />)}</ul>
          </details>
          {/* No papel não há o que clicar: a lista sai inteira. */}
          <ul className="so-imprime hidden">{resto.map((s) => <Servico key={s.nome} s={s} />)}</ul>
        </>
      )}
      {quero && (
        <a
          href={quero} target="_blank" rel="noreferrer"
          className={`botao nao-imprime mt-5 w-full ${p.selecionado ? "min-h-[52px]! text-[16px]!" : "botao--claro"}`}
        >
          Quero o plano {p.nome}
        </a>
      )}
    </section>
  );
}
