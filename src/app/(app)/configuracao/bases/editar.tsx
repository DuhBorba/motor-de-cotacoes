"use client";

import { useState } from "react";
import { Campo } from "@/componentes/basicos";
import { salvarBase } from "../acoes";
import { AbrirJanela, Apagar, Marcar, Rodape, useSalvar } from "../partes";

type Opcao = { id: string; nome: string };
type Base = { id: string; nome: string; publico: "interno" | "externo"; regionais: string[] };

export function EditarBase({ base, pessoas = 0, regionais }: { base?: Base; pessoas?: number; regionais: Opcao[] }) {
  return (
    <AbrirJanela
      titulo={base ? base.nome : "Nova base"} botao={base ? "Editar" : "Nova base"}
      rotulo={base && `Editar ${base.nome}`} classe={base ? undefined : "botao"}
    >
      {(fechar) => <Formulario base={base} pessoas={pessoas} regionais={regionais} fechar={fechar} />}
    </AbrirJanela>
  );
}

function Formulario({ base, pessoas, regionais, fechar }: { base?: Base; pessoas: number; regionais: Opcao[]; fechar: () => void }) {
  const [nome, setNome] = useState(base?.nome ?? "");
  const [publico, setPublico] = useState<Base["publico"]>(base?.publico ?? "externo");
  const [atende, setAtende] = useState(base?.regionais ?? regionais.map((r) => r.id));
  const { erro, salvando, enviar } = useSalvar(fechar);
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        enviar(() => salvarBase({ id: base?.id ?? null, nome, publico, regionais: atende }));
      }}
    >
      <Campo id="nome" rotulo="Nome">
        <input id="nome" className="entrada" required maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} />
      </Campo>
      <Campo id="publico" rotulo="Público">
        <select id="publico" className="entrada" value={publico} onChange={(e) => setPublico(e.target.value as Base["publico"])}>
          <option value="interno">Interno</option>
          <option value="externo">Externo</option>
        </select>
      </Campo>
      <Marcar
        legenda="Regionais que atende" opcoes={regionais} marcadas={atende} aoMudar={setAtende}
        dica="Quem é da base não consegue cotar para estado de outra regional."
      />
      <Rodape
        erro={erro} salvando={salvando} aoCancelar={fechar}
        apagavel={base && (
          <Apagar
            tabela="bases" id={base.id} aoApagar={fechar} aviso="A base some da lista. As cotações antigas continuam."
            emUso={pessoas > 0 && `Tem ${pessoas} ${pessoas === 1 ? "pessoa" : "pessoas"} nessa base. Mude a base delas em Usuários antes de apagar.`}
          />
        )}
      />
    </form>
  );
}
