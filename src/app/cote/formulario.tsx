"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Aviso, Campo } from "@/componentes/basicos";
import { Combo, type Opcao } from "@/componentes/combo";
import { consultar, useOpcoesDaFipe, type PrecoDaFipe } from "@/componentes/fipe";
import { BotaoEnviar, CampoReais } from "@/componentes/interativos";
import { Dinheiro } from "@/componentes/papel";
import { ESTADOS, ZERO_KM, celular, soDigitos } from "@/lib/formatos";
import { cotarPeloSite, guardarContato, type PedidoDoSite } from "./acoes";

const ROTA = "/api/site/fipe";
const TIPOS = [{ valor: "carro", nome: "Carro ou utilitário" }, { valor: "moto", nome: "Moto" }] as const;
const DIGITADO = { marca: "", modelo: "", ano: "", valor: null as number | null };
type Erros = Partial<Record<"marca" | "modelo" | "ano" | "valor" | "uf" | "nome" | "whatsapp" | "aceite", string>>;

export function FormularioDoSite({ codigo }: { codigo: string | null }) {
  const roteador = useRouter();
  const [passo, setPasso] = useState<1 | 2>(1);
  const [tipo, setTipo] = useState<"carro" | "moto">("carro");
  const [marca, setMarca] = useState<Opcao | null>(null);
  const [modelo, setModelo] = useState<Opcao | null>(null);
  const [ano, setAno] = useState<Opcao | null>(null);
  const [preco, setPreco] = useState<PrecoDaFipe | null>(null);
  const [semFipe, setSemFipe] = useState(false);
  const [digitado, setDigitado] = useState(DIGITADO);
  const [uf, setUf] = useState("");
  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [aceite, setAceite] = useState(false);
  const [empresa, setEmpresa] = useState("");
  const [erros, setErros] = useState<Erros>({});
  const [falha, setFalha] = useState<string | null>(null);
  const [recebido, setRecebido] = useState<{ vendedor: string; aviso: string | null } | null>(null);
  const [enviando, enviar] = useTransition();
  const titulo = useRef<HTMLHeadingElement>(null);
  // O contato guardado no passo 1 e, no passo 2, a chave de cada pedido diferente.
  const contatoId = useRef("");
  const envio = useRef({ conteudo: "", chave: "" });

  // Ao trocar de passo, o leitor de tela e o teclado vão para o título novo, e quem tinha
  // rolado a página volta para o começo do recibo.
  const jaAbriu = useRef(false);
  useEffect(() => {
    if (jaAbriu.current) {
      titulo.current?.focus({ preventScroll: true });
      const recibo = titulo.current?.closest("section");
      if (recibo && recibo.getBoundingClientRect().top < 0) recibo.scrollIntoView();
    }
    jaAbriu.current = true;
  }, [passo, recebido]);

  const cair = () => setSemFipe(true);
  const marcas = useOpcoesDaFipe(ROTA, passo === 2 && !semFipe ? { tipo } : null, cair);
  const modelos = useOpcoesDaFipe(ROTA, !semFipe && marca ? { tipo, marca: marca.codigo } : null, cair);
  const anos = useOpcoesDaFipe(
    ROTA, !semFipe && marca && modelo ? { tipo, marca: marca.codigo, modelo: modelo.codigo } : null, cair,
  );
  const estados = useMemo(
    () => Object.entries(ESTADOS).sort((a, b) => a[1].localeCompare(b[1], "pt-BR")), [],
  );

  const limpar = (...campos: (keyof Erros)[]) =>
    setErros((antes) => Object.fromEntries(Object.entries(antes).filter(([c]) => !campos.includes(c as keyof Erros))));
  const limparVeiculo = () => {
    setMarca(null);
    setModelo(null);
    setAno(null);
    setPreco(null);
    setDigitado(DIGITADO);
    limpar("marca", "modelo", "ano", "valor");
  };
  const escolherAno = async (opcao: Opcao) => {
    if (!marca || !modelo) return;
    setAno(opcao);
    setPreco(null);
    limpar("ano");
    const r = await consultar<{ preco: PrecoDaFipe }>(ROTA, {
      tipo, marca: marca.codigo, modelo: modelo.codigo, ano: opcao.codigo,
    });
    if (r) setPreco(r.preco);
    else cair();
  };

  const acusar = (novos: Erros) => {
    setErros(novos);
    const primeiro = Object.keys(novos)[0];
    if (primeiro) requestAnimationFrame(() => document.getElementById(primeiro)?.focus());
    return !primeiro;
  };
  const contato = () => ({
    id: contatoId.current, codigo, cliente_nome: nome, cliente_celular: whatsapp, uf,
    aceite: true as const, empresa: empresa as "",
  });

  /** O contato é guardado aqui: quem parar no passo 2 já está na lista do vendedor. */
  const avancar = (e: React.FormEvent) => {
    e.preventDefault();
    setFalha(null);
    const novos: Erros = {};
    if (nome.trim().length < 2) novos.nome = "Escreva o seu nome.";
    if (whatsapp.length < 10) novos.whatsapp = "Escreva o celular com DDD.";
    if (!uf) novos.uf = "Escolha o estado.";
    if (!aceite) novos.aceite = "Marque para ver os preços.";
    if (!acusar(novos)) return;
    contatoId.current ||= crypto.randomUUID();
    enviar(async () => {
      const r = await guardarContato(contato());
      if (r.ok) setPasso(2);
      else setFalha(r.erro);
    });
  };

  const concluir = (e: React.FormEvent) => {
    e.preventDefault();
    setFalha(null);
    const novos: Erros = {};
    if (semFipe) {
      if (!digitado.marca.trim()) novos.marca = "Escreva a marca.";
      if (!digitado.modelo.trim()) novos.modelo = "Escreva o modelo.";
      const n = Number(digitado.ano);
      if (digitado.ano === "" || (n !== 0 && (n < 1900 || n > 2100))) novos.ano = "Escreva o ano com 4 números.";
      if (!digitado.valor) novos.valor = "Escreva um valor aproximado.";
    } else {
      if (!marca) novos.marca = "Escolha a marca.";
      else if (!modelo) novos.modelo = "Escolha o modelo.";
      else if (!ano) novos.ano = "Escolha o ano.";
    }
    if (!acusar(novos)) return;

    const veiculo: PedidoDoSite["veiculo"] | null = semFipe
      ? {
          modo: "digitado", tipo, marca: digitado.marca, modelo: digitado.modelo,
          ano_modelo: digitado.ano === "0" ? ZERO_KM : Number(digitado.ano),
          valor_fipe_centavos: digitado.valor ?? 0,
        }
      : marca && modelo && ano
        ? { modo: "fipe", tipo, marca: marca.codigo, modelo: modelo.codigo, ano: ano.codigo }
        : null;
    if (!veiculo) return;
    const dados = { ...contato(), veiculo };
    // Mesmo conteúdo, mesma chave: clicar de novo não gera outra cotação.
    const conteudo = JSON.stringify(dados);
    if (envio.current.conteudo !== conteudo) envio.current = { conteudo, chave: crypto.randomUUID() };
    enviar(async () => {
      const r = await cotarPeloSite({ ...dados, chave: envio.current.chave });
      if (!r.ok) {
        if (!r.semFipe) return setFalha(r.erro);
        setDigitado({ marca: marca?.nome ?? "", modelo: modelo?.nome ?? "", ano: "", valor: preco?.valor_fipe_centavos ?? null });
        return setSemFipe(true);
      }
      if (r.token !== null) roteador.push(`/p/${r.token}`);
      else setRecebido({ vendedor: r.vendedor, aviso: r.aviso });
    });
  };

  const entrada = (campo: keyof Erros) => ({
    id: campo,
    className: "entrada",
    "aria-invalid": erros[campo] ? (true as const) : undefined,
    "aria-describedby": erros[campo] ? `${campo}-erro` : undefined,
  });
  const nomeDoVeiculo = semFipe
    ? `${digitado.marca} ${digitado.modelo}`
    : `${preco?.marca ?? marca?.nome} ${preco?.modelo ?? modelo?.nome}`;

  if (recebido) {
    return (
      <div className="grid gap-4" role="status">
        <p className="miudo">Pedido recebido</p>
        <h2 ref={titulo} tabIndex={-1} className="text-[24px] outline-none">Obrigado, {nome.trim().split(" ")[0]}</h2>
        {recebido.aviso && <p className="font-medium">{recebido.aviso}</p>}
        <p className="text-texto">
          {recebido.vendedor} já recebeu os dados do seu {nomeDoVeiculo} e vai chamar você no WhatsApp{" "}
          <span className="numeros whitespace-nowrap">{celular(whatsapp)}</span>.
        </p>
        <button
          type="button" className="botao botao--claro"
          onClick={() => {
            limparVeiculo();
            setSemFipe(false);
            setRecebido(null);
            contatoId.current = crypto.randomUUID();
          }}
        >
          Cotar outro veículo
        </button>
      </div>
    );
  }

  if (passo === 2) {
    return (
      <form onSubmit={concluir} noValidate className="grid gap-4">
        <div>
          <p className="miudo">Passo 2 de 2</p>
          <h2 ref={titulo} tabIndex={-1} className="mt-1 text-[24px] outline-none">Qual é o veículo?</h2>
          <p className="mt-1 text-texto">
            {nome.trim().split(" ")[0]}, falta só isso para ver os preços.{" "}
            <button type="button" className="elo" onClick={() => setPasso(1)}>Corrigir meus dados</button>
          </p>
        </div>
        <div className="grid grid-cols-[3fr_2fr] gap-2" role="radiogroup" aria-label="Tipo do veículo">
          {TIPOS.map((t) => (
            <label key={t.valor} className="pilula">
              <input
                type="radio" name="tipo" checked={tipo === t.valor}
                onChange={() => { setTipo(t.valor); limparVeiculo(); }}
              />
              <span>{t.nome}</span>
            </label>
          ))}
        </div>

        {semFipe ? (
          <>
            <Aviso>
              A tabela FIPE não respondeu agora. Escreva os dados do veículo e o vendedor confere o valor.{" "}
              <button type="button" className="elo" onClick={() => { limparVeiculo(); setFalha(null); setSemFipe(false); }}>
                Tentar a FIPE de novo
              </button>
            </Aviso>
            <Campo id="marca" rotulo="Marca" erro={erros.marca}>
              <input
                {...entrada("marca")} maxLength={80} autoComplete="off" value={digitado.marca}
                onChange={(e) => { setDigitado({ ...digitado, marca: e.target.value }); limpar("marca"); }}
              />
            </Campo>
            <Campo id="modelo" rotulo="Modelo" erro={erros.modelo}>
              <input
                {...entrada("modelo")} maxLength={160} autoComplete="off" placeholder="Onix 1.0 LT" value={digitado.modelo}
                onChange={(e) => { setDigitado({ ...digitado, modelo: e.target.value }); limpar("modelo"); }}
              />
            </Campo>
            <div className="grid grid-cols-2 gap-4">
              <Campo id="ano" rotulo="Ano do modelo" erro={erros.ano} dica="Zero km? Escreva 0.">
                <input
                  {...entrada("ano")} inputMode="numeric" autoComplete="off" placeholder="2022" value={digitado.ano}
                  onChange={(e) => { setDigitado({ ...digitado, ano: soDigitos(e.target.value).slice(0, 4) }); limpar("ano"); }}
                />
              </Campo>
              <Campo id="valor" rotulo="Quanto vale hoje" erro={erros.valor}>
                <CampoReais
                  id="valor" valor={digitado.valor} placeholder="0,00"
                  aoMudar={(valor) => { setDigitado((d) => ({ ...d, valor })); limpar("valor"); }}
                />
              </Campo>
            </div>
          </>
        ) : (
          <>
            <Campo id="marca" rotulo="Marca" erro={erros.marca}>
              <Combo
                id="marca" opcoes={marcas.opcoes} carregando={marcas.carregando} escolhida={marca}
                placeholder="Escreva para buscar"
                aoEscolher={(o) => { limparVeiculo(); setMarca(o); }}
              />
            </Campo>
            <Campo id="modelo" rotulo="Modelo" erro={erros.modelo}>
              <Combo
                id="modelo" opcoes={modelos.opcoes} carregando={modelos.carregando} escolhida={modelo}
                desabilitado={!marca} placeholder={marca ? "Escreva para buscar" : "Escolha a marca primeiro"}
                aoEscolher={(o) => { setModelo(o); setAno(null); setPreco(null); limpar("modelo", "ano"); }}
              />
            </Campo>
            <Campo id="ano" rotulo="Ano do modelo" erro={erros.ano}>
              <Combo
                id="ano" opcoes={anos.opcoes} carregando={anos.carregando} escolhida={ano}
                desabilitado={!modelo} placeholder={modelo ? "Escolha" : "Escolha o modelo primeiro"}
                aoEscolher={escolherAno}
              />
            </Campo>
          </>
        )}

        {ano && !semFipe && (
          <p className="picote flex items-baseline justify-between gap-3 pt-3" role="status">
            <span className="text-texto">{preco ? `Valor na FIPE de ${preco.referencia}` : "Buscando o valor..."}</span>
            {preco && <Dinheiro centavos={preco.valor_fipe_centavos} className="text-[18px] font-bold" />}
          </p>
        )}
        {falha && <Aviso tipo="perigo">{falha}</Aviso>}
        <BotaoEnviar enviando={enviando} className="min-h-[52px]! text-[16px]!">Ver os meus preços</BotaoEnviar>
      </form>
    );
  }

  return (
    <form onSubmit={avancar} noValidate className="grid gap-4">
      <div>
        <p className="miudo">Passo 1 de 2</p>
        <h2 ref={titulo} tabIndex={-1} className="mt-1 text-[24px] outline-none">Para quem é a cotação?</h2>
      </div>
      <Campo id="nome" rotulo="Seu nome" erro={erros.nome}>
        <input
          {...entrada("nome")} autoComplete="name" maxLength={120} value={nome}
          onChange={(e) => { setNome(e.target.value); limpar("nome"); }}
        />
      </Campo>
      <Campo id="whatsapp" rotulo="Seu WhatsApp" erro={erros.whatsapp}>
        <input
          {...entrada("whatsapp")} type="tel" inputMode="numeric" autoComplete="tel-national"
          placeholder="(11) 99999-9999" value={celular(whatsapp)}
          onChange={(e) => { setWhatsapp(soDigitos(e.target.value).replace(/^55(?=\d{10,11}$)/, "").slice(0, 11)); limpar("whatsapp"); }}
        />
      </Campo>
      <Campo id="uf" rotulo="Estado onde o veículo circula" erro={erros.uf}>
        <select {...entrada("uf")} value={uf} onChange={(e) => { setUf(e.target.value); limpar("uf"); }}>
          <option value="">Escolha</option>
          {estados.map(([sigla, n]) => <option key={sigla} value={sigla}>{n}</option>)}
        </select>
      </Campo>
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Empresa<input name="empresa" tabIndex={-1} autoComplete="off" value={empresa} onChange={(e) => setEmpresa(e.target.value)} /></label>
      </div>
      <div>
        <label className="flex items-start gap-2.5 py-1">
          <input
            id="aceite" type="checkbox" checked={aceite} aria-describedby={erros.aceite ? "aceite-erro" : undefined}
            onChange={(e) => { setAceite(e.target.checked); limpar("aceite"); }}
          />
          <span>Aceito que um vendedor me chame no WhatsApp sobre essa cotação.</span>
        </label>
        {erros.aceite && <p className="erro-campo mt-1" id="aceite-erro">{erros.aceite}</p>}
      </div>
      {falha && <Aviso tipo="perigo">{falha}</Aviso>}
      <BotaoEnviar enviando={enviando} className="min-h-[52px]! text-[16px]!">Continuar</BotaoEnviar>
      <p className="dica text-center">Site de demonstração: pode inventar o nome e o número.</p>
    </form>
  );
}
