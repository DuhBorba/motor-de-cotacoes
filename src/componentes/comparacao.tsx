import { Check, X } from "lucide-react";
import type { CSSProperties } from "react";
import { compararPlanos, type Celula } from "@/lib/comparar";
import type { PlanoCotado } from "@/motor";

/** O que muda de um plano para o outro, lado a lado, e o que todos têm, uma vez só. */
export function Comparacao({ planos }: { planos: PlanoCotado[] }) {
  const { comuns, diferencas } = compararPlanos(planos);
  const todos = planos.length === 2 ? "Os dois planos têm" : "Todos os planos têm";
  return (
    <div
      className={`comparacao grid gap-6 ${planos.length > 2 ? "comparacao--muitos" : ""}`}
      style={{ "--planos": planos.length } as CSSProperties}
    >
      {diferencas.length > 0 && (
        <section aria-label="O que muda de um plano para o outro">
          <h2 className="mb-1">O que muda de um plano para o outro</h2>
          <table>
            <thead>
              <tr>
                <td />
                {planos.map((p) => (
                  <th key={p.plano} scope="col" data-escolhido={p.selecionado || undefined}>{p.nome}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {diferencas.map((d) => (
                <tr key={d.assunto}>
                  <th scope="row">{d.assunto}</th>
                  {planos.map((p, i) => (
                    <td key={p.plano} data-escolhido={p.selecionado || undefined}><Cobre celula={d.celulas[i]} /></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {comuns.length > 0 && (
        <section aria-label={todos}>
          <h2 className="mb-1">{todos}</h2>
          <ul>
            {comuns.map((s) => (
              <li key={s.nome} className="flex break-inside-avoid items-start gap-2.5 py-1">
                <Check size={16} strokeWidth={2.5} aria-hidden className="mt-0.5 flex-none text-certo" />
                <span>{s.nome}{s.detalhe && <span className="block text-[13px] text-texto">{s.detalhe}</span>}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Cobre({ celula }: { celula: Celula }) {
  if (celula.length === 0) {
    return (
      <span className="flex items-start gap-2 font-medium text-perigo">
        <X size={16} strokeWidth={3} aria-hidden className="mt-0.5 flex-none" /> Não inclui
      </span>
    );
  }
  return celula.map((c) => (
    <span key={c.texto} className="flex items-start gap-2 not-first:mt-1.5">
      <Check size={16} strokeWidth={3} aria-hidden className="mt-0.5 flex-none text-certo" />
      <span>{c.texto}{c.adicional && <span className="block text-[13px] text-texto">Adicional</span>}</span>
    </span>
  ));
}
