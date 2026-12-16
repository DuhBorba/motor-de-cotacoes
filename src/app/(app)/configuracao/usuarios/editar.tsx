"use client";

import { useState, useTransition } from "react";
import { Aviso, Campo } from "@/componentes/basicos";
import { BotaoEnviar, Copiar } from "@/componentes/interativos";
import { celular, soDigitos } from "@/lib/formatos";
import { AbrirJanela, Rodape, useSalvar } from "../partes";
import { criarUsuario, editarUsuario, gerarSenha } from "./acoes";

type Base = { id: string; nome: string };
type Dados = { nome: string; whatsapp: string; papel: "admin" | "vendedor"; base_id: string };

function CamposComuns({ d, mudar, bases, travaPapel }: {
  d: Dados; mudar: (parte: Partial<Dados>) => void; bases: Base[]; travaPapel?: boolean;
}) {
  return (
    <>
      <Campo id="nome" rotulo="Nome">
        <input id="nome" className="entrada" required maxLength={80} value={d.nome} onChange={(e) => mudar({ nome: e.target.value })} />
      </Campo>
      <Campo id="whatsapp" rotulo="WhatsApp" dica="Sai na proposta, para o cliente falar com a pessoa.">
        <input id="whatsapp" type="tel" inputMode="numeric" className="entrada" placeholder="(11) 99999-9999"
          value={celular(d.whatsapp)} onChange={(e) => mudar({ whatsapp: soDigitos(e.target.value).slice(0, 11) })} />
      </Campo>
      <div className="grid gap-5 sm:grid-cols-2">
        <Campo id="papel" rotulo="Perfil" dica={travaPapel ? "Você não muda o próprio perfil." : undefined}>
          <select id="papel" className="entrada" disabled={travaPapel} value={d.papel} onChange={(e) => mudar({ papel: e.target.value as Dados["papel"] })}>
            <option value="vendedor">Vendas</option>
            <option value="admin">Administrador</option>
          </select>
        </Campo>
        <Campo id="base" rotulo="Base">
          <select id="base" className="entrada" required value={d.base_id} onChange={(e) => mudar({ base_id: e.target.value })}>
            <option value="">Escolha</option>
            {bases.map((b) => <option key={b.id} value={b.id}>{b.nome}</option>)}
          </select>
        </Campo>
      </div>
    </>
  );
}

function SenhaPronta({ senha, fechar }: { senha: string; fechar: () => void }) {
  return (
    <div className="grid gap-4">
      <Aviso tipo="certo">
        <p>Senha provisória:</p>
        <p className="mt-1 select-all font-mono text-[19px] font-bold">{senha}</p>
      </Aviso>
      <p>Ela só aparece agora. Passe para a pessoa e peça para trocar em Meu perfil.</p>
      <div className="flex justify-end gap-3">
        <Copiar texto={senha}>Copiar senha</Copiar>
        <button type="button" className="botao" onClick={fechar}>Pronto</button>
      </div>
    </div>
  );
}

export function NovoUsuario({ bases }: { bases: Base[] }) {
  return (
    <AbrirJanela titulo="Novo usuário" botao="Novo usuário" classe="botao">
      {(fechar) => <FormularioNovo bases={bases} fechar={fechar} />}
    </AbrirJanela>
  );
}

function FormularioNovo({ bases, fechar }: { bases: Base[]; fechar: () => void }) {
  const [d, setD] = useState<Dados>({ nome: "", whatsapp: "", papel: "vendedor", base_id: "" });
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, salvar] = useTransition();
  if (senha) return <SenhaPronta senha={senha} fechar={fechar} />;
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        setErro(null);
        salvar(async () => {
          const r = await criarUsuario({ ...d, email });
          if (r.ok) setSenha(r.senha);
          else setErro(r.erro);
        });
      }}
    >
      <Campo id="email" rotulo="E-mail">
        <input id="email" type="email" className="entrada" required autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value.trim())} />
      </Campo>
      <CamposComuns d={d} mudar={(p) => setD({ ...d, ...p })} bases={bases} />
      <Rodape erro={erro} salvando={salvando} aoCancelar={fechar} botao="Criar e ver a senha" />
    </form>
  );
}

export function EditarUsuario({ pessoa, bases, proprio }: {
  pessoa: Dados & { id: string; ativo: boolean }; bases: Base[]; proprio: boolean;
}) {
  return (
    <AbrirJanela titulo={pessoa.nome} botao="Editar" rotulo={`Editar ${pessoa.nome}`}>
      {(fechar) => <FormularioEdicao pessoa={pessoa} bases={bases} proprio={proprio} fechar={fechar} />}
    </AbrirJanela>
  );
}

function FormularioEdicao({ pessoa, bases, proprio, fechar }: {
  pessoa: Dados & { id: string; ativo: boolean }; bases: Base[]; proprio: boolean; fechar: () => void;
}) {
  const [d, setD] = useState(pessoa);
  const { erro, salvando, enviar } = useSalvar(fechar);
  return (
    <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); enviar(() => editarUsuario(d)); }}>
      <CamposComuns d={d} mudar={(p) => setD({ ...d, ...p })} bases={bases} travaPapel={proprio} />
      {!proprio && (
        <label className="flex items-start gap-2.5">
          <input type="checkbox" checked={d.ativo} onChange={(e) => setD({ ...d, ativo: e.target.checked })} />
          <span>
            Acesso ativo
            <span className="block text-[13px] text-fraco">Ao desativar, a pessoa sai na hora. As negociações dela continuam guardadas.</span>
          </span>
        </label>
      )}
      <Rodape erro={erro} salvando={salvando} aoCancelar={fechar} />
    </form>
  );
}

export function NovaSenha({ id, nome }: { id: string; nome: string }) {
  return (
    <AbrirJanela titulo={`Nova senha para ${nome}`} botao="Nova senha" rotulo={`Nova senha para ${nome}`}>
      {(fechar) => <FormularioSenha id={id} fechar={fechar} />}
    </AbrirJanela>
  );
}

function FormularioSenha({ id, fechar }: { id: string; fechar: () => void }) {
  const [senha, setSenha] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [gerando, gerar] = useTransition();
  if (senha) return <SenhaPronta senha={senha} fechar={fechar} />;
  return (
    <div className="grid gap-4">
      <p>A senha atual para de funcionar e uma provisória aparece aqui.</p>
      {erro && <Aviso tipo="perigo">{erro}</Aviso>}
      <div className="flex justify-end gap-3">
        <button type="button" className="botao botao--claro" onClick={fechar}>Cancelar</button>
        <BotaoEnviar
          type="button" enviando={gerando}
          onClick={() => gerar(async () => {
            const r = await gerarSenha(id);
            if (r.ok) setSenha(r.senha);
            else setErro(r.erro);
          })}
        >
          Gerar senha
        </BotaoEnviar>
      </div>
    </div>
  );
}
