"use client";

import { Eye, EyeOff } from "lucide-react";
import { useActionState, useState } from "react";
import { Aviso, Campo } from "@/componentes/basicos";
import { BotaoEnviar } from "@/componentes/interativos";
import { entrar } from "./acoes";

export function FormularioDeLogin() {
  const [resposta, acao, enviando] = useActionState(entrar, null);
  const [visivel, setVisivel] = useState(false);
  const [email, setEmail] = useState("");
  return (
    <form action={acao} className="grid gap-5">
      <Campo id="email" rotulo="E-mail">
        <input
          id="email" name="email" type="email" autoComplete="username" required autoFocus
          className="entrada" placeholder="voce@empresa.com.br"
          value={email} onChange={(e) => setEmail(e.target.value)}
        />
      </Campo>
      <Campo id="senha" rotulo="Senha">
        <div className="relative">
          <input
            id="senha" name="senha" type={visivel ? "text" : "password"}
            autoComplete="current-password" required className="entrada pr-12!"
          />
          <button
            type="button" className="botao-icone absolute! right-1 top-1"
            onClick={() => setVisivel(!visivel)}
          >
            {visivel ? <EyeOff size={19} aria-hidden /> : <Eye size={19} aria-hidden />}
            <span className="sr-only">{visivel ? "Esconder a senha" : "Mostrar a senha"}</span>
          </button>
        </div>
      </Campo>
      {resposta && !resposta.ok && <Aviso tipo="perigo">{resposta.erro}</Aviso>}
      <BotaoEnviar enviando={enviando} className="w-full">Entrar</BotaoEnviar>
      <p className="dica">Esqueceu a senha? O administrador gera uma nova em Configuração, Usuários.</p>
    </form>
  );
}
