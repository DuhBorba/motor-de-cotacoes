"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Aviso, Campo } from "@/componentes/basicos";
import { BotaoEnviar } from "@/componentes/interativos";
import { soDigitos } from "@/lib/formatos";
import { salvarPlano } from "../acoes";
import { AbrirJanela, Apagar, Marcar } from "../partes";

type Opcao = { id: string; nome: string };
export type Plano = {
  id: string;
  nome: string;
  descricao: string;
  tipo_veiculo: "carro" | "moto" | "caminhao";
  ordem: number;
  regionais: string[];
};

export function NovoPlano({ regionais }: { regionais: Opcao[] }) {
  return (
    <AbrirJanela titulo="Novo plano" botao="Novo plano" classe="botao">
      {() => <DadosDoPlano regionais={regionais} />}
    </AbrirJanela>
  );
}

export function DadosDoPlano({ plano, temPreco, regionais }: { plano?: Plano; temPreco?: boolean; regionais: Opcao[] }) {
  const roteador = useRouter();
  const [p, setP] = useState<Omit<Plano, "id">>(
    plano ?? {
      nome: "", descricao: "", tipo_veiculo: "carro", ordem: 100,
      regionais: regionais.map((r) => r.id),
    },
  );
  const [situacao, setSituacao] = useState<{ ok: boolean; texto: string } | null>(null);
  const [salvando, salvar] = useTransition();
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        setSituacao(null);
        salvar(async () => {
          const r = await salvarPlano({ ...p, id: plano?.id ?? null });
          if (!r.ok) return setSituacao({ ok: false, texto: r.erro });
          if (plano) setSituacao({ ok: true, texto: "Plano salvo." });
          else roteador.push(`/configuracao/planos/${r.id}`);
        });
      }}
    >
      <Campo id="nome" rotulo="Nome">
        <input
          id="nome" className="entrada" required maxLength={60} value={p.nome}
          onChange={(e) => setP({ ...p, nome: e.target.value })}
        />
      </Campo>
      <Campo id="descricao" rotulo="Frase de apoio" dica="Aparece embaixo do nome, na proposta.">
        <input
          id="descricao" className="entrada" maxLength={160} value={p.descricao}
          onChange={(e) => setP({ ...p, descricao: e.target.value })}
        />
      </Campo>
      <div className="grid gap-5 sm:grid-cols-2">
        <Campo id="tipo" rotulo="Tipo de veículo">
          <select
            id="tipo" className="entrada" value={p.tipo_veiculo}
            onChange={(e) => setP({ ...p, tipo_veiculo: e.target.value as Plano["tipo_veiculo"] })}
          >
            <option value="carro">Carro</option>
            <option value="moto">Moto</option>
            <option value="caminhao">Caminhão</option>
          </select>
        </Campo>
        <Campo id="ordem" rotulo="Ordem na cotação" dica="O menor aparece primeiro.">
          <input
            id="ordem" className="entrada" inputMode="numeric" required value={String(p.ordem)}
            onChange={(e) => setP({ ...p, ordem: Number(soDigitos(e.target.value).slice(0, 4)) })}
          />
        </Campo>
      </div>
      <Marcar
        legenda="Regionais que atende" opcoes={regionais} marcadas={p.regionais}
        aoMudar={(r) => setP({ ...p, regionais: r })}
      />
      {situacao && <Aviso tipo={situacao.ok ? "certo" : "perigo"}>{situacao.texto}</Aviso>}
      <div className="flex flex-wrap items-center justify-end gap-3">
        {plano && (
          <div className="mr-auto">
            <Apagar
              tabela="planos" id={plano.id} aoApagar={() => roteador.push("/configuracao/planos")}
              aviso="O plano some da lista. As cotações antigas continuam."
              emUso={temPreco && "Tem mensalidade em alguma tabela. Apague os preços dele em Tabelas antes."}
            />
          </div>
        )}
        <BotaoEnviar enviando={salvando}>
          {plano ? "Salvar dados" : "Criar e montar o plano"}
        </BotaoEnviar>
      </div>
    </form>
  );
}
