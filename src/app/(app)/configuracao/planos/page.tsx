import { Check, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Cabecalho } from "@/componentes/basicos";
import { Dinheiro } from "@/componentes/papel";
import { hojeEmBrasilia } from "@/lib/formatos";
import { acharTabela } from "@/motor";
import { bancoDaSessao } from "@/servidor/banco";
import { exigirAdmin } from "@/servidor/sessao";
import { NovoPlano } from "./dados";

const TIPOS = [
  { id: "carro", nome: "Para carro" },
  { id: "moto", nome: "Para moto" },
  { id: "caminhao", nome: "Para caminhão" },
];
const MOSTRA = 4;

export default async function Pagina() {
  await exigirAdmin();
  const banco = await bancoDaSessao();
  const hoje = hojeEmBrasilia();
  const [regionais, tabelas] = await Promise.all([
    banco.from("regionais").select("id, nome").order("nome"),
    banco.from("tabelas_preco").select("id, regional:regional_id, vigente_de, vigente_ate").lte("vigente_de", hoje),
  ]);
  if (regionais.error || tabelas.error) throw new Error("Não deu para ler os planos.");
  const emVigor = regionais.data.flatMap((r) => acharTabela(tabelas.data, r.id, hoje)?.id ?? []);
  const { data, error } = await banco
    .from("planos")
    .select(
      "id, nome, descricao, tipo_veiculo, plano_regionais(regional_id), plano_servicos(servico_id, servicos(nome)), " +
        // Só a menor mensalidade das tabelas em vigor: é o "a partir de" do cartão.
        "menor:faixa_mensalidades(centavos, faixas!inner(tabela_id))",
    )
    .in("menor.faixas.tabela_id", emVigor)
    .order("ordem")
    .order("posicao", { referencedTable: "plano_servicos" })
    .order("centavos", { referencedTable: "menor" })
    .limit(1, { referencedTable: "menor" })
    .returns<Plano[]>();
  if (error) throw new Error("Não deu para ler os planos.");
  return (
    <>
      <Cabecalho
        titulo="Planos"
        sub="O que cada plano cobre e os adicionais que oferece. Clique em um plano para mudar. A mensalidade fica em Tabelas de preços."
      >
        <NovoPlano regionais={regionais.data} />
      </Cabecalho>
      <div className="grid gap-7">
        {TIPOS.map((t) => {
          const planos = data.filter((p) => p.tipo_veiculo === t.id);
          return planos.length > 0 && (
            <section key={t.id} aria-label={t.nome}>
              <h2 className="mb-3">{t.nome}</h2>
              <ul className="grid gap-4 md:grid-cols-2">
                {planos.map((p) => <li key={p.id}><Cartao plano={p} regionais={regionais.data.length} /></li>)}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

type Plano = {
  id: string; nome: string; descricao: string; tipo_veiculo: string;
  plano_regionais: { regional_id: string }[];
  plano_servicos: { servico_id: string; servicos: { nome: string } }[];
  menor: { centavos: number }[];
};

function Cartao({ plano: p, regionais }: { plano: Plano; regionais: number }) {
  // O mesmo serviço aparece uma vez por regional. Aqui conta uma só.
  const servicos = [...new Map(p.plano_servicos.map((s) => [s.servico_id, s.servicos.nome])).values()];
  const menor = p.menor[0]?.centavos;
  return (
    <Link href={`/configuracao/planos/${p.id}`} className="cartao flex h-full flex-col gap-3 hover:border-tinta">
      <span className="flex items-start justify-between gap-3">
        <span>
          <h3 className="font-titulo text-[20px] font-bold">{p.nome}</h3>
          <span className="block text-texto">{p.descricao}</span>
        </span>
        <ChevronRight size={18} aria-hidden className="mt-1 flex-none text-fraco" />
      </span>
      {menor === undefined ? (
        <span className="font-medium text-perigo">Sem preço em nenhuma tabela em vigor: não aparece na cotação.</span>
      ) : (
        <span className="text-texto">A partir de <Dinheiro centavos={menor} className="text-[20px] font-bold text-tinta" /> por mês</span>
      )}
      <ul className="picote grid gap-1 pt-3">
        {servicos.slice(0, MOSTRA).map((s) => (
          <li key={s} className="flex items-start gap-2">
            <Check size={15} strokeWidth={2.5} aria-hidden className="mt-1 flex-none" /> {s}
          </li>
        ))}
        {servicos.length === 0 && <li className="text-perigo">Nenhum serviço ainda.</li>}
        {servicos.length > MOSTRA && <li className="pl-[23px] text-fraco">e mais {servicos.length - MOSTRA}</li>}
      </ul>
      <span className="mt-auto text-[13px] text-fraco">
        {p.plano_regionais.length === regionais
          ? "Vale em todas as regionais"
          : `Vale em ${p.plano_regionais.length} de ${regionais} regionais`}
      </span>
    </Link>
  );
}
