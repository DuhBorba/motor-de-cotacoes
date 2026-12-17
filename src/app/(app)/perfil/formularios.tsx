"use client";

import { useActionState, useState } from "react";
import { Aviso, Campo } from "@/componentes/basicos";
import { BotaoEnviar } from "@/componentes/interativos";
import { celular, soDigitos } from "@/lib/formatos";
import { salvarPerfil, trocarSenha } from "./acoes";

export function MeusDados({ nome, whatsapp }: { nome: string; whatsapp: string }) {
  const [resposta, acao, enviando] = useActionState(salvarPerfil, null);
  const [n, setN] = useState(nome);
  const [w, setW] = useState(whatsapp);
  const igual = n.trim() === nome && w === whatsapp;
  return (
    <form action={acao} className="cartao grid gap-4">
      <h2>Como o cliente fala com você</h2>
      <p className="text-fraco">O nome e o WhatsApp saem em toda proposta que você gerar daqui para a frente.</p>
      <Campo id="nome" rotulo="Nome">
        <input id="nome" name="nome" className="entrada" required maxLength={80} value={n} onChange={(e) => setN(e.target.value)} />
      </Campo>
      <Campo id="whatsapp" rotulo="WhatsApp">
        <input
          id="whatsapp" name="whatsapp" type="tel" inputMode="numeric" className="entrada" required
          placeholder="(11) 99999-9999" value={celular(w)}
          onChange={(e) => setW(soDigitos(e.target.value).slice(0, 11))}
        />
      </Campo>
      {resposta && (resposta.ok ? <Aviso tipo="certo">Dados salvos.</Aviso> : <Aviso tipo="perigo">{resposta.erro}</Aviso>)}
      <BotaoEnviar
        enviando={enviando} disabled={igual} title={igual ? "Nada mudou ainda" : undefined}
        className="justify-self-end"
      >
        Salvar
      </BotaoEnviar>
    </form>
  );
}

export function MinhaSenha() {
  const [resposta, acao, enviando] = useActionState(trocarSenha, null);
  const [pronto, setPronto] = useState(false);
  return (
    <form
      action={acao} className="cartao grid gap-4"
      onInput={(e) => setPronto(e.currentTarget.checkValidity())} onReset={() => setPronto(false)}
    >
      <h2>Trocar a senha</h2>
      <Campo id="atual" rotulo="Senha atual">
        <input id="atual" name="atual" type="password" autoComplete="current-password" className="entrada" required />
      </Campo>
      <Campo id="nova" rotulo="Senha nova" dica="Pelo menos 10 letras ou números.">
        <input id="nova" name="nova" type="password" autoComplete="new-password" className="entrada" required minLength={10} maxLength={72} />
      </Campo>
      {resposta && (resposta.ok ? <Aviso tipo="certo">Senha trocada.</Aviso> : <Aviso tipo="perigo">{resposta.erro}</Aviso>)}
      <BotaoEnviar
        enviando={enviando} disabled={!pronto} title={pronto ? undefined : "Preencha as duas senhas"}
        className="justify-self-end"
      >
        Trocar a senha
      </BotaoEnviar>
    </form>
  );
}
