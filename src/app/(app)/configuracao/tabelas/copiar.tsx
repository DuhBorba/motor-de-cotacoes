"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Campo } from "@/componentes/basicos";
import { copiarTabela } from "../acoes";
import { AbrirJanela, Rodape } from "../partes";

type Opcao = { id: string; nome: string };
type Props = { tabelas: (Opcao & { regional: string })[]; regionais: Opcao[]; hoje: string };

export function CopiarTabela(props: Props) {
  return (
    <AbrirJanela titulo="Nova tabela de preços" botao="Nova tabela" classe="botao">
      {(fechar) => <Formulario {...props} fechar={fechar} />}
    </AbrirJanela>
  );
}

function Formulario({ tabelas, regionais, hoje, fechar }: Props & { fechar: () => void }) {
  const roteador = useRouter();
  const [origem, setOrigem] = useState(tabelas[0]?.id ?? "");
  const [regional, setRegional] = useState(tabelas[0]?.regional ?? "");
  const [nome, setNome] = useState("");
  const [inicio, setInicio] = useState(hoje);
  const [encerrar, setEncerrar] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, salvar] = useTransition();
  const regionalDe = (id: string) => tabelas.find((t) => t.id === id)?.regional;
  const mesma = regionalDe(origem) === regional;
  const nomeRegional = Object.fromEntries(regionais.map((r) => [r.id, r.nome]));
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        setErro(null);
        salvar(async () => {
          const r = await copiarTabela({
            origem, regional, nome, vigente_de: inicio, encerrar_origem: mesma && encerrar,
          });
          if (r.ok) roteador.push(`/configuracao/tabelas/${r.id}`);
          else setErro(r.erro);
        });
      }}
    >
      <p className="text-texto">A tabela nova nasce como cópia de outra. Depois você ajusta os valores.</p>
      <Campo id="origem" rotulo="Copiar de">
        <select
          id="origem" className="entrada" value={origem}
          onChange={(e) => {
            setOrigem(e.target.value);
            setRegional(regionalDe(e.target.value) ?? regional);
          }}
        >
          {tabelas.map((t) => (
            <option key={t.id} value={t.id}>
              {nomeRegional[t.regional]}: {t.nome.replace(/\s+—\s+/g, ", ")}
            </option>
          ))}
        </select>
      </Campo>
      <Campo id="regional" rotulo="Para a regional">
        <select
          id="regional" className="entrada" value={regional}
          onChange={(e) => setRegional(e.target.value)}
        >
          {regionais.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}
        </select>
      </Campo>
      <div className="grid gap-5 sm:grid-cols-2">
        <Campo id="nome" rotulo="Nome">
          <input
            id="nome" className="entrada" required maxLength={80} placeholder="Tabela 2027"
            value={nome} onChange={(e) => setNome(e.target.value)}
          />
        </Campo>
        <Campo id="inicio" rotulo="Vale a partir de">
          <input
            id="inicio" type="date" className="entrada" required value={inicio}
            onChange={(e) => setInicio(e.target.value)}
          />
        </Campo>
      </div>
      {mesma && (
        <label className="flex items-start gap-2.5">
          <input
            type="checkbox" checked={encerrar} onChange={(e) => setEncerrar(e.target.checked)}
          />
          Encerrar a tabela copiada na véspera
        </label>
      )}
      <Rodape erro={erro} salvando={salvando} aoCancelar={fechar} botao="Criar tabela" />
    </form>
  );
}
