import { Cabecalho } from "@/componentes/basicos";
import { bancoDaSessao } from "@/servidor/banco";
import { exigirAdmin } from "@/servidor/sessao";
import { EditarServico } from "./editar";

export default async function Pagina() {
  await exigirAdmin();
  const { data, error } = await (await bancoDaSessao())
    .from("servicos").select("id, nome, tipo, descricao, plano_servicos(plano_id)").order("nome");
  if (error) throw new Error(error.message);
  const grupos = [
    { tipo: "beneficio", nome: "Benefícios" },
    { tipo: "assistencia", nome: "Assistência" },
  ];
  return (
    <>
      <Cabecalho titulo="Serviços" sub="O que um plano pode incluir. Quais entram em cada plano, você escolhe em Planos.">
        <EditarServico />
      </Cabecalho>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {grupos.map((g) => (
          <section key={g.tipo} className="cartao">
            <h2 className="mb-1">{g.nome}</h2>
            <ul>
              {data.filter((s) => s.tipo === g.tipo).map((s) => {
                const planos = new Set(s.plano_servicos.map((p) => p.plano_id)).size;
                return (
                  <li key={s.id} className="flex items-center gap-3 border-t border-linha py-2.5">
                    <div className="grow">
                      <p className="font-medium">{s.nome}</p>
                      <p className="text-[13px] text-fraco">
                        {s.descricao && `${s.descricao} `}
                        {planos === 0 ? "Em nenhum plano." : planos === 1 ? "Em 1 plano." : `Em ${planos} planos.`}
                      </p>
                    </div>
                    <EditarServico planos={planos} servico={{ id: s.id, nome: s.nome, tipo: s.tipo === "assistencia" ? "assistencia" : "beneficio", descricao: s.descricao ?? "" }} />
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
