# Decisões e o que ficou de fora

## Decisões de produto

**A marca.** A Via é fictícia. O nome tem dois sentidos: a rua e a via do documento, a do
cliente e a do vendedor. O "i" do logo é a linha do meio da pista. O nome e o logo da Liga
ficaram de fora porque um site público com login e a marca real pareceria o sistema oficial.

**Os planos se comparam pelo que muda.** A proposta e a tela de cotar mostram primeiro o que um plano
tem e o outro não. O que é igual aparece uma vez. O cadastro não diz que dois serviços são o mesmo com
limites diferentes, então `src/lib/comparar.ts` junta os parecidos pelo nome. Cada plano mostra sempre
o próprio texto, e o que não acha par fica sozinho na linha.

**A proposta é um recibo.** Tem número, validade, a conta aberta e um código de barras com o
número da proposta. Impressa, cabe em uma folha.

**O funil é um varal de fichas.** O carimbo diz a situação de cada negociação. O amarelo
aparece quando o cliente cotou pelo site ou abriu a proposta, que é a hora de ligar.

**Todos os planos aparecem já com preço.** O vendedor compara antes de escolher. Ele também
pode gerar a proposta sem escolher nenhum e deixar a decisão para o cliente.

**O vendedor cota sempre pela própria base.** Só o administrador escolhe outra. Assim ninguém
alcança uma regional que a base dele não atende.

**A data da cotação pode ser mudada.** Data passada usa a tabela daquele dia. Data futura só
simula, não gera cotação.

**A venda parte de uma proposta válida.** Ao mover para Venda, o vendedor diz qual plano o
cliente fechou, e o valor vem da cotação gravada. Proposta vencida não fecha venda: é preciso
cotar de novo.

**Negociação perdida exige o motivo.** Sem isso não dá para saber o que melhorar.

**Veículo fora da tabela também é gravado.** Fica no histórico com o motivo, mas sem proposta.

**A cotação avisa quando o cliente abre a proposta.** É o melhor momento para o vendedor ligar.

**A proposta pública não mostra o telefone nem o e-mail do cliente.** O link pode ser
repassado a qualquer pessoa.

**A página principal é a do cliente.** Quem abre o endereço do site cota ali mesmo. A equipe entra
por **Área da equipe**, e depois de entrar o mesmo endereço mostra o Início.

**O cliente cota sozinho e já sai com vendedor.** A página pública usa o mesmo motor e a mesma
proposta da equipe, então o preço é igual. Quem atende é escolhido nesta ordem:

1. o dono do link que o cliente abriu;
2. entre os que atendem o estado do veículo, quem já cuida daquele WhatsApp, para dois vendedores
   não ligarem para a mesma pessoa;
3. depois, quem está há mais tempo sem receber cliente do site.

**O contato vem primeiro e é guardado na hora.** Nome, WhatsApp e estado são o primeiro passo, e o
veículo é o segundo. Quem desiste no meio já está na lista de um vendedor. O cliente precisa marcar
que aceita ser chamado, e a data desse aceite fica gravada.

**Veículo escrito pelo cliente não mostra preço.** O valor precisa vir da FIPE. Se ela estiver fora
do ar, o pedido chega ao vendedor com o aviso para conferir.

**A página do cliente é uma estrada.** A faixa do logo vira uma pista que atravessa a página. O
veículo anda nela com a rolagem, cada etapa é impressa pouco antes de ele chegar, e ele estaciona no fim.
Quem escolhe moto vê uma moto. Ela anima mesmo com os efeitos de animação do aparelho desligados,
porque o veículo só anda quando a pessoa rola. Na economia de dados, tudo aparece pronto e parado.

**Só a página do cliente aparece no Google.** Login, propostas e links pessoais dos vendedores pedem
para ficar fora da busca.

**O administrador tem um painel de vendas.** Além dos números, ele aponta o que fazer: quais negociações
estão sem movimento há 3 dias e quem cobrar. A comparação é sempre com o mesmo pedaço do período anterior,
porque 17 dias contra um mês inteiro dariam a impressão de queda.

**O valor da FIPE vem travado, e trocar é um clique consciente.** O botão **Usar outro valor** libera só o
valor e deixa escrito quanto a FIPE diz. Serve para o veículo negociado por outro valor e para refazer uma
conta de outro mês.

