# Motor de Cotações

Guia do projeto para qualquer pessoa ou agente. As regras de segurança e desempenho
estão em [CLAUDE.md](CLAUDE.md).

## O que é

A Via, uma associação fictícia de proteção veicular, vende planos mensais. O vendedor
cadastra cliente e veículo, o motor calcula a mensalidade de cada plano e o cliente recebe
uma proposta por link. As regras de cálculo (R1 a R26) estão no
[playbook](docs/teste/playbook.md) e mandam sobre qualquer outra interpretação.

| Pergunta | Resposta |
|---|---|
| O que o motor cota, e a partir de quais fontes? | mensalidade, adesão e participação, pelas tabelas de preço do banco. O valor do veículo vem da FIPE |
| Quem usa, e quais papéis existem? | `admin` (tudo, inclusive Configuração) e `vendedor` (só as próprias negociações) |
| Várias empresas no mesmo sistema (multi-tenant)? | não. Uma associação, com várias bases de venda |
| Existe rota pública, sem login? | a raiz (para quem não entrou), `/cote` e `/cote/<código do vendedor>`, onde o cliente cota sozinho; `/p/<token>`, a proposta; e `/entrar` |
| Stack | Next.js, TypeScript, Tailwind e Supabase (ver "Stack") |
| Onde vai rodar | Vercel e Supabase, os dois em São Paulo |

## Documentos

| Arquivo | Quando ler |
|---|---|
| [CLAUDE.md](CLAUDE.md) | sempre: segurança, segredos, desempenho |
| [docs/DECISOES.md](docs/DECISOES.md) | antes de mudar uma escolha do projeto |
| [docs/PROMPT-AUDITORIA.md](docs/PROMPT-AUDITORIA.md) | quando o dono pedir auditoria |

## Fluxo de trabalho: Issues e Pull Requests

Vale para toda mudança que não seja trivial. Correção de digitação em doc não precisa.
Código, migration, config e texto de interface precisam.

1. **Toda tarefa nasce como Issue**, com **exatamente uma** categoria:
   - **`Correção`**: conserta comportamento quebrado.
   - **`Melhoria`**: aprimora o que já existe.
   - **`Nova função`**: recurso que não existia.

   A Issue descreve o problema e o critério de pronto, não a solução.

2. **Toda entrega vai por Pull Request.** Nunca commit direto em `main`. Uma branch por
   Issue: `correcao/<slug>`, `melhoria/<slug>`, `nova-funcao/<slug>`. A única exceção é
   o primeiro commit, porque a `main` ainda não existe.

3. **Todo PR traz quatro coisas:** Issue relacionada, o que mudou, como foi validado e
   riscos, limitações e próximos passos. O modelo está em
   [.github/pull_request_template.md](.github/pull_request_template.md).

4. **O título do PR segue `tipo(escopo): descrição`**, em minúscula e sem ponto final.
   Tipos: `correcao`, `melhoria`, `nova-funcao`, `docs`, `build`, `teste`, `revert`. O
   merge é squash, então é o título que fica no histórico. Conferir antes:

   ```bash
   node scripts/verify-commit-msg.mjs "melhoria(cotacao): filtro por fornecedor"
   ```

5. **Não se faz merge com a CI vermelha.**

As três labels se criam uma vez com `bash scripts/criar-labels.sh` (exige `gh`
autenticado).

## Esteira

[.github/workflows/ci.yml](.github/workflows/ci.yml) roda o **gitleaks**, o **título do PR**,
a **qualidade** (tipos, lint, testes de regra, build e segredo no navegador) e o **sistema**:
um Supabase criado do zero, os testes de permissão e as telas no navegador.

A branch protection, que barra de verdade push direto e merge vermelho, exige GitHub Pro
em repositório privado. Até lá a esteira é sinal, não trava física.

**Ferramenta entra quando reduz um risco real, não por checklist**, e só vira bloqueante
depois de verde. Ligar sujo trava todo o trabalho. Vermelho que não significa defeito
ensina a ignorar o vermelho. Teste instável sai do caminho que bloqueia e vira Issue.

Cada guarda entra **no mesmo PR** da primeira coisa que ela vigia. Privilégio de banco se
concede tabela a tabela, na migration que cria cada uma.

## Stack

Next.js 16 (App Router), TypeScript, Tailwind 4 e Supabase. Como rodar e testar está no
[README](README.md). O que surpreende quem chega:

