import Link from "next/link";
import { Cabecalho } from "@/componentes/basicos";
import { Dinheiro, Impresso } from "@/componentes/papel";
import {
  celular, dataBr, diasEntre, haQuanto, hojeEmBrasilia, numeroCotacao,
} from "@/lib/formatos";
import { bancoDaSessao } from "@/servidor/banco";
import { exigirPessoa } from "@/servidor/sessao";

type Resumo = {
  abertas: number; sem_cotacao: number; vendas_mes: number; vendas_hoje: number;
  perdidas_mes: number; mensalidades_mes: number; propostas_hoje: number; propostas_mes: number;
};
const ABERTAS = ["novo_lead", "cotacao", "em_negociacao"];

export default async function Inicio() {
  const pessoa = await exigirPessoa();
  const banco = await bancoDaSessao();
  const hoje = hojeEmBrasilia();

  const [resumoLido, leads, vistas, vencendo] = await Promise.all([
    banco.rpc("resumo_do_inicio"),
    banco
      .from("negociacoes").select("id, cliente_nome, cliente_celular, marca, modelo, criada_em")
      .eq("etapa", "novo_lead").order("criada_em").limit(5),
    banco
      .from("proposta_visitas")
      .select("ultima_em, cotacoes!inner(numero, negociacao_id, negociacoes!cotacoes_negociacao_id_fkey!inner(id, cliente_nome, etapa))")
      .in("cotacoes.negociacoes.etapa", ABERTAS)
      .order("ultima_em", { ascending: false }).limit(5),
    banco
      .from("cotacoes")
      .select("id, numero, valida_ate, negociacoes!cotacoes_negociacao_id_fkey!inner(id, cliente_nome, etapa)")
      .eq("status", "ok").gte("valida_ate", hoje)
      .in("negociacoes.etapa", ABERTAS)
      .order("valida_ate").limit(5),
  ]);
  const erro = resumoLido.error ?? leads.error ?? vistas.error ?? vencendo.error;
  if (erro) throw new Error(erro.message);
  const r = resumoLido.data as Resumo;

  const numeros = [
    { nome: "Negociações abertas", valor: r.abertas, dica: r.sem_cotacao ? `${r.sem_cotacao} ainda sem cotação` : "Todas já cotadas", href: "/negociacoes" },
    { nome: "Propostas de hoje", valor: r.propostas_hoje, dica: `${r.propostas_mes} no mês`, href: "/cotacoes" },
    { nome: "Vendas de hoje", valor: r.vendas_hoje, dica: `${r.vendas_mes} no mês`, href: "/negociacoes" },
    { nome: "Mensalidades vendidas no mês", valor: <Dinheiro centavos={r.mensalidades_mes} grande />, dica: r.perdidas_mes ? `${r.perdidas_mes} negociações perdidas no mês` : "Nenhuma perda no mês", href: "/negociacoes" },
  ];

  return (
    <>
      <Cabecalho
        titulo={`Olá, ${pessoa.nome.split(" ")[0]}`}
        sub={pessoa.papel === "admin" ? "O dia de toda a equipe." : "O seu dia de vendas."}
      >
        <Link href="/negociacoes/nova" className="botao">Nova negociação</Link>
      </Cabecalho>

      <ul className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {numeros.map((n) => (
          <li key={n.nome}>
            <Link href={n.href} className="cartao flex h-full flex-col gap-1 hover:border-tinta max-sm:p-4!">
              <span className="miudo">{n.nome}</span>
              <span className="numeros mt-auto pt-1 text-[24px] font-bold leading-tight sm:text-[32px]">{n.valor}</span>
              <span className="text-[13px] text-fraco">{n.dica}</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <Lista titulo="Clientes que abriram a proposta" vazio="Quando um cliente abrir o link, ele aparece aqui.">
          {vistas.data?.map((v) => (
            <Linha
              key={v.cotacoes.numero} href={`/negociacoes/${v.cotacoes.negociacoes.id}`}
              nome={v.cotacoes.negociacoes.cliente_nome}
              texto={<Impresso>{`Proposta nº ${numeroCotacao(v.cotacoes.numero)}`}</Impresso>}
              lado={haQuanto(v.ultima_em, hoje)}
            />
          ))}
        </Lista>
        <Lista titulo="Propostas que vencem primeiro" vazio="Nenhuma proposta aberta no prazo.">
          {vencendo.data?.map((c) => {
            const dias = diasEntre(hoje, c.valida_ate);
            return (
              <Linha
                key={c.id} href={`/negociacoes/${c.negociacoes.id}`}
                nome={c.negociacoes.cliente_nome}
                texto={<Impresso>{`Proposta nº ${numeroCotacao(c.numero)}`}</Impresso>}
                lado={dias === 0 ? "vence hoje" : dias === 1 ? "vence amanhã" : `até ${dataBr(c.valida_ate).slice(0, 5)}`}
                urgente={dias <= 1}
              />
            );
          })}
        </Lista>
        <Lista titulo="Leads esperando cotação" vazio="Nenhum lead parado. Bom trabalho.">
          {leads.data?.map((n) => (
            <Linha
              key={n.id} href={`/negociacoes/${n.id}/cotar`} nome={n.cliente_nome}
              texto={`${n.marca} ${n.modelo}`} lado={haQuanto(n.criada_em, hoje)}
              titulo={celular(n.cliente_celular)}
            />
          ))}
        </Lista>
      </div>
    </>
  );
}

function Lista({ titulo, vazio, children }: { titulo: string; vazio: string; children?: React.ReactNode[] }) {
  return (
    <section className="cartao">
      <h2 className="pb-3">{titulo}</h2>
      <div className="picote pt-1">
        {children?.length ? <ul className="-mx-2">{children}</ul> : <p className="py-3 text-fraco">{vazio}</p>}
      </div>
    </section>
  );
}

function Linha({ href, nome, texto, lado, urgente, titulo }: {
  href: string; nome: string; texto: React.ReactNode; lado: string; urgente?: boolean; titulo?: string;
}) {
  return (
    <li className="border-t border-linha first:border-0">
      <Link href={href} title={titulo} className="flex items-center justify-between gap-3 rounded-campo px-2 py-2.5 hover:bg-chao">
        <span>
          <span className="block truncate font-medium">{nome}</span>
          <span className="block truncate text-[13px] text-fraco">{texto}</span>
        </span>
        <span className={`flex-none text-[13px] ${urgente ? "font-bold text-perigo" : "text-fraco"}`}><Impresso>{lado}</Impresso></span>
      </Link>
    </li>
  );
}