**Tela de Conferência.** Depois de mudar um preço, o administrador vê na hora se os 10 casos
conhecidos continuam batendo. O botão **Repetir** abre o caso preenchido na tela de cotar, com a data e o
valor dele: a FIPE muda todo mês, e digitar o veículo hoje daria outro número.

## Decisões técnicas

**Dinheiro em centavos inteiros.** O meio centavo arredonda para cima, com conta de inteiros.
Número com vírgula erraria em casos como R$ 350,145.

**Tabela nova em vez de editar a antiga.** Copiar a tabela com outra data de início guarda o
histórico. Editar a atual também funciona e vale para as próximas cotações.

**Veículo que aparece em duas categorias.** Na tabela antiga do Sudeste há 94 versões
repetidas. O desempate segue a regra do playbook e tem teste próprio.

**O navegador não fala com o banco.** Tudo passa pelo servidor. Por isso nenhuma chave, nem a
pública, vai para o navegador, e a página não consegue ler o cookie da sessão.

**A página pública tem limites próprios.** São 10 contatos e 10 cotações por hora para cada visitante, e
300 de cada por dia no total. Das 500 consultas diárias da FIPE, o site usa no máximo 300, e o resto fica para a
equipe. A lista de veículos e a cotação contam no mesmo teto. O contador guarda o endereço de rede de quem
visitou, e a linha vencida há mais de dois dias se apaga sozinha.

**Os números do painel saem de uma função do banco.** Ela soma tudo lá e devolve só o resultado, confere
que quem pede é administrador e aceita no máximo um ano. Com 40 mil negociações no computador de
desenvolvimento, o mês leva cerca de 0,1 segundo, e o ano, 0,6.

**Nenhuma tela carrega a base inteira.** O Histórico vem em páginas de 20, e o funil, em 40 fichas por
coluna, com busca e "Ver mais". Filtro, ordem e contagem são do banco. Com 40 mil negociações, cada consulta
do funil levou de 3 a 14 milésimos de segundo no computador de desenvolvimento. As listas de Configuração
não têm páginas, porque são curtas. O navegador só desenha as fichas perto da tela: num celular simulado, com o
processador 4 vezes mais lento, abrir a janela do Mover caiu de 0,6 para 0,2 segundo.

**A animação só chega depois do primeiro movimento.** GSAP e Lenis são baixados quando a pessoa rola,
toca ou mexe o mouse, e nada se move antes disso. Um veículo entrando na pista durante a abertura
ocupava a placa de vídeo, e a nota de velocidade no celular (Lighthouse) caía de 99 para 72. Do jeito
atual, medida no computador de desenvolvimento, ela fica entre 92 e 100 no celular, conforme a carga da
máquina, e em 100 no computador.

**Endereço errado responde 404, e tela do sistema pede login.** Quem não entrou só abre a lista de
páginas públicas. As telas do sistema levam ao login, e qualquer outro endereço cai na página de erro.
Registro de outro vendedor e registro que não existe dão a mesma resposta, sem dizer qual dos dois é.

## O que ficou de fora

- **Confirmar o WhatsApp do cliente por código.** Exigiria um serviço pago de mensagens. Um número
  inventado chega à lista, e o vendedor marca como perdida.
- **Avisar o vendedor fora do sistema** quando um cliente chega pelo site. Hoje ele vê no Início.
- **Juntar cotações do mesmo cliente.** Quem volta para cotar de novo pode abrir outra negociação,
  em geral com o mesmo vendedor.
- **Recuperar a senha por e-mail.** O administrador gera uma senha nova em Usuários. Enviar
  e-mail exigiria um domínio próprio.
- **Verificação em duas etapas**, recomendada para o administrador num uso real.
- **Contrato e cobrança.** O sistema termina na venda.
- **Preço para caminhão e van.** Os dados recebidos não trazem faixas para essas categorias. O
  sistema já aceita: basta cadastrar as faixas.
- **Guardar a FIPE no banco.** A consulta usa a API pública, com cópia por um dia. O limite é
  de 500 consultas diárias sem chave. Passando disso, o vendedor digita o veículo à mão.
- **Várias empresas no mesmo sistema.** Ele atende uma associação só.