- **O navegador não fala com o Supabase.** As variáveis não têm `NEXT_PUBLIC_` de propósito.
- **`bancoDaSessao()` é o caminho normal**, com a RLS valendo. `bancoDoServico()` ignora a
  RLS e só aparece em gravar cotação, proposta pública, cotação pelo site, usuários e limites
  de uso.
- **A página pública não aceita valor do cliente.** Ela manda os códigos da FIPE, e o servidor
  busca o preço e calcula. Veículo digitado nunca gera preço. Busca na FIPE que nasce no site passa por
  `buscaDoSite()`, que tem o teto do dia.
- **Negociação do site pode estar sem veículo**, porque o contato é guardado antes. Quem precisa
  do veículo passa por `comVeiculo()`, e a tela escreve `nomeDoVeiculo()`.
- **Só `gravar_cotacao` escreve em `cotacoes`**, e só `mover_negociacao` muda a etapa.
- **Depois de mexer em migration**, rode `npm run db:reset`, `npm run db:seed` e
  `npm run usuarios:teste`, e gere de novo o `src/servidor/banco.types.ts` com
  `npx supabase gen types typescript --local`.
- **O visual é de papel impresso.** Recibo, conta com pontinhos, dinheiro e código de barras
  estão em `src/componentes/papel.tsx`; cores e carimbos, em `src/app/globals.css`. Número sai
  sempre com a letra de impressora, e o amarelo só marca o que foi escolhido ou pede ação.
- **Na página do cliente nada se move na abertura.** GSAP, Lenis e `will-change` entram só com
  `data-viva`, depois do primeiro movimento da pessoa. A pista passa pelas marcas `data-ponto`, que
  o CSS posiciona. Mexeu ali, meça a velocidade de novo. O `e2e/pista.spec.ts` vigia.
- **Todo botão que espera o servidor mostra a faixa correndo.** Envio usa `BotaoEnviar`, link com cara
  de botão usa `LinkBotao`, e o resto leva `<Correndo ativa />` (`interativos.tsx`). Tela nova em
  `app/(app)` entra em `src/lib/enderecos.ts`, senão o visitante vê 404 em vez do login.
- **A tela mostra a trava antes do clique.** O que não dá para fazer nasce apagado, com cadeado e o
  motivo. As etapas usam `travaDaEtapa()` e `proximoPasso()` (`src/lib/etapas.ts`), a mesma regra de
  `mover_negociacao`, que é quem barra. Mudou uma, mude a outra. `Apagar` recebe `emUso`.
- **Um botão cheio por vez, e é o do próximo passo.** A frase que manda fazer algo fica ao lado do botão
  que faz. O cadastro diz o que falta preencher. O `e2e/clareza.spec.ts` vigia.
- **Os números de Vendas saem de `painel_de_vendas`**, que soma no banco e confere o administrador. "Parada"
  é a negociação aberta sem movimento há 3 dias. Função usada no servidor e no navegador mora em
  `src/lib`: a que sai de um arquivo `"use client"` quebra a tela no servidor.
- **Texto que alguém digitou leva a classe `digitado`**, senão um nome sem espaço empurra a tela para o lado.
  Parâmetro do endereço é conferido antes de ir ao banco. O `e2e/celular.spec.ts` e o `e2e/enderecos.spec.ts`
  vigiam.
- **As imagens do manual** saem de `MANUAL=1 npx playwright test e2e/manual.spec.ts`, num
  banco recém-criado. Elas usam a FIPE de verdade, e os outros testes de tela, a de mentira.

## Convenções

- **Datas em UTC** no banco (`timestamptz`). O fuso entra só na exibição.
- **Motor puro + serviço.** A regra de cálculo fica em função pura e testável, sem
  acesso a banco ou rede. Um serviço carrega os dados e chama o motor.
- **Valor usado numa decisão é gravado no momento dela.** Tarifa e preço mudam, e
  reconstruir o histórico depois dá número errado.
- **Serviço externo é plugável.** Sem a chave, o app simula ou degrada, não quebra.
- **Migrations** em SQL puro, numeradas e idempotentes quando possível. O que não está
  em migration não existe.
- **Desenvolvimento e teste nunca usam o banco de produção.**
- **Código, UI e documentação em pt-BR.** Texto que o usuário lê não leva travessão.
- **Lição nova entra com a guarda junto.** Documentação avisa quem lê, teste avisa quem
  esquece.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
