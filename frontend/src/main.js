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
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const decimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Cria elemento. Texto sempre via textContent/append (nunca innerHTML com dado da API). */
function el(tag, props = {}, ...filhos) {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (k === 'dataset') Object.assign(e.dataset, v)
    else if (k.startsWith('aria-') || k === 'role') e.setAttribute(k, v)
    else e[k] = v
  }
  e.append(...filhos.flat().filter((f) => f != null && f !== false))
  return e
}

// Ícones: SVG fixo do código (não vem da API), por isso pode usar innerHTML.
const ICONES = {
  relogio: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  lapis: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="m13.5 6.5 4 4"/>',
}
function icone(nome, tamanho = 16) {
  const s = el('span', { className: 'sv-icone', 'aria-hidden': 'true' })
  s.innerHTML = `<svg viewBox="0 0 24 24" width="${tamanho}" height="${tamanho}">${ICONES[nome]}</svg>`
  return s
}

function duracao(min) {
  const h = Math.floor(min / 60), m = min % 60
  return h ? `${h} h${m ? ` ${String(m).padStart(2, '0')}` : ''}` : `${m} min`
}

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`
const mensagem = (erro) => [erro.message, erro.dados?.detail].filter(Boolean).join(' — ')

/** Tira acento e maiúscula letra por letra: o resultado tem o mesmo tamanho do texto. */
const semAcento = (s) => s.split('').map((c) => c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()).join('')

/** Destaca o termo buscado com a regra da API (#31): ignora maiúscula e acento ("Diagno" marca "Diagnó"). */
function comDestaque(texto, termo) {
  const t = semAcento(termo.trim())
  const base = semAcento(texto)
  if (!t || base.length !== texto.length) return [texto]
  const partes = []
  let de = 0
  for (let i = base.indexOf(t); i !== -1; i = base.indexOf(t, i + t.length)) {
    partes.push(texto.slice(de, i), el('mark', { textContent: texto.slice(i, i + t.length) }))
    de = i + t.length
  }
  partes.push(texto.slice(de))
  return partes.filter((p) => p !== '')
}

function toast(texto, tipo = 'ok') {
  const t = el('div', { className: `sv-toast sv-toast-${tipo}`, textContent: texto })
  $('toasts').append(t)
  setTimeout(() => t.remove(), 4500)
}

// ---------------------------------------------------------------- estado + URL
const url = new URLSearchParams(location.search)
const estado = {
  busca: url.get('q') ?? '',
  categoria: url.get('cat') ?? '',
  todos: url.get('inativos') === '1',
  itens: [],        // resultado da busca (todas as categorias)
  categorias: [],   // GET /api/servicos/categorias
  carregando: true,
  erro: null,
  recente: null,    // id do serviço que acabou de ser salvo (para destacar o card)
}

function gravarUrl() {
  const p = new URLSearchParams(location.search)
  const por = (k, v) => (v ? p.set(k, v) : p.delete(k))
  por('q', estado.busca); por('cat', estado.categoria); por('inativos', estado.todos ? '1' : '')
  history.replaceState(null, '', `${location.pathname}${p.size ? `?${p}` : ''}`)
}

// ---------------------------------------------------------------- catálogo (GG2-11)
let pedido = 0

async function carregar() {
  const meu = ++pedido // resposta antiga de uma busca anterior não sobrescreve a nova
  estado.carregando = true
  estado.erro = null
  desenhar()
  try {
    const itens = []
    for (let pagina = 1; pagina <= 20; pagina++) { // a API pagina em até 100
      const r = await dados.listar({ busca: estado.busca, todos: estado.todos, pagina, tamanho: 100 })
      itens.push(...r.itens)
      if (itens.length >= r.total || !r.itens.length) break
    }
    if (meu !== pedido) return
    estado.itens = itens
    // A categoria filtrada ficou sem nenhum serviço (ex.: desativou o último): volta para "Todas"
    if (estado.categoria && !estado.busca && !itens.some((s) => nomeCategoria(s) === estado.categoria)) estado.categoria = ''
  } catch (erro) {
    if (meu !== pedido) return
    estado.erro = erro
  }
  estado.carregando = false
  desenhar()
}

async function carregarCategorias() {
  try {
    estado.categorias = await dados.categorias()
  } catch {
    estado.categorias = [] // os chips ainda saem do resultado da busca
  }
  $('lista-categorias').replaceChildren(...estado.categorias.map((c) => el('option', { value: c })))
}

const nomeCategoria = (s) => s.categoria ?? 'Sem categoria'

function desenhar() {
  gravarUrl()
  desenharChips()
  const visiveis = estado.categoria ? estado.itens.filter((s) => nomeCategoria(s) === estado.categoria) : estado.itens
  desenharResumo(visiveis)
  const area = $('catalogo')
  area.setAttribute('aria-busy', estado.carregando)

  if (estado.erro) return area.replaceChildren(blocoErro())
  if (estado.carregando && !estado.itens.length) return area.replaceChildren(esqueleto())
  if (!visiveis.length) return area.replaceChildren(blocoVazio())

  const grupos = new Map()
  for (const s of visiveis) grupos.set(nomeCategoria(s), [...(grupos.get(nomeCategoria(s)) ?? []), s])
  const nomes = [...grupos.keys()].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  area.replaceChildren(...nomes.map((nome) => el('section', { className: 'sv-categoria' },
    el('header', {},
      el('h2', { textContent: nome }),
      el('span', { className: 'sv-contagem', textContent: grupos.get(nome).length })),
    el('div', { className: 'gg-grid sv-grade' }, grupos.get(nome).map(card)))))

  if (estado.recente != null && !estado.carregando) { // só depois que a lista nova chegou
    const novo = area.querySelector(`[data-id="${estado.recente}"]`)
    estado.recente = null
    if (novo) { novo.classList.add('sv-recente'); novo.scrollIntoView({ block: 'center', behavior: 'smooth' }) }
  }
}

function desenharChips() {
  const contagem = new Map()
  for (const s of estado.itens) contagem.set(nomeCategoria(s), (contagem.get(nomeCategoria(s)) ?? 0) + 1)
  const nomes = [...new Set([...estado.categorias, ...contagem.keys()])]
    .filter((c) => contagem.has(c) || c === estado.categoria)
    .sort((a, b) => a.localeCompare(b, 'pt-BR'))
  const chip = (rotulo, valor, n) => el('button', {
    type: 'button', className: 'sv-chip', 'aria-pressed': String(estado.categoria === valor),
    onclick: () => { estado.categoria = valor; desenhar() },
  }, rotulo, el('b', { textContent: n }))
  $('categorias').replaceChildren(
    chip('Todas', '', estado.itens.length),
    ...nomes.map((c) => chip(c, c, contagem.get(c) ?? 0)))
}

function desenharResumo(visiveis) {
  const filtrando = estado.busca || estado.categoria
  let texto = ''
  if (!estado.erro && !(estado.carregando && !estado.itens.length)) {
    texto = plural(visiveis.length, 'serviço', 'serviços')
    if (estado.busca) texto += ` para “${estado.busca}”`
    if (estado.categoria) texto += ` em ${estado.categoria}`
    else if (!estado.busca) texto += ` em ${plural(new Set(estado.itens.map(nomeCategoria)).size, 'categoria', 'categorias')}`
  }
  $('resumo').replaceChildren(texto,
    filtrando && el('button', { type: 'button', className: 'sv-link', textContent: 'Limpar filtros', onclick: limparFiltros }))
}

function limparFiltros() {
  estado.busca = ''
  estado.categoria = ''
  $('busca').value = ''
  carregar()
}

function card(s) {
  const [simbolo, ...valor] = moeda.formatToParts(s.valor).filter((p) => p.type !== 'literal' || p.value.trim())
  return el('article', { className: `gg-card sv-card${s.ativo ? '' : ' sv-inativo'}`, dataset: { id: s.id } },
    el('div', { className: 'sv-card-topo' },
      el('h3', {}, comDestaque(s.nome, estado.busca)),
      podeEditar && el('button', {
        type: 'button', className: 'sv-icone-btn', title: 'Editar', 'aria-label': `Editar ${s.nome}`,
        onclick: () => abrirPainel(s),
      }, icone('lapis'))),
    !s.ativo && el('span', { className: 'gg-badge', textContent: 'inativo' }),
    s.descricao && el('p', { className: 'sv-descricao' }, comDestaque(s.descricao, estado.busca)),
    el('div', { className: 'sv-ticket' },
      el('span', { className: 'sv-tempo' }, icone('relogio', 15), duracao(s.tempoEstimadoMin)),
      el('span', { className: 'sv-preco', 'aria-label': moeda.format(s.valor) },
        el('small', { textContent: simbolo.value }), valor.map((p) => p.value).join(''))))
}

function esqueleto() {
  return el('div', { className: 'gg-grid sv-grade sv-esqueleto', 'aria-label': 'Carregando serviços' },
    Array.from({ length: 8 }, () => el('div', { className: 'gg-card' }, el('i'), el('i'), el('i'))))
}

function blocoVazio() {
  const filtrando = estado.busca || estado.categoria
  return el('div', { className: 'sv-vazio' },
    el('h2', { textContent: filtrando ? 'Nenhum serviço encontrado' : 'O catálogo está vazio' }),
    el('p', { textContent: filtrando
      ? 'Confira a grafia ou limpe os filtros.'
      : podeEditar ? 'Cadastre o primeiro serviço da oficina.' : 'Ainda não há serviços cadastrados.' }),
    filtrando
      ? el('button', { type: 'button', className: 'gg-btn gg-btn-secundario', textContent: 'Limpar filtros', onclick: limparFiltros })
      : podeEditar && el('button', { type: 'button', className: 'gg-btn gg-btn-primario', textContent: 'Novo serviço', onclick: () => abrirPainel() }))
}

function blocoErro() {
  return el('div', { className: 'gg-alerta gg-alerta-erro sv-erro' },
    el('span', { textContent: `Não foi possível carregar os serviços: ${mensagem(estado.erro)}` }),
    el('button', { type: 'button', className: 'gg-btn gg-btn-secundario gg-btn-pequeno', textContent: 'Tentar de novo', onclick: carregar }))
}

// ---------------------------------------------------------------- painel (GG2-12)
const painel = $('painel')
const form = $('form')
let editando = null // serviço em edição, ou null no cadastro
let original = ''   // foto do formulário ao abrir, para saber se algo mudou

/** "1.250,50", "1250.5" ou "R$ 80" -> número; vazio -> null; lixo -> NaN */
function lerValor(texto) {
  const t = texto.replace(/[R$\s]/g, '')
  if (!t) return null
  return Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t)
}

const lerForm = () => ({
  nome: form.nome.value.trim(),
  descricao: form.descricao.value.trim(),
  categoria: form.categoria.value.trim(),
  tempoEstimadoMin: form.tempoEstimadoMin.value.trim() === '' ? null : Number(form.tempoEstimadoMin.value),
  valor: lerValor(form.valor.value),
})
const mudou = () => JSON.stringify(lerForm()) !== original

function rodape(modo) { // 'normal' | 'desativar' | 'descartar'
  for (const m of ['normal', 'desativar', 'descartar']) $(`rodape-${m}`).hidden = m !== modo
  const foco = { desativar: 'btn-manter', descartar: 'btn-continuar' }[modo]
  if (foco) $(foco).focus()
}

function abrirPainel(s = null) {
  editando = s
  $('painel-titulo').textContent = s ? 'Editar serviço' : 'Novo serviço'
  form.nome.value = s?.nome ?? ''
  form.categoria.value = s?.categoria ?? estado.categoria
  form.tempoEstimadoMin.value = s?.tempoEstimadoMin ?? ''
  form.valor.value = s ? decimal.format(s.valor) : ''
  form.descricao.value = s?.descricao ?? ''
  $('form-inativo').hidden = !s || s.ativo
  $('btn-desativar').hidden = !s || !s.ativo
  $('form-erro').replaceChildren()
  limparErros()
  rodape('normal')
  original = JSON.stringify(lerForm())
  painel.showModal()
  form.nome.focus()
}

function tentarFechar() {
  if (mudou()) rodape('descartar')
  else painel.close()
}

function ajuda(campo) {
  const small = campo.querySelector('small')
  if (campo.dataset.campo === 'tempoEstimadoMin') {
    const min = Number(form.tempoEstimadoMin.value)
    return Number.isInteger(min) && min >= 60 ? `= ${duracao(min)}` : ''
  }
  return small.dataset.ajuda ?? ''
}

function limparErros(so = null) {
  for (const c of form.querySelectorAll('.gg-campo')) {
    if (so && c !== so) continue
    c.classList.remove('gg-invalido')
    c.querySelector('input, textarea').removeAttribute('aria-invalid')
    c.querySelector('small').textContent = ajuda(c)
  }
}

/** Mostra cada mensagem junto do seu campo (validação local ou 400 da API). */
function mostrarErros(erros) {
  const soltos = []
  let primeiro = null
  for (const [chave, msgs] of Object.entries(erros)) {
    const c = [...form.querySelectorAll('.gg-campo')].find((x) => x.dataset.campo.toLowerCase() === chave.toLowerCase())
    if (!c) { soltos.push(`${chave}: ${[msgs].flat().join(', ')}`); continue }
    c.classList.add('gg-invalido')
    c.querySelector('input, textarea').setAttribute('aria-invalid', 'true')
    c.querySelector('small').textContent = [msgs].flat().join(', ')
    primeiro ??= c.querySelector('input, textarea')
  }
  if (soltos.length) erroNoPainel(soltos.join(' · '))
  primeiro?.focus()
}

function erroNoPainel(texto) {
  $('form-erro').replaceChildren(el('div', { className: 'gg-alerta gg-alerta-erro', role: 'alert', textContent: texto }))
}

/** As mesmas regras da API (GG2-09), para avisar sem ir ao servidor. A API continua validando. */
function validar(d) {
  const erros = {}
  if (!d.nome) erros.nome = 'Informe o nome do serviço.'
  if (!d.categoria) erros.categoria = 'Escolha uma categoria ou digite uma nova.'
  if (d.tempoEstimadoMin == null) erros.tempoEstimadoMin = 'Informe o tempo em minutos.'
  else if (!Number.isInteger(d.tempoEstimadoMin) || d.tempoEstimadoMin <= 0) erros.tempoEstimadoMin = 'Use minutos inteiros, maior que zero.'
  if (d.valor == null) erros.valor = 'Informe o valor. Use 0 se for cortesia.'
  else if (Number.isNaN(d.valor)) erros.valor = 'Valor inválido. Exemplo: 150,00'
  else if (d.valor < 0) erros.valor = 'O valor não pode ser negativo.'
  return erros
}

async function salvar(evento) {
  evento.preventDefault()
  limparErros()
  $('form-erro').replaceChildren()
  const corpo = lerForm()
  const erros = validar(corpo)
  if (Object.keys(erros).length) return mostrarErros(erros)

  const botao = $('btn-salvar')
  botao.disabled = true // evita salvar duas vezes
  botao.textContent = 'Salvando…'
  try {
    const salvo = editando ? await dados.editar(editando.id, corpo) : await dados.criar(corpo)
    painel.close()
    toast(editando ? 'Serviço salvo.' : 'Serviço cadastrado.')
    // Garante que o serviço salvo aparece: sai da busca e vai para a categoria dele, se houver filtro
    if (estado.busca) { estado.busca = ''; $('busca').value = '' }
    if (estado.categoria) estado.categoria = salvo.categoria ?? ''
    estado.recente = salvo.id
    await Promise.all([carregarCategorias(), carregar()])
  } catch (erro) {
    if (erro.status === 400 && erro.dados?.errors) mostrarErros(erro.dados.errors)
    else if (erro.status === 403) erroNoPainel('Seu usuário não tem permissão para alterar o catálogo.')
    else erroNoPainel(`Não foi possível salvar: ${mensagem(erro)}`)
  } finally {
    botao.disabled = false
    botao.textContent = 'Salvar serviço'
  }
}

async function desativar() {
  const botao = $('btn-confirmar-desativar')
  botao.disabled = true
  try {
    await dados.desativar(editando.id)
    painel.close()
    toast('Serviço desativado.')
    await carregar()
  } catch (erro) {
    rodape('normal')
    erroNoPainel(`Não foi possível desativar: ${mensagem(erro)}`)
  } finally {
    botao.disabled = false
  }
}

// ---------------------------------------------------------------- eventos
let atraso
$('busca').value = estado.busca
$('todos').checked = estado.todos
$('busca').addEventListener('input', (e) => {
  clearTimeout(atraso)
  atraso = setTimeout(() => { estado.busca = e.target.value.trim(); carregar() }, 250)
})
$('todos').addEventListener('change', (e) => { estado.todos = e.target.checked; carregar() })
document.addEventListener('keydown', (e) => { // "/" leva à busca, como em outras ferramentas
  if (e.key === '/' && !painel.open && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '')) {
    e.preventDefault()
    $('busca').focus()
  }
})

$('so-leitura').hidden = podeEditar
$('btn-novo').hidden = !podeEditar
$('btn-novo').addEventListener('click', () => abrirPainel())

form.addEventListener('submit', salvar)
form.addEventListener('input', (e) => { // corrigiu o campo: o erro dele some
  const campo = e.target.closest('.gg-campo')
  if (campo) limparErros(campo)
})
form.valor.addEventListener('blur', () => { // "150" vira "150,00" ao sair do campo
  const v = lerValor(form.valor.value)
  if (v != null && !Number.isNaN(v) && v >= 0) form.valor.value = decimal.format(v)
})
$('btn-fechar').addEventListener('click', tentarFechar)
$('btn-cancelar').addEventListener('click', tentarFechar)
painel.addEventListener('cancel', (e) => { e.preventDefault(); tentarFechar() }) // Esc
painel.addEventListener('click', (e) => { if (e.target === painel) tentarFechar() }) // clique fora
$('btn-desativar').addEventListener('click', () => rodape('desativar'))
$('btn-manter').addEventListener('click', () => rodape('normal'))
$('btn-confirmar-desativar').addEventListener('click', desativar)
$('btn-continuar').addEventListener('click', () => rodape('normal'))
$('btn-descartar').addEventListener('click', () => painel.close())

await Promise.all([carregarCategorias(), carregar()])
