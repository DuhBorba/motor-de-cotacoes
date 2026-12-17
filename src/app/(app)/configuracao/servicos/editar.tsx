"use client";

import { useState } from "react";
import { Campo } from "@/componentes/basicos";
import { salvarServico } from "../acoes";
import { AbrirJanela, Apagar, Rodape, useSalvar } from "../partes";

type Servico = { id: string; nome: string; tipo: "assistencia" | "beneficio"; descricao: string };

export function EditarServico({ servico, planos = 0 }: { servico?: Servico; planos?: number }) {
  return (
    <AbrirJanela
      titulo={servico ? "Editar serviço" : "Novo serviço"} botao={servico ? "Editar" : "Novo serviço"}
      rotulo={servico && `Editar ${servico.nome}`} classe={servico ? undefined : "botao"}
    >
      {(fechar) => <Formulario servico={servico} planos={planos} fechar={fechar} />}
    </AbrirJanela>
  );
}

function Formulario({ servico, planos, fechar }: { servico?: Servico; planos: number; fechar: () => void }) {
  const [s, setS] = useState<Omit<Servico, "id">>(
    servico ?? { nome: "", tipo: "beneficio", descricao: "" },
  );
  const { erro, salvando, enviar } = useSalvar(fechar);
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        enviar(() => salvarServico({ ...s, id: servico?.id ?? null }));
      }}
    >
      <Campo id="nome" rotulo="Nome" dica="É assim que aparece na proposta.">
        <input id="nome" className="entrada" required maxLength={200} value={s.nome} onChange={(e) => setS({ ...s, nome: e.target.value })} />
      </Campo>
      <Campo id="tipo" rotulo="Tipo">
        <select id="tipo" className="entrada" value={s.tipo} onChange={(e) => setS({ ...s, tipo: e.target.value as Servico["tipo"] })}>
          <option value="beneficio">Benefício</option>
          <option value="assistencia">Assistência</option>
        </select>
      </Campo>
      <Campo id="descricao" rotulo="Descrição para a equipe (opcional)">
        <textarea id="descricao" className="entrada" rows={2} maxLength={300} value={s.descricao} onChange={(e) => setS({ ...s, descricao: e.target.value })} />
      </Campo>
      <Rodape
        erro={erro} salvando={salvando} aoCancelar={fechar}
        apagavel={servico && (
          <Apagar
            tabela="servicos" id={servico.id} aoApagar={fechar} aviso="O serviço some da lista. As cotações antigas continuam."
            emUso={planos > 0 && `Está em ${planos} ${planos === 1 ? "plano" : "planos"}. Tire do plano antes de apagar.`}
          />
        )}
      />
    </form>
  );
}
