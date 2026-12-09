// =============================================================================
// Camada de dados das telas: chamadas reais à API do módulo (GG2-06 a GG2-10).
// As telas só usam estas funções. Com "npm run dev:mock" (GG2-11/12) elas são
// trocadas por servicos-mock.js, com a MESMA assinatura e os mesmos erros.
//
// Corpo do POST/PUT combinado com o GG2-09: { nome, descricao, categoria, tempoEstimadoMin, valor }
// =============================================================================
import { api } from 'gow-garage-ui'

/** GET /api/servicos -> { itens, pagina, tamanho, total } (GG2-06) */
export function listar({ busca, categoria, todos = false, pagina = 1, tamanho = 100 } = {}) {
  const q = new URLSearchParams({ pagina, tamanho })
  if (busca) q.set('busca', busca)
  if (categoria) q.set('categoria', categoria)
  if (todos) q.set('todos', 'true')
  return api(`api/servicos?${q}`)
}

/** GET /api/servicos/categorias -> string[] (GG2-08) */
export const categorias = () => api('api/servicos/categorias')

/** GET /api/servicos/{id} (GG2-07) */
export const obter = (id) => api(`api/servicos/${id}`)

/** POST /api/servicos -> 201 com o serviço criado (GG2-09) */
export const criar = (dados) => api('api/servicos', { method: 'POST', body: dados })

/** PUT /api/servicos/{id} (GG2-09) */
export const editar = (id, dados) => api(`api/servicos/${id}`, { method: 'PUT', body: dados })

/** POST /api/servicos/{id}/desativar (GG2-10) */
export const desativar = (id) => api(`api/servicos/${id}/desativar`, { method: 'POST' })
