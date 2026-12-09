// =============================================================================
// MOCK da API de serviços — só no "npm run dev:mock", para desenhar as telas antes
// dos endpoints existirem. Mesma assinatura de servicos-api.js e as mesmas regras dos
// tickets (GG2-06 a GG2-10), inclusive os erros (ErroApi com status e ProblemDetails).
// Os dados são um recorte do dados/dump.sql. Nada daqui vai para o build de produção.
// =============================================================================
import { ErroApi } from 'gow-garage-ui'

const servicos = [
  [1, 'Troca de óleo e filtro de óleo', 'Drenagem do óleo, troca do filtro e abastecimento conforme especificação do fabricante.', 'Revisão', 30, 60],
  [2, 'Revisão básica (10 mil km)', 'Troca de óleo e filtros, checagem de fluidos, freios, suspensão, pneus e iluminação.', 'Revisão', 90, 180],
  [4, 'Troca de filtro de ar do motor', 'Substituição do elemento filtrante de ar do motor.', 'Revisão', 15, 30],
  [11, 'Troca de correia dentada', 'Substituição da correia dentada, tensor e polia.', 'Motor', 180, 350],
  [12, 'Limpeza de bicos injetores', 'Limpeza por ultrassom e teste de vazão.', 'Injeção eletrônica', 90, 160],
  [20, 'Regulagem de carburador', 'Regulagem de marcha lenta e mistura em motores carburados.', 'Motor', 60, 120, false],
  [33, 'Troca de pastilhas de freio dianteiras', 'Substituição das pastilhas e verificação dos discos.', 'Freios', 60, 100],
  [34, 'Troca de discos de freio', 'Substituição dos discos dianteiros.', 'Freios', 90, 180],
  [40, 'Alinhamento e balanceamento', 'Alinhamento da direção e balanceamento das 4 rodas.', 'Pneus e rodas', 60, 120],
  [45, 'Troca de amortecedores dianteiros', 'Substituição do par de amortecedores e batentes.', 'Suspensão e direção', 120, 250],
  [50, 'Diagnóstico elétrico', 'Teste de bateria, alternador e motor de partida.', 'Elétrica', 45, 90],
  [55, 'Higienização do ar-condicionado', 'Limpeza do evaporador e troca do filtro de cabine.', 'Ar-condicionado', 60, 150],
].map(([id, nome, descricao, categoria, tempoEstimadoMin, valor, ativo = true]) =>
  ({ id, nome, descricao, categoria, tempoEstimadoMin, valor, ativo }))

let proximoId = 61
const espera = () => new Promise((r) => setTimeout(r, 250)) // parece rede
// Igual à busca da API (#31): ignora maiúscula e acento ("eletrico" acha "elétrico")
const minusculo = (s) => (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const copia = (s) => ({ ...s })

const naoEncontrado = (id) =>
  new ErroApi(404, 'Not Found', { title: 'Not Found', status: 404, detail: `Serviço ${id} não existe.` })

function validar(d) {
  const erros = {}
  if (!d.nome?.trim()) erros.nome = ['obrigatório']
  if (!d.categoria?.trim()) erros.categoria = ['obrigatório']
  if (!(Number(d.valor) >= 0) || d.valor === '' || d.valor == null) erros.valor = ['deve ser 0 ou maior']
  if (!(Number.isInteger(Number(d.tempoEstimadoMin)) && Number(d.tempoEstimadoMin) > 0))
    erros.tempoEstimadoMin = ['deve ser maior que 0']
  if (Object.keys(erros).length)
    throw new ErroApi(400, 'One or more validation errors occurred.', { status: 400, errors: erros })
}

const normalizar = (d) => ({
  nome: d.nome.trim(),
  descricao: d.descricao?.trim() || null,
  categoria: d.categoria.trim(),
  tempoEstimadoMin: Number(d.tempoEstimadoMin),
  valor: Number(d.valor),
})

export async function listar({ busca, categoria, todos = false, pagina = 1, tamanho = 100 } = {}) {
  await espera()
  if (pagina < 1 || tamanho < 1 || tamanho > 100)
    throw new ErroApi(400, 'One or more validation errors occurred.', { status: 400, errors: { tamanho: ['deve estar entre 1 e 100'] } })
  const b = minusculo(busca?.trim())
  const filtrados = servicos
    .filter((s) => todos || s.ativo)
    .filter((s) => !categoria || s.categoria === categoria)
    .filter((s) => !b || [s.nome, s.descricao, s.categoria].some((c) => minusculo(c).includes(b)))
    .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR') || x.id - y.id)
  const itens = filtrados.slice((pagina - 1) * tamanho, pagina * tamanho).map(copia)
  return { itens, pagina, tamanho, total: filtrados.length }
}

export async function categorias() {
  await espera()
  return [...new Set(servicos.map((s) => s.categoria))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

export async function obter(id) {
  await espera()
  const s = servicos.find((x) => x.id === Number(id))
  if (!s) throw naoEncontrado(id)
  return copia(s)
}

export async function criar(dados) {
  await espera()
  validar(dados)
  const novo = { id: proximoId++, ...normalizar(dados), ativo: true }
  servicos.push(novo)
  return copia(novo)
}

export async function editar(id, dados) {
  await espera()
  const s = servicos.find((x) => x.id === Number(id))
  if (!s) throw naoEncontrado(id)
  validar(dados)
  Object.assign(s, normalizar(dados))
  return copia(s)
}

export async function desativar(id) {
  await espera()
  const s = servicos.find((x) => x.id === Number(id))
  if (!s) throw naoEncontrado(id)
  s.ativo = false // repetir não é erro (GG2-10)
  return copia(s)
}
