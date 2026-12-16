"use client";

import { useState } from "react";
import { Campo } from "@/componentes/basicos";
import { CampoReais } from "@/componentes/interativos";
import { salvarAdicional } from "../acoes";
import { AbrirJanela, Apagar, Marcar, Rodape, useSalvar } from "../partes";

type Adicional = { id: string; nome: string; preco_centavos: number; conflitos: string[] };
type Opcao = { id: string; nome: string };

export function EditarAdicional({ adicional, opcoes }: { adicional?: Adicional; opcoes: Opcao[] }) {
  return (
    <AbrirJanela
      titulo={adicional ? "Editar adicional" : "Novo adicional"} botao={adicional ? "Editar" : "Novo adicional"}
      rotulo={adicional && `Editar ${adicional.nome}`} classe={adicional ? undefined : "botao"}
    >
      {(fechar) => <Formulario adicional={adicional} opcoes={opcoes} fechar={fechar} />}
    </AbrirJanela>
  );
}

function Formulario({ adicional, opcoes, fechar }: { adicional?: Adicional; opcoes: Opcao[]; fechar: () => void }) {
  const [nome, setNome] = useState(adicional?.nome ?? "");
  const [preco, setPreco] = useState<number | null>(adicional?.preco_centavos ?? null);
  const [conflitos, setConflitos] = useState(adicional?.conflitos ?? []);
  const [aplicar, setAplicar] = useState(true);
  const { erro, setErro, salvando, enviar } = useSalvar(fechar);
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (preco === null) return setErro("Informe o preço. Se não tiver custo, escreva 0.");
        enviar(() => salvarAdicional({
          id: adicional?.id ?? null, nome, preco_centavos: preco, conflitos,
          aplicar_nos_planos: Boolean(adicional) && aplicar,
        }));
      }}
    >
      <Campo id="nome" rotulo="Nome">
        <input id="nome" className="entrada" required maxLength={120} value={nome} onChange={(e) => setNome(e.target.value)} />
      </Campo>
      <Campo id="preco" rotulo="Preço por mês">
        <CampoReais id="preco" valor={preco} aoMudar={setPreco} required />
      </Campo>
      {adicional ? (
        <label className="flex items-start gap-2.5">
          <input type="checkbox" checked={aplicar} onChange={(e) => setAplicar(e.target.checked)} />
          <span>
            Usar esse preço em todos os planos que já oferecem
            <span className="block text-[13px] text-fraco">Desmarque para manter o preço que cada plano tem hoje.</span>
          </span>
        </label>
      ) : (
        <p className="dica">Depois de salvar, inclua o adicional nos planos que vão oferecer.</p>
      )}
      <Marcar
        legenda="Não combina com" opcoes={opcoes.filter((o) => o.id !== adicional?.id)}
        marcadas={conflitos} aoMudar={setConflitos}
        dica="Marcados, os dois não podem ir juntos no mesmo plano."
      />
      <Rodape
        erro={erro} salvando={salvando} aoCancelar={fechar}
        apagavel={adicional && <Apagar tabela="adicionais" id={adicional.id} aoApagar={fechar} aviso="Só dá para apagar adicional que nenhum plano oferece." />}
      />
    </form>
  );
}
