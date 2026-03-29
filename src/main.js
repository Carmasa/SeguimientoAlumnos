import './style.css'
import { renderStudentList } from './pages/StudentList.js'
import { renderStudentFicha } from './pages/StudentFicha.js'
import { usingSupabase } from './supabase.js'
import { openSettingsModal } from './components/Settings.js'

const MONTHS = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']

function getInitialPeriod() {
  const now = new Date()
  return { month: now.getMonth() + 1, year: now.getFullYear() }
}

// ── Toast system ──────────────────────────────────────────────
let toastContainer = null
export function showToast(message, type = 'info') {
  if (!toastContainer) {
    toastContainer = document.createElement('div')
    toastContainer.className = 'toast-container'
    document.body.appendChild(toastContainer)
  }
  const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' }
  const toast = document.createElement('div')
  toast.className = `toast ${type}`
  toast.innerHTML = `<span>${icons[type] || 'ℹ️'}</span><span>${message}</span>`
  toastContainer.appendChild(toast)
  setTimeout(() => toast.remove(), 3500)
}

// ── Navbar ────────────────────────────────────────────────────
function renderNavbar(app) {
  const dbLabel = usingSupabase ? 'Supabase' : 'Local'
  const dbClass = usingSupabase ? 'connected' : ''

  const nav = document.createElement('nav')
  nav.className = 'navbar'
  nav.innerHTML = `
    <a class="navbar-brand" href="#/">
      <span class="icon">🎓</span>
      <span>SeguimientoAlumnos</span>
    </a>
    <div style="display:flex;align-items:center;gap:12px;">
      <div class="db-pill" id="dbPill">
        <div class="db-dot ${dbClass}"></div>
        <span>${dbLabel}</span>
      </div>
      <button class="btn btn-ghost btn-sm" id="settingsNavBtn" title="Configuración (API Keys)" style="font-size:18px;padding:6px 8px;">⚙️</button>
    </div>
  `
  app.appendChild(nav)
  nav.querySelector('#settingsNavBtn').addEventListener('click', openSettingsModal)
}

// ── Router ────────────────────────────────────────────────────
let currentPeriod = getInitialPeriod()
let pageEl = null

function getRoute() {
  const hash = location.hash || '#/'
  if (hash.startsWith('#/student/')) return { page: 'ficha', id: hash.replace('#/student/', '') }
  return { page: 'list' }
}

export function getPeriod() { return { ...currentPeriod } }
export function setPeriod(month, year) {
  currentPeriod = { month, year }
  navigate()
}

export function navigate(hash) {
  if (hash) location.hash = hash
  render()
}

async function render() {
  if (!pageEl) return
  pageEl.innerHTML = `<div class="loading-state"><div class="spinner"></div><p>Cargando…</p></div>`
  const route = getRoute()
  if (route.page === 'ficha') {
    await renderStudentFicha(pageEl, route.id, currentPeriod)
  } else {
    await renderStudentList(pageEl, currentPeriod)
  }
}

// ── Init ──────────────────────────────────────────────────────
function init() {
  const app = document.getElementById('app')
  renderNavbar(app)
  pageEl = document.createElement('main')
  pageEl.className = 'main-content'
  app.appendChild(pageEl)
  render()
  window.addEventListener('hashchange', () => render())
}

init()
