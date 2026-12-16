"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Aviso, Campo } from "@/componentes/basicos";
import { BotaoEnviar, CampoReais } from "@/componentes/interativos";
import { salvarTabela } from "../../acoes";
import { Apagar } from "../../partes";

type Tabela = {
  id: string;
  nome: string;
  vigente_de: string;
  vigente_ate: string | null;
  adesao_padrao_centavos: number;
};

export function DadosDaTabela({ tabela }: { tabela: Tabela }) {
  const roteador = useRouter();
  const [t, setT] = useState(tabela);
  const [adesao, setAdesao] = useState<number | null>(tabela.adesao_padrao_centavos);
  const [situacao, setSituacao] = useState<{ ok: boolean; texto: string } | null>(null);
  const [salvando, salvar] = useTransition();
  return (
    <form
      className="cartao grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (adesao === null) return setSituacao({ ok: false, texto: "Informe a adesão padrão." });
        setSituacao(null);
        salvar(async () => {
          const r = await salvarTabela({ ...t, adesao_padrao_centavos: adesao });
          setSituacao(r.ok ? { ok: true, texto: "Dados salvos." } : { ok: false, texto: r.erro });
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr]">
        <Campo id="nome" rotulo="Nome">
          <input
            id="nome" className="entrada" required maxLength={80} value={t.nome}
            onChange={(e) => setT({ ...t, nome: e.target.value })}
          />
        </Campo>
        <Campo id="de" rotulo="Vale a partir de">
          <input
            id="de" type="date" className="entrada" required value={t.vigente_de}
            onChange={(e) => setT({ ...t, vigente_de: e.target.value })}
          />
        </Campo>
        <Campo id="ate" rotulo="Vale até" dica="Em branco: sem fim.">
          <input
            id="ate" type="date" className="entrada" value={t.vigente_ate ?? ""}
            onChange={(e) => setT({ ...t, vigente_ate: e.target.value || null })}
          />
        </Campo>
        <Campo id="adesao" rotulo="Adesão padrão">
          <CampoReais id="adesao" valor={adesao} aoMudar={setAdesao} required />
        </Campo>
      </div>
      {situacao && <Aviso tipo={situacao.ok ? "certo" : "perigo"}>{situacao.texto}</Aviso>}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <div className="mr-auto">
          <Apagar
            tabela="tabelas_preco" id={t.id}
            aoApagar={() => roteador.push("/configuracao/tabelas")}
            aviso="As faixas e os preços dessa tabela somem. As cotações já geradas continuam iguais."
          />
        </div>
        <BotaoEnviar enviando={salvando}>Salvar dados</BotaoEnviar>
      </div>
    </form>
  );
}
