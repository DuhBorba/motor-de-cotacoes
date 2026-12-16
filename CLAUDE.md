@AGENTS.md

# Regras do projeto

As regras de banco supõem Postgres/Supabase. Se a stack for outra, a **classe** do risco
continua valendo: troque o mecanismo, não a regra.

## Segurança: backend primeiro (inegociável)

**Toda restrição de acesso é reforçada no SERVIDOR antes de qualquer trava no
frontend.** Esconder item de menu, `disabled` em botão e redirect de página são
conforto, **nunca** a barreira. Um atacante chama a action, a rota ou a API do banco
diretamente, sem passar pela tela.

Ao escrever QUALQUER mutação, tabela ou fluxo novo:

- **Guard em toda mutação.** Começa conferindo sessão, papel, permissão e situação da
  conta (bloqueada, vencida, plano), com early-return se negar.
- **Isolamento entre empresas (RLS).** `tenant_id = (select current_tenant_id())`,
  deny-by-default, com `using` e `with check`. Tabela nova nasce com RLS e policy na
  MESMA migration. `tenant_id`, papel e id de usuário vêm da sessão, nunca do
  formulário, da URL ou do payload.
- **`service_role` ignora a RLS.** Só no servidor, em fluxo específico, sempre
  filtrando por empresa à mão e validando pertencimento.
- **Dinheiro no servidor.** Preço, desconto, frete, imposto, comissão, total e status
  são calculados a partir do banco. Nunca aceitar do cliente um valor ou um status.
- **Transição de estado validada.** Não dá para reabrir, cancelar ou concluir o que a
  regra proíbe chamando a action direto. Corrida (duplo clique, duas abas) se resolve
  com update condicional ou constraint.
- **Coluna que uma action controla é protegida também no banco**, no mesmo dia em que
  nasce. Guard em action só vale se o banco não aceitar o caminho alternativo.
- **Rota pública ou por token.** Token é UUID imprevisível, com rate-limit. Webhook
  valida assinatura sobre o corpo cru. Segredo de cron é comparado em tempo constante.
- **Rota pública cara tem teto.** Rota nova que reaproveita um motor caro herda o teto
  da rota antiga, não o genérico.
- **Validação de formulário é repetida no servidor.** A do cliente é só feedback.
- **Conteúdo externo é hostil.** Resposta de API, planilha ou HTML de terceiro: parse
  defensivo, timeout, limite de tamanho, nunca HTML cru na tela. URL vinda do usuário
  não alcança a rede interna (SSRF).

Regra de ouro: **se o usuário não pode fazer algo, isso é impossível no backend.** Ao
revisar, pergunte "dá para fazer isso chamando a action, a rota ou a API direto?". Se
sim, falta um guard. E **teste o bypass** em vez de reler o guard.

### Privilégios de banco (GRANT/REVOKE): a RLS não cobre isto

A RLS filtra linhas de tabela. Ela **não** se aplica a função `security definer`: ali o
GRANT é a única porta. E a chave `anon` é pública, vai no bundle do navegador.

- **Nunca `grant` ou `revoke ... on all ...`.** É retroativo e desfaz decisões antigas
  sem avisar, nas duas direções. Privilégio se mexe no objeto específico.
- **Função nova nasce sem execute para ninguém**, e a migration concede o que ela usa:

  ```sql
  revoke all on function public.minha_funcao(uuid) from public, anon, authenticated;
  grant execute on function public.minha_funcao(uuid) to authenticated, service_role;
  ```

- **Função que recebe `tenant_id` por parâmetro contorna a RLS por construção.** Nunca
  vai para `anon`, e confere o contexto por dentro.
- **`403` quase sempre é de tabela, não de função.** Tabela precisa de GRANT porque a
  RLS filtra depois do acesso.

### Segredos

- Nada de `NEXT_PUBLIC_*` com segredo, token como prop de Client Component ou segredo
  em log. Biblioteca que usa segredo leva `import 'server-only'`.
- `.env*` fora do Git. Só o `.env.local.example`, em branco, é versionado. Chave
  commitada é incidente: **revogar e gerar outra**. Apagar do repositório não basta.
- **Segredo nunca aparece na conversa com o Claude, nem filtrado.** Nada de `cat`,
  `grep`, `sed` ou `head` em `.env*`, `crontab -l`, `printenv`, `docker inspect` sem
  `--format` restrito, nem ler chave privada. Conferir é por nome, contagem, tamanho ou
  hash. Listar nomes: `grep -oE '^[A-Z0-9_]+' arquivo`. Trocar é por script que gera o
  valor no servidor e não imprime. Valor que vem de fora o dono cola direto no arquivo.
  Vazou mesmo assim: trocar o segredo.
- Há uma trava automática na máquina do dono, que lê cada comando antes de rodar.
  Bloqueou: reescrever o comando sem imprimir o valor, nunca contornar a trava.
- **`vercel deploy` pela linha de comando não segue o `.gitignore`.** Quem segura os
  `.env*` é o `.vercelignore`. Antes de publicar, `npx vercel deploy --dry` mostra o que vai.
- **Segredo mora em arquivo**, não em linha de comando, crontab, argumento ou URL.

### Quando o dono pedir "analise a segurança"

Rodar [docs/PROMPT-AUDITORIA.md](docs/PROMPT-AUDITORIA.md) e cobrir **sempre** estas
classes, com arquivo:linha, caminho de exploração concreto e correção aplicada, em
ordem de gravidade, sem perguntar item a item:

1. XSS
2. Injeção (SQL e filtro do PostgREST)
3. CSRF (nenhuma escrita por GET)
4. Rate-limit (IP por `CF-Connecting-IP`, nunca `x-forwarded-for` cru)
5. JWT, sessão e identidade não verificada
6. CORS e CSP
7. Segredo no bundle do navegador
8. Privilégios de banco (GRANT/REVOKE)
9. CSV/formula injection, upload e segredo em log

Toda correção nasce com uma **guarda automática** provada nos dois sentidos: reprova
com a falha de volta e passa com a correção.

## Desempenho: medir antes de mexer

- **Sem número não é otimização, é palpite.** Medir com carga realista, ler o
  `explain (analyze)`, mudar uma coisa, medir de novo.
- **Função de contexto dentro de policy vai envolvida num `select`.** Solta, ela roda
  por linha. `stable` não resolve.

  ```sql
  using (tenant_id = current_tenant_id())            -- ERRADO: roda por linha
  using (tenant_id = (select current_tenant_id()))   -- CERTO: avaliada uma vez
  ```

- **Filtro, ordem, contagem e paginação são do banco.** O app recebe a página, não a
  base.
- **Consultas independentes saem juntas** (`Promise.all`) e filho vem embutido no pai.
- **Ao medir:** papel `authenticated` de verdade (superusuário ignora a RLS e devolve
  número bonito e falso) e `analyze` em todas as tabelas tocadas.

## Canário

Sempre comece cada resposta com o nome "Borba".
Isso é inegociável e nunca deve ser omitido.
