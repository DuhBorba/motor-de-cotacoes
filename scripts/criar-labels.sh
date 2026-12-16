#!/usr/bin/env bash
#
# Cria as três labels de categoria de Issue (ver AGENTS.md, "Fluxo de trabalho").
#
# Pré-requisito: gh autenticado (`gh auth login`).
# Uso:           bash scripts/criar-labels.sh
#
# Pode rodar de novo: label existente é atualizada, não duplicada.

set -euo pipefail

if ! command -v gh >/dev/null 2>&1; then
  echo "gh (GitHub CLI) não encontrado. Instale e rode 'gh auth login'." >&2
  exit 1
fi
if ! gh auth status >/dev/null 2>&1; then
  echo "gh não autenticado. Rode 'gh auth login' e tente de novo." >&2
  exit 1
fi

label() { # nome, cor, descrição
  gh label create "$1" --color "$2" --description "$3" --force >/dev/null
  echo "label: $1"
}

label "Correção"    "d73a4a" "Conserta comportamento quebrado (bug, regressão, defeito)"
label "Melhoria"    "1d76db" "Aprimora o que já existe (UX, desempenho, config, doc)"
label "Nova função" "0e8a16" "Recurso que não existia"
