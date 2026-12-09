// UserPromptSubmit e PostToolUse (Write/Edit): quando o pedido ou a mudança envolve outro
// grupo, lembra o agente de AVISAR o usuário e redigir a mensagem direcionada (modelo no CLAUDE.md).
const GRUPOS = [
  { nome: 'grupo 1 (Peças)', re: /\bpe[çc]as?\b|\bgrupo\s*1\b/i },
  { nome: 'grupo 3 (Orçamentos)', re: /\bor[çc]amentos?\b|ordens? de servi[çc]o|\bgrupo\s*3\b/i },
  { nome: 'grupo 4 (Financeiro)', re: /\bfinanceiro\b|\brecebimentos?\b|\bgrupo\s*4\b/i },
]
// Assuntos que sempre afetam quem consome Serviços (hoje: grupo 3)
const CONTRATO = /\bintegra[çc][ãa]o\b|\bcontrato\b|OutrosModulos|Servicos__|fora do ar|\breplicas?\b\s*:?\s*0\b|\bGG2-(05|14)\b/i

const entrada = JSON.parse((await lerStdin()) || '{}')
const evento = entrada.hook_event_name
const motivos = new Set()

if (evento === 'UserPromptSubmit') {
  const texto = entrada.prompt ?? ''
  for (const g of GRUPOS) if (g.re.test(texto)) motivos.add(`o pedido cita o ${g.nome}`)
  if (CONTRATO.test(texto)) motivos.add('o pedido fala de integração/contrato/disponibilidade de Serviços (grupo 3 consome)')
} else if (evento === 'PostToolUse') {
  const arquivo = (entrada.tool_input?.file_path ?? '').replaceAll('\\', '/')
  const conteudo = entrada.tool_input?.content ?? entrada.tool_input?.new_string ?? ''
  if (/\/CONTRATO-[^/]*\.md$/i.test(arquivo))
    motivos.add('mudou um contrato com outro grupo')
  if (/\/k8s\/deployment\.ya?ml$/.test(arquivo) && /replicas/.test(conteudo))
    motivos.add('mudou as réplicas: afeta quem chama Serviços (grupo 3)')
  if (/\/src\/Api\/Servicos\//.test(arquivo) &&
      /record\s+(Servico|Pagina)\b|JsonPropertyName|MapGet\(\s*"\/?"/.test(conteudo))
    motivos.add('mexeu no formato do JSON ou na rota de lista que o grupo 3 consome (CONTRATO-ORCAMENTOS.md)')
  if (/\.cs$/.test(arquivo) && /OutrosModulos|Servicos:(Pecas|Orcamentos|Financeiro)/i.test(conteudo))
    motivos.add('o código passou a chamar outro módulo')
}

if (motivos.size === 0) process.exit(0)

console.log(JSON.stringify({
  hookSpecificOutput: {
    hookEventName: evento,
    additionalContext:
      `[Outros grupos] Isto pode envolver outro grupo: ${[...motivos].join('; ')}. ` +
      'Regra do CLAUDE.md: avise o usuário com clareza que precisa alinhar com o grupo e entregue ' +
      'a mensagem pronta, direcionada a ele (modelo "Mensagem para outro grupo"). Não mude o que o ' +
      'outro grupo consome sem esse alinhamento. Se não envolver ninguém, ignore este aviso.',
  },
}))

async function lerStdin() {
  let texto = ''
  for await (const parte of process.stdin) texto += parte
  return texto
}
