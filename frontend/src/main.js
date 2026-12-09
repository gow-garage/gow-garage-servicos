import './token-dev.js'  // token de dev (só no npm run dev)
import './token-mock.js' // token falso (só no npm run dev:mock)
import { usuario } from 'gow-garage-ui'
import './estilo.css'

// Dados: API real; no "npm run dev:mock" o mesmo contrato, em memória.
// No build de produção VITE_MOCK não existe e o mock nem entra no pacote.
const dados = import.meta.env.VITE_MOCK === 'true'
  ? await import('./servicos-mock.js')
  : await import('./servicos-api.js')

const $ = (id) => document.getElementById(id)
const podeEditar = ['admin', 'grupo'].includes(usuario()?.role) // convidado só lê
const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/** Cria elemento com texto via textContent (nunca innerHTML com dado da API). */
function el(tag, props = {}, ...filhos) {
  const e = Object.assign(document.createElement(tag), props)
  e.append(...filhos.filter((f) => f != null && f !== false))
  return e
}

function duracao(min) {
  const h = Math.floor(min / 60), m = min % 60
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`
}

function avisar(texto, tipo = 'erro') {
  $('aviso').replaceChildren(texto ? el('div', { className: `gg-alerta gg-alerta-${tipo}`, textContent: texto }) : '')
}

const mensagem = (erro) => [erro.message, erro.dados?.detail].filter(Boolean).join(' — ')

// ---------------------------------------------------------------- catálogo (GG2-11)
let servicosNaTela = []

async function carregarCategorias() {
  const lista = await dados.categorias()
  const atual = $('filtro-categoria').value
  $('filtro-categoria').replaceChildren(
    el('option', { value: '', textContent: 'Todas as categorias' }),
    ...lista.map((c) => el('option', { value: c, textContent: c })))
  $('filtro-categoria').value = lista.includes(atual) ? atual : ''
  $('lista-categorias').replaceChildren(...lista.map((c) => el('option', { value: c })))
}

async function carregarCatalogo() {
  $('catalogo').className = 'gg-carregando'
  try {
    const r = await dados.listar({
      busca: $('busca').value.trim(),
      categoria: $('filtro-categoria').value,
      todos: $('todos').checked,
    })
    servicosNaTela = r.itens
    $('resumo').textContent = r.total > r.itens.length
      ? `Mostrando ${r.itens.length} de ${r.total} serviços`
      : `${r.total} serviço${r.total === 1 ? '' : 's'}`
    desenharCatalogo(r.itens)
  } catch (erro) {
    $('catalogo').replaceChildren()
    avisar(`Erro ao carregar os serviços: ${mensagem(erro)}`)
  } finally {
    $('catalogo').className = ''
  }
}

function desenharCatalogo(itens) {
  if (!itens.length) {
    $('catalogo').replaceChildren(el('p', { className: 'gg-vazio', textContent: 'Nenhum serviço encontrado.' }))
    return
  }
  const porCategoria = new Map()
  for (const s of itens) {
    const c = s.categoria ?? 'Sem categoria'
    porCategoria.set(c, [...(porCategoria.get(c) ?? []), s])
  }
  const nomes = [...porCategoria.keys()].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  $('catalogo').replaceChildren(...nomes.map((nome) => el('section', { className: 'sv-categoria' },
    el('h2', { className: 'gg-subtitulo', textContent: nome }),
    el('div', { className: 'gg-grid' }, ...porCategoria.get(nome).map(card)))))
}

function card(s) {
  return el('article', { className: `gg-card sv-card${s.ativo ? '' : ' sv-inativo'}` },
    el('h3', { className: 'gg-card-titulo', textContent: s.nome }),
    !s.ativo && el('span', { className: 'gg-badge gg-badge-erro', textContent: 'inativo' }),
    s.descricao && el('p', { className: 'gg-texto-suave sv-descricao', textContent: s.descricao }),
    el('div', { className: 'sv-rodape' },
      el('span', { className: 'gg-texto-suave', textContent: duracao(s.tempoEstimadoMin) }),
      el('strong', { className: 'gg-dinheiro sv-valor', textContent: reais.format(s.valor) })),
    podeEditar && el('div', { className: 'gg-acoes' },
      el('button', { className: 'gg-btn gg-btn-secundario gg-btn-pequeno', textContent: 'Editar', onclick: () => abrirForm(s) }),
      s.ativo && el('button', { className: 'gg-btn gg-btn-perigo gg-btn-pequeno', textContent: 'Desativar', onclick: () => desativar(s) })))
}

async function desativar(s) {
  if (!confirm(`Desativar "${s.nome}"? Ele sai do catálogo e da busca do orçamento.`)) return
  try {
    await dados.desativar(s.id)
    avisar(`"${s.nome}" foi desativado.`, 'ok')
    await carregarCatalogo()
  } catch (erro) {
    avisar(`Erro ao desativar: ${mensagem(erro)}`)
  }
}

// ---------------------------------------------------------------- formulário (GG2-12)
let editandoId = null

function abrirForm(s = null) {
  editandoId = s?.id ?? null
  limparErros()
  $('form-titulo').textContent = s ? `Editar: ${s.nome}` : 'Novo serviço'
  const f = $('form')
  f.nome.value = s?.nome ?? ''
  f.categoria.value = s?.categoria ?? $('filtro-categoria').value
  f.tempoEstimadoMin.value = s?.tempoEstimadoMin ?? ''
  f.valor.value = s?.valor ?? ''
  f.descricao.value = s?.descricao ?? ''
  $('painel-form').hidden = false
  $('painel-form').scrollIntoView({ behavior: 'smooth', block: 'start' })
  f.nome.focus()
}

function fecharForm() {
  $('painel-form').hidden = true
  editandoId = null
}

function limparErros() {
  for (const c of document.querySelectorAll('#form .gg-campo')) {
    c.classList.remove('gg-invalido')
    c.querySelector('small').textContent = ''
  }
}

/** 400 da API (ValidationProblem): mostra cada mensagem junto do seu campo. */
function mostrarErros(errors) {
  const campos = [...document.querySelectorAll('#form .gg-campo')]
  const soltos = []
  for (const [chave, msgs] of Object.entries(errors)) {
    const c = campos.find((x) => x.dataset.campo.toLowerCase() === chave.toLowerCase())
    if (!c) { soltos.push(`${chave}: ${msgs.join(', ')}`); continue }
    c.classList.add('gg-invalido')
    c.querySelector('small').textContent = msgs.join(', ')
  }
  if (soltos.length) avisar(soltos.join(' · '))
}

async function salvar(evento) {
  evento.preventDefault()
  limparErros()
  avisar('')
  const f = $('form')
  const corpo = {
    nome: f.nome.value,
    descricao: f.descricao.value,
    categoria: f.categoria.value,
    tempoEstimadoMin: f.tempoEstimadoMin.value === '' ? null : Number(f.tempoEstimadoMin.value),
    valor: f.valor.value === '' ? null : Number(f.valor.value),
  }
  $('btn-salvar').disabled = true // evita salvar duas vezes
  try {
    const salvo = editandoId ? await dados.editar(editandoId, corpo) : await dados.criar(corpo)
    fecharForm()
    avisar(`"${salvo.nome}" salvo.`, 'ok')
    await Promise.all([carregarCategorias(), carregarCatalogo()])
  } catch (erro) {
    if (erro.status === 400 && erro.dados?.errors) mostrarErros(erro.dados.errors)
    else avisar(`Erro ao salvar: ${mensagem(erro)}`)
  } finally {
    $('btn-salvar').disabled = false
  }
}

// ---------------------------------------------------------------- eventos
let atraso
$('busca').addEventListener('input', () => { clearTimeout(atraso); atraso = setTimeout(carregarCatalogo, 300) })
$('filtro-categoria').addEventListener('change', carregarCatalogo)
$('todos').addEventListener('change', carregarCatalogo)
$('form').addEventListener('submit', salvar)
$('btn-cancelar').addEventListener('click', fecharForm)
$('btn-novo').hidden = !podeEditar
$('btn-novo').addEventListener('click', () => abrirForm())

try {
  await carregarCategorias()
} catch (erro) {
  avisar(`Erro ao carregar as categorias: ${mensagem(erro)}`)
}
await carregarCatalogo()
