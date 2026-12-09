// SessionStart: coloca no contexto as issues e os PRs abertos do repo original,
// para o agente validar a lista enquanto trabalha (regra do CLAUDE.md).
import { execFileSync } from 'node:child_process'

const ORIGINAL = 'gow-garage/gow-garage-servicos'
// No Windows o gh às vezes não está no PATH da sessão logo depois de instalado
const CANDIDATOS = ['gh', 'C:/Program Files/GitHub CLI/gh.exe']

const gh = (args) => {
  for (const exe of CANDIDATOS) {
    try {
      return execFileSync(exe, args, { encoding: 'utf8', timeout: 15000, stdio: ['ignore', 'pipe', 'pipe'] }).trim()
    } catch { /* tenta o próximo */ }
  }
  return null
}

const issues = gh(['issue', 'list', '-R', ORIGINAL, '--state', 'open', '--limit', '50', '--json', 'number,title,assignees',
  '--jq', '.[] | "#\\(.number) \\(.title)" + (if (.assignees | length) > 0 then " (com @" + ([.assignees[].login] | join(", @")) + ")" else "" end)'])
const prs = gh(['pr', 'list', '-R', ORIGINAL, '--state', 'open', '--json', 'number,title,author',
  '--jq', '.[] | "PR #\\(.number) \\(.title) (@\\(.author.login))"'])

const texto = issues === null
  ? `[Issues] Não consegui listar as issues de ${ORIGINAL} (gh ausente ou sem login). ` +
    'Peça ao usuário para rodar `gh auth login` e consulte a lista antes de pegar um ticket.'
  : `[Issues abertas em ${ORIGINAL}]\n${issues || '(nenhuma)'}\n\n[PRs abertos]\n${prs || '(nenhum)'}\n\n` +
    'Regra do CLAUDE.md: valide esta lista enquanto trabalha (ticket certo, dependências, ninguém já com ele, ' +
    'PR aberto) e marque no GitHub a issue que entrar em progresso.'

console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: texto } }))
