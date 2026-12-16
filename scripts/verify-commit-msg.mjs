/**
 * Padrão do título do PR.
 *
 * O merge aqui é SQUASH: o que vira commit na main é o TÍTULO DO PR, não as
 * mensagens soltas. Por isso a CI valida o título.
 *
 * Os três primeiros tipos são os nomes das labels de Issue. Não é commitlint de
 * propósito: duas dependências a acompanhar para o que é uma expressão regular.
 *
 *   node scripts/verify-commit-msg.mjs "melhoria(cotacao): filtro por fornecedor"
 *   MENSAGEM="..." node scripts/verify-commit-msg.mjs
 */
const TIPOS = ['correcao', 'melhoria', 'nova-funcao', 'docs', 'build', 'teste', 'revert']
const MAX = 100

const bruta = process.argv.slice(2).join(' ').trim() || (process.env.MENSAGEM ?? '').trim()

if (!bruta) {
  console.log('Uso: node scripts/verify-commit-msg.mjs "melhoria(escopo): descrição"')
  console.log('  ou: MENSAGEM="..." node scripts/verify-commit-msg.mjs')
  process.exit(1)
}

// só a primeira linha é o assunto; corpo é livre
const msg = bruta.split('\n')[0].trim()

// Acento não decide se a mensagem está no padrão: "correção" e "correcao" valem.
const semAcento = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '')

const problemas = []
const re = new RegExp(`^(${TIPOS.join('|')})(\\([a-z0-9 ,._+/-]+\\))?: .+`, 'i')

if (!re.test(semAcento(msg))) {
  problemas.push(
    `não segue "tipo(escopo): descrição". Tipos aceitos: ${TIPOS.join(', ')}.\n` +
      '     Os três primeiros são os mesmos nomes das labels de Issue, de propósito:\n' +
      '     a mensagem já diz em que categoria a mudança entra.',
  )
} else {
  const desc = msg.slice(msg.indexOf(':') + 1).trim()
  if (desc.length < 12) problemas.push(`descrição curta demais (${desc.length} caracteres): diga o que muda, não só onde`)
  if (/[.]$/.test(desc)) problemas.push('descrição termina em ponto final (assunto de commit não leva ponto)')
  if (/^[A-ZÀ-Ú]/.test(desc) && !/^[A-ZÀ-Ú]{2,}/.test(desc)) problemas.push('descrição começa com maiúscula (o padrão do projeto é minúscula)')
}

// o limite vale para o assunto: acima disso o GitHub corta na listagem, e
// mensagem cortada é mensagem que ninguém lê inteira
if (msg.length > MAX) problemas.push(`assunto com ${msg.length} caracteres (teto ${MAX}): o GitHub corta na listagem`)

if (problemas.length) {
  console.log(`\n✗ Mensagem fora do padrão:\n\n  "${msg}"\n`)
  for (const p of problemas) console.log(`   • ${p}`)
  console.log('\n  Exemplos:')
  console.log('    correcao(cotacao): total considera o desconto do fornecedor')
  console.log('    melhoria(acesso): login lembra a ultima empresa usada')
  console.log('    nova-funcao(fornecedores): importar tabela de preco em csv')
  process.exit(1)
}

console.log(`✅ Mensagem no padrão: "${msg}"`)
