"use client";

import { useState } from "react";
import { Campo } from "@/componentes/basicos";
import { ESTADOS } from "@/lib/formatos";
import { salvarRegional } from "../acoes";
import { AbrirJanela, Apagar, Rodape, useSalvar } from "../partes";

type Regional = { id: string; nome: string; ufs: string[]; tabelas: number };

export function EditarRegional({ regional, donos }: { regional?: Regional; donos: Record<string, string> }) {
  return (
    <AbrirJanela
      larga titulo={regional ? `Regional ${regional.nome}` : "Nova regional"}
      botao={regional ? "Editar" : "Nova regional"} rotulo={regional && `Editar ${regional.nome}`}
      classe={regional ? undefined : "botao"}
    >
      {(fechar) => <Formulario regional={regional} donos={donos} fechar={fechar} />}
    </AbrirJanela>
  );
}

function Formulario({ regional, donos, fechar }: {
  regional?: Regional; donos: Record<string, string>; fechar: () => void;
}) {
  const [nome, setNome] = useState(regional?.nome ?? "");
  const [ufs, setUfs] = useState(regional?.ufs ?? []);
  const { erro, salvando, enviar } = useSalvar(fechar);
  const mudam = ufs.filter((uf) => donos[uf] && donos[uf] !== regional?.nome);
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        enviar(() => salvarRegional({ id: regional?.id ?? null, nome, ufs }));
      }}
    >
      <Campo id="nome" rotulo="Nome">
        <input id="nome" className="entrada" required maxLength={60} value={nome} onChange={(e) => setNome(e.target.value)} />
      </Campo>
      <fieldset>
        <legend className="rotulo mb-2">Estados</legend>
        <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-3">
          {Object.entries(ESTADOS).sort((a, b) => a[1].localeCompare(b[1], "pt-BR")).map(([uf, estado]) => (
            <label key={uf} className="flex min-h-[36px] items-center gap-2">
              <input
                type="checkbox" checked={ufs.includes(uf)}
                onChange={(e) => setUfs(e.target.checked ? [...ufs, uf] : ufs.filter((x) => x !== uf))}
              />
              <span className="leading-tight">
                {estado}
                {donos[uf] && donos[uf] !== regional?.nome && (
                  <span className="block text-[13px] text-fraco">hoje em {donos[uf]}</span>
                )}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {mudam.length > 0 && (
        <p className="font-medium text-atencao">
          {mudam.map((uf) => ESTADOS[uf]).join(", ")} {mudam.length === 1 ? "sai" : "saem"} da regional atual. Um estado fica em uma só.
        </p>
      )}
      <Rodape
        erro={erro} salvando={salvando} aoCancelar={fechar}
        apagavel={regional && (
          <Apagar tabela="regionais" id={regional.id} aoApagar={fechar}
            aviso="Os estados ficam sem regional e as bases deixam de atendê-la. As cotações antigas continuam."
            emUso={regional.tabelas > 0 && `Tem ${regional.tabelas} ${regional.tabelas === 1 ? "tabela" : "tabelas"} de preços. Apague em Tabelas antes.`} />
        )}
      />
    </form>
  );
}
