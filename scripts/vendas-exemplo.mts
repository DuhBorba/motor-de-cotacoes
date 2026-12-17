/**
 * Enche o banco com dois meses e meio de vendas inventadas, para ver a tela Vendas com vida.
 * Local: npm run vendas:exemplo
 *
 * Os preços saem do motor, com as tabelas de verdade. As pessoas são inventadas, e os celulares
 * são números que não existem. Cotação não se apaga: por isso só roda no banco local.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { createClient } from "@supabase/supabase-js";
import type { Catalogo, TipoVeiculo } from "../src/motor/tipos.ts";

const { SUPABASE_URL: url = "", SUPABASE_SECRET_KEY: chave = "" } = process.env;
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url) || !chave) {
  console.error("Este script só roda com o Supabase local no .env.local.");
  process.exit(1);
}

// O motor importa sem extensão, que o Next resolve e o Node não.
registerHooks({
  resolve: (alvo, contexto, seguir) =>
    seguir(/^\.\.?\/[^.]+$/.test(alvo) ? `${alvo}.ts` : alvo, contexto),
});
const { cotar, somarDias } = await import("../src/motor/index.ts");
const dados = JSON.parse(readFileSync("docs/teste/dados.json", "utf8")) as Catalogo;
const banco = createClient(url, chave, { auth: { persistSession: false } });
const certo = <T,>({ data, error }: { data: T; error: { message: string } | null }) => {
  if (error) throw new Error(error.message);
  return data;
};

// Sorteio com semente: rodar em outro banco dá as mesmas vendas.
let semente = 20261217;
const sorteio = () => (semente = (semente * 48271) % 2147483647) / 2147483647;
const um = <T,>(lista: readonly T[]) => lista[Math.floor(sorteio() * lista.length)];

const EQUIPE = [
  { nome: "Bruna Lima", base_id: "ligados-007", peso: 5, fecha: 0.62 },
  { nome: "Caio Mendes", base_id: "parceiros-a", peso: 3, fecha: 0.45 },
  { nome: "Débora Alves", base_id: "ligados-041", peso: 3, fecha: 0.55 },
];
const VEICULOS: { tipo: TipoVeiculo; marca: string; modelo: string; ano: number; fipe: number; ufs: string[] }[] = [
  { tipo: "carro", marca: "Hyundai", modelo: "Creta Attitude 1.6 16V Flex Aut.", ano: 2018, fipe: 77829, ufs: ["SP", "MG", "RJ"] },
  { tipo: "carro", marca: "Toyota", modelo: "ETIOS XLS Sedan 1.5 Flex 16V 4p Mec.", ano: 2014, fipe: 42985, ufs: ["GO", "SP", "DF"] },
  { tipo: "carro", marca: "VW - VolksWagen", modelo: "Polo Highline TSI 1.0 Flex 12V Aut.", ano: 2023, fipe: 90954, ufs: ["PR", "SP", "PA"] },
  { tipo: "carro", marca: "Renault", modelo: "Clio Authentique Hi-Flex 1.0 16V 5p", ano: 2006, fipe: 15000, ufs: ["PR", "SC"] },
  { tipo: "carro", marca: "Jeep", modelo: "COMPASS SPORT T270 1.3 TB 4x2 Flex Aut.", ano: 2022, fipe: 99388, ufs: ["BA", "SP"] },
  { tipo: "carro", marca: "Ford", modelo: "Ranger XL 2.3 16v 137cv 4x2 CD Repower.", ano: 2008, fipe: 49985, ufs: ["RS", "MT"] },
  { tipo: "moto", marca: "HONDA", modelo: "CB 500F", ano: 2018, fipe: 29465, ufs: ["PE", "SP", "CE"] },
];
const NOMES = ["Alice", "Bento", "Clara", "Davi", "Elisa", "Fábio", "Gabriela", "Heitor", "Iara", "João", "Karina", "Lucas", "Marta", "Nuno", "Olga", "Paulo", "Rita", "Sérgio", "Tainá", "Vera"];
const SOBRENOMES = ["Aguiar", "Barros", "Couto", "Dutra", "Esteves", "Freitas", "Gomes", "Holanda", "Leal", "Moraes", "Pires", "Queiroz", "Rocha", "Siqueira", "Teles"];
const MOTIVOS = ["Achou caro", "Achou caro", "Achou caro", "Não respondeu mais", "Não respondeu mais", "Fechou com outra empresa", "Desistiu ou vendeu o veículo"];

const perfis = certo(await banco.from("perfis").select("id, nome, email, whatsapp, base_id, papel")) ?? [];
if (perfis.some((p) => p.email === "bruna.lima@exemplo.com.br")) {
  console.log("As vendas de exemplo já estão neste banco.");
  process.exit(0);
}
const vendedor = perfis.find((p) => p.papel === "vendedor" && p.nome === "Vitor Vendedor");
if (!vendedor) throw new Error("Rode antes: npm run usuarios:teste");
const gente = [{ ...vendedor, peso: 4, fecha: 0.5 }];
for (const [i, p] of EQUIPE.entries()) {
  const email = `${p.nome.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(" ", ".")}@exemplo.com.br`;
  const { data, error } = await banco.auth.admin.createUser({
    email, password: randomBytes(18).toString("base64url"), email_confirm: true,
  });
  if (error) throw new Error(error.message);
  const perfil = { id: data.user.id, email, nome: p.nome, papel: "vendedor", base_id: p.base_id, whatsapp: `1190000001${i}` };
  // Inativos: ninguém entra por eles, e o cliente do site não cai para quem não existe.
  certo(await banco.from("perfis").insert({ ...perfil, ativo: false }));
  gente.push({ ...perfil, peso: p.peso, fecha: p.fecha });
}
const roda = gente.flatMap((p) => Array.from({ length: p.peso }, () => p));

const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const agora = Date.now();
const instante = (dia: string, hora: number) =>
  new Date(Math.min(Date.parse(`${dia}T${String(hora).padStart(2, "0")}:${String(Math.floor(sorteio() * 60)).padStart(2, "0")}:00-03:00`), agora - 60_000)).toISOString();
let vendas = 0;
let total = 0;
for (let atras = 76; atras >= 0; atras--) {
  const dia = somarDias(hoje, -atras);
  const semana = new Date(`${dia}T12:00:00Z`).getUTCDay();
  // Domingo quase não tem movimento, e a equipe cresce ao longo dos meses.
  const chegam = Math.round((semana === 0 ? 0.4 : semana === 6 ? 1 : 2.4) * (1.35 - atras / 130) * (0.4 + sorteio() * 1.2));
  for (let i = 0; i < chegam; i++) {
    const quem = um(roda);
    const v = um(VEICULOS);
    const uf = um(v.ufs);
    const fipe = Math.round(v.fipe * (0.94 + sorteio() * 0.06)) * 100;
    const cliente = { cliente_nome: `${um(NOMES)} ${um(SOBRENOMES)}`, cliente_celular: `1190000${String(1000 + total)}` };
    const veiculo = { tipo: v.tipo, marca: v.marca, modelo: v.modelo, ano_modelo: v.ano, valor_fipe_centavos: fipe, uf };
    const r = cotar(dados, { ...veiculo, data: dia, base: quem.base_id, cupom_pct: um([null, null, 5, 10]) });
    if (r.status !== "ok") continue;
    total++;

    const chegou = instante(dia, 8 + Math.floor(sorteio() * 7));
    const fechouEm = somarDias(dia, Math.floor(sorteio() * 5));
    const site = sorteio() < 0.35;
    // Quem chegou há pouco ainda está em aberto; dos antigos, quase todos já decidiram.
    const decidiu = fechouEm <= hoje && sorteio() < (atras > 12 ? 0.94 : 0.5);
    const vendeu = decidiu && sorteio() < quem.fecha;
    const etapa = vendeu ? "cotacao" : decidiu ? "perdida" : um(["novo_lead", "cotacao", "cotacao", "em_negociacao"] as const);
    const desde = decidiu ? instante(fechouEm, 15) : chegou;
    const id = randomUUID();
    certo(await banco.from("negociacoes").insert({
      id, vendedor_id: quem.id, ...cliente, ...veiculo, criada_em: chegou, atualizada_em: desde,
      origem: site ? "site" : "vendedor", aceite_em: site ? chegou : null,
      etapa, etapa_desde: desde, motivo_perda: etapa === "perdida" ? um(MOTIVOS) : null,
    }));
    if (etapa === "novo_lead") continue;

    const tabela = dados.tabelas.find((t) => t.id === r.tabela)!;
    const cotacao = randomUUID();
    certo(await banco.from("cotacoes").insert({
      id: cotacao, negociacao_id: id, vendedor_id: quem.id, chave_envio: randomUUID(), criada_em: chegou,
      data: dia, valida_ate: r.valida_ate, status: "ok", regional_id: r.regional, tabela_id: r.tabela,
      categoria_id: r.categoria,
      retrato: {
        versao: 1, cotado_por: { id: quem.id, nome: quem.nome }, vendedor: { nome: quem.nome, whatsapp: quem.whatsapp },
        base: { id: quem.base_id, nome: dados.bases.find((b) => b.id === quem.base_id)!.nome },
        regional: { id: r.regional, nome: dados.regionais.find((x) => x.id === r.regional)!.nome },
        tabela: { id: tabela.id, nome: tabela.nome, vigente_de: tabela.vigente_de, vigente_ate: tabela.vigente_ate },
        categoria: { id: r.categoria, nome: dados.categorias.find((c) => c.id === r.categoria)!.nome },
        cliente: { nome: cliente.cliente_nome, celular: cliente.cliente_celular, email: null },
        veiculo: { placa: null, ...veiculo },
        resultado: r,
      },
    }));
    if (vendeu || sorteio() < 0.6) {
      certo(await banco.from("proposta_visitas").insert({ cotacao_id: cotacao, primeira_em: chegou, ultima_em: chegou }));
    }
    if (!vendeu) continue;
    const plano = r.planos[r.planos.length - 1 - (sorteio() < 0.4 ? r.planos.length - 1 : 0)];
    certo(await banco.from("negociacoes").update({
      etapa: "venda", etapa_desde: desde, venda_cotacao_id: cotacao, venda_plano_id: plano.plano,
      venda_mensalidade_centavos: plano.mensalidade_final_centavos, venda_adesao_centavos: plano.adesao_final_centavos,
    }).eq("id", id));
    vendas++;
  }
}
console.log(`${total} negociações de exemplo, com ${vendas} vendas.`);
