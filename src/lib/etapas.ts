import type { Etapa } from "./formatos";

/** O que a negociação já tem. `validade` é a da proposta com plano que vence por último. */
export type Andamento = {
  temVeiculo: boolean; temCotacao: boolean; validade: string | null;
  /** O cliente já abriu a proposta que vale. */
  abriu?: boolean;
};

/**
 * Por que a negociação ainda não pode ir para a etapa, ou null se pode. Serve para a tela avisar
 * antes do clique: quem barra de verdade é `mover_negociacao`, com a mesma regra.
 */
export function travaDaEtapa(para: Etapa, atual: Etapa, a: Andamento, hoje: string): string | null {
  if (para === atual || para === "perdida") return null;
  if (para === "novo_lead") return a.temCotacao ? "já tem cotação" : null;
  if (!a.temCotacao) return "falta gerar a cotação";
  if (para === "cotacao") return null;
  if (a.validade === null) return "o veículo está fora da tabela";
  return para === "venda" && a.validade < hoje ? "a proposta venceu" : null;
}

/** O que fazer agora, em uma frase. Venda fechada não tem próximo passo. */
export function proximoPasso(atual: Etapa, a: Andamento, hoje: string): string | null {
  if (atual === "venda") return null;
  if (atual === "perdida") return "Se o cliente voltar, clique na etapa em que a conversa está.";
  if (!a.temCotacao) {
    return `${a.temVeiculo ? "Gere" : "Complete o veículo e gere"} a cotação. Ela libera as outras etapas.`;
  }
  if (a.validade === null) {
    return "O veículo ficou fora da tabela. Corrija os dados e cote de novo, ou marque como perdida.";
  }
  if (a.validade < hoje) return "A proposta venceu. Gere uma nova cotação para poder fechar a venda.";
  if (atual === "em_negociacao") return "Se o cliente aceitou, clique em Venda. Se desistiu, clique em Perdida.";
  return a.abriu
    ? "O cliente já abriu a proposta: chame agora. Quando ele responder, clique em Em negociação."
    : "Envie a proposta. Quando o cliente responder, clique em Em negociação.";
}
