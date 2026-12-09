// PreToolUse (Bash/PowerShell): antes de `git commit`, `git push` ou `gh pr create`,
// confere se o fork e a branch atual estão em dia com a main do repo original.
// Se não estiverem, bloqueia o comando e diz como sincronizar (regra do time: CLAUDE.md).
import { execFileSync } from 'node:child_process'

const ORIGINAL = 'gow-garage/gow-garage-servicos'
const GATILHO = /\bgit(\s+-C\s+\S+)?\s+(commit|push)\b|\bgh(\.exe)?["']?\s+pr\s+create\b/

const entrada = JSON.parse((await lerStdin()) || '{}')
const comando = entrada.tool_input?.command ?? ''
if (!GATILHO.test(comando)) process.exit(0)

const cwd = entrada.cwd || process.cwd()
const git = (...args) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const contem = (base, alvo) => {
  try { git('merge-base', '--is-ancestor', base, alvo); return true } catch { return false }
}

let remotos
try { remotos = git('remote', '-v') } catch { process.exit(0) } // fora de um repo git: não é com a gente
const lista = remotos.split('\n').map((l) => l.split(/\s+/)).filter(([nome, url]) => nome && url)
const ehOriginal = (url) => url.toLowerCase().replace(/\.git$/, '').endsWith(ORIGINAL)

const upstream = lista.find(([, url]) => ehOriginal(url))?.[0]
if (!upstream)
  responder('deny', `Nenhum remote aponta para o repo original (${ORIGINAL}). Rode: ` +
    `git remote add upstream https://github.com/${ORIGINAL}.git — e tente de novo.`)

try {
  git('fetch', '--quiet', upstream, 'main')
} catch {
  responder('ask', `Não consegui buscar ${upstream}/main (sem rede?), então não dá para garantir que o fork está ` +
    'sincronizado. Confirme se quer seguir mesmo assim.')
}

const problemas = []
const fork = lista.find(([nome, url]) => nome === 'origin' && !ehOriginal(url))
if (fork) {
  const repoFork = fork[1].replace(/^.*github\.com[:/]/, '').replace(/\.git$/, '')
  try { git('fetch', '--quiet', 'origin', 'main') } catch { /* sem a main do fork: segue com a checagem da branch */ }
  if (!contem(`${upstream}/main`, 'origin/main'))
    problemas.push(`a main do fork (${repoFork}) está atrás do original → ` +
      `gh repo sync ${repoFork} --source ${ORIGINAL} --branch main ` +
      '(se recusar por divergência, avise o usuário; nunca use --force sem ele pedir)')
}
if (!contem(`${upstream}/main`, 'HEAD'))
  problemas.push(`a branch atual não tem os commits novos de ${upstream}/main → git merge ${upstream}/main`)

if (problemas.length)
  responder('deny', 'Sync fork antes de commit/push/PR (regra do time, CLAUDE.md): ' +
    problemas.join('; ') + '. Depois rode o comando de novo.')

process.exit(0)

function responder(decisao, motivo) {
  console.log(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decisao, permissionDecisionReason: motivo },
  }))
  process.exit(0)
}

async function lerStdin() {
  let texto = ''
  for await (const parte of process.stdin) texto += parte
  return texto
}
