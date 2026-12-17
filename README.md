# Via: motor de cotações

Sistema de vendas para uma associação de proteção veicular. O vendedor cadastra o cliente
e o veículo, compara os planos com as tabelas de preço reais e manda a proposta pelo
WhatsApp. O cliente abre no celular, sem login, e a negociação segue no funil até a venda.

O cliente também pode cotar sozinho na página inicial. Ele deixa o contato, escolhe o veículo e vê
os preços. O contato cai na lista de um vendedor já no primeiro passo, mesmo que ele não termine.

O administrador acompanha as vendas em gráficos, com filtros, e vê quais negociações estão paradas.

A Via é uma marca fictícia, criada para este projeto.

**No ar:** https://via-cotacoes.vercel.app

![Planos e preços de um veículo](docs/manual/03-planos-e-precos.png)

- **Como usar:** manual de como cotar, em [PDF](docs/como-cotar.pdf) e [na página](docs/MANUAL.md)
- **O que foi decidido e o que ficou de fora:** [decisões](docs/DECISOES.md)
- **O pedido original:** [playbook](docs/teste/playbook.md) e [dados](docs/teste/dados.json)

## Como rodar

Precisa de [Node 22.18 ou mais novo](https://nodejs.org) e do
[Docker](https://www.docker.com/products/docker-desktop/) aberto.

```bash
npm install
npm run db:start         # sobe o Supabase local e cria as tabelas
npm run env:local        # preenche o .env.local com as chaves locais
npm run db:seed          # carrega planos, tabelas e veículos do dados.json
npm run usuarios:teste   # cria um administrador e um vendedor
npm run dev              # http://localhost:3000
```

Para ver a tela Vendas com movimento, `npm run vendas:exemplo` cria dois meses e meio de vendas inventadas.
Só funciona no banco local.

Os e-mails e as senhas dos dois usuários ficam no arquivo `.env.acessos`, que não vai para
o Git.

## Como testar

```bash
npm test                 # regras de cálculo e os 10 casos de conferência
npm run test:banco       # os mesmos casos pelo banco, e tentativas de burlar as permissões
npm run test:telas       # o caminho completo no navegador
npm run typecheck && npm run lint
```

`test:banco` e `test:telas` usam só o Supabase local e recusam outro endereço. Feche o servidor
da porta 3000 antes do `test:telas`: ele abre o próprio, com uma FIPE de mentira. No sistema,
**Configuração > Conferência** refaz os 10 casos com o que está no banco naquele momento.

## Como está organizado

| Pasta | O que tem |
|---|---|
| `src/motor` | as regras de cálculo, em funções puras, com valores em centavos inteiros |
| `src/servidor` | sessão, leitura do catálogo, FIPE, proposta pública e cotação pelo site. Nada daqui vai para o navegador |
| `src/app` | as telas e as ações de cada uma. A página do cliente fica em `src/app/cote` |
| `supabase/migrations` | tabelas, permissões e funções do banco |
| `testes` e `e2e` | testes de banco e de navegador |

Feito com Next.js, TypeScript, Tailwind e Supabase (Postgres e login). A página do cliente usa GSAP e
Lenis na animação.

Três escolhas sustentam o resto:

1. **O preço é sempre calculado no servidor.** A tela manda só escolhas: plano, adicionais,
   cupom e adesão combinada.
2. **Cotação gerada não muda.** Ela guarda uma cópia completa do resultado, e o banco recusa
   alteração até para a chave de serviço.
3. **A permissão mora no banco.** Cada tabela tem regras de acesso por linha. Chamar a API
   direto, sem passar pela tela, não abre nada.

## Como publicar

1. Crie um projeto no [Supabase](https://supabase.com), em São Paulo, e desligue o cadastro
   público em Authentication > Sign In / Providers.
2. Copie `.env.local.example` para `.env.producao` e preencha. Esse arquivo fica fora do Git.
3. Crie as tabelas e carregue os dados:

   ```bash
   npx supabase login
   npx supabase link --project-ref <código do projeto>
   npx supabase db push --remote --dry-run   # confira o nome do projeto antes
   npx supabase db push --remote
   node --env-file=.env.producao scripts/importar-catalogo.mts
   node --env-file=.env.producao scripts/usuarios-teste.mts
   ```

   Sem o `--remote`, o `db push` vai para o banco local. O último script grava os acessos em
   `.env.acessos`, por cima dos acessos locais: copie o arquivo antes se ainda precisar deles.

4. Crie o projeto na [Vercel](https://vercel.com), cadastre `SUPABASE_URL`,
   `SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY` no ambiente de produção e publique:

   ```bash
   npx vercel login
   npx vercel link
   npx vercel deploy --dry    # confira que nenhum .env aparece na lista
   npx vercel deploy --prod
   ```

   O `vercel link` escreve no `.env.local` e no `.gitignore`. Desfaça as duas mudanças.
