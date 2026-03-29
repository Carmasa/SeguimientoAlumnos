import { getStudents, getRecords, upsertRecord, getSubjects } from '../supabase.js'
import { DEFAULT_SUBJECTS } from '../config.js'
import { navigate, showToast, getPeriod } from '../main.js'
import { renderAIAssistant } from '../components/AIAssistant.js'
import { renderExportButtons } from '../components/ExportButtons.js'

const MONTHS = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']

export async function renderStudentFicha(container, studentId, period) {
  const { month, year } = period
  container.innerHTML = ''

  // ── Back button ────────────────────────────────────────────
  const backBtn = document.createElement('button')
  backBtn.className = 'back-btn'
  backBtn.innerHTML = '← Volver a la lista'
  backBtn.addEventListener('click', () => navigate('#/'))
  container.appendChild(backBtn)

  // ── Load data ──────────────────────────────────────────────
  let students, student, records
  try {
    students = await getStudents()
    student = students.find(s => s.id === studentId)
    if (!student) {
      container.innerHTML += '<p style="color:var(--danger);padding:24px;">Alumno no encontrado.</p>'
      return
    }
    records = await getRecords(studentId, month, year)
  } catch (e) {
    showToast('Error cargando ficha: ' + e.message, 'error')
    return
  }

  const subjects = getSubjects() || [...DEFAULT_SUBJECTS]
  const initial = student.name.charAt(0).toUpperCase()

  // Build a map for quick lookup: subject → record
  const recordMap = {}
  records.forEach(r => { recordMap[r.subject] = r })

  // ── Header ─────────────────────────────────────────────────
  const header = document.createElement('div')
  header.className = 'page-header'
  header.innerHTML = `
    <div style="display:flex;align-items:center;gap:16px;">
      <div class="student-avatar" style="width:52px;height:52px;font-size:22px;">${initial}</div>
      <div>
        <h1 class="page-title">Ficha de ${student.name}</h1>
        <p class="page-subtitle">Seguimiento de ${MONTHS[month-1]} ${year}</p>
      </div>
    </div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;" id="fichaActions"></div>
  `
  container.appendChild(header)

  // Export button for this single student
  const fichaActions = header.querySelector('#fichaActions')
  renderExportButtons(fichaActions, () => [student], month, year, true)

  // ── Layout ─────────────────────────────────────────────────
  const layout = document.createElement('div')
  layout.className = 'ficha-layout'

  // ── Main: editable table ───────────────────────────────────
  const mainEl = document.createElement('div')
  mainEl.className = 'ficha-main'

  const card = document.createElement('div')
  card.className = 'card'
  card.style.padding = '0'
  card.style.overflow = 'hidden'

  const wrap = document.createElement('div')
  wrap.className = 'table-wrap'

  const table = document.createElement('table')
  table.className = 'ficha-table'
  table.innerHTML = `
    <thead>
      <tr>
        <th style="width:150px;">Asignatura</th>
        <th>Situación de aprendizaje actual</th>
        <th>Puntos fuertes</th>
        <th>Aspectos a mejorar</th>
      </tr>
    </thead>
  `
  const tbody = document.createElement('tbody')

  // For AI fill access
  window._fichaGetData = () => getCurrentData()
  window._fichaFillData = (data) => fillFromAI(data)

  subjects.forEach(subject => {
    const rec = recordMap[subject] || {}
    const tr = document.createElement('tr')
    tr.innerHTML = `
      <td class="subject-col">${subject}</td>
      <td class="editable"><textarea data-subject="${subject}" data-field="situation" placeholder="Describe la situación actual…">${rec.situation || ''}</textarea></td>
      <td class="editable"><textarea data-subject="${subject}" data-field="strengths" placeholder="Puntos positivos…">${rec.strengths || ''}</textarea></td>
      <td class="editable"><textarea data-subject="${subject}" data-field="improvements" placeholder="Aspectos a trabajar…">${rec.improvements || ''}</textarea></td>
    `
    tbody.appendChild(tr)
  })

  table.appendChild(tbody)
  wrap.appendChild(table)
  card.appendChild(wrap)
  mainEl.appendChild(card)

  // ── Autosave on blur ───────────────────────────────────────
  let saveTimeout = null
  const saveIndicator = document.createElement('div')
  saveIndicator.style.cssText = 'font-size:12px;color:var(--text-muted);margin-top:10px;min-height:16px;'
  mainEl.appendChild(saveIndicator)

  table.addEventListener('blur', async (e) => {
    if (!e.target.matches('textarea')) return
    clearTimeout(saveTimeout)
    saveTimeout = setTimeout(() => autoSave(e.target), 400)
  }, true)

  async function autoSave(textarea) {
    const subject = textarea.dataset.subject
    const field = textarea.dataset.field
    const value = textarea.value.trim()
    const current = getCurrentData()
    const subjectData = current[subject] || {}
    subjectData[field] = value

    const record = {
      student_id: studentId,
      month,
      year,
      subject,
      situation:    subjectData.situation    || '',
      strengths:    subjectData.strengths    || '',
      improvements: subjectData.improvements || '',
    }
    try {
      await upsertRecord(record)
      recordMap[subject] = record
      saveIndicator.textContent = '✓ Guardado automáticamente'
      saveIndicator.style.color = 'var(--success)'
      setTimeout(() => { saveIndicator.textContent = '' }, 2500)
    } catch (err) {
      saveIndicator.textContent = '⚠️ Error al guardar'
      saveIndicator.style.color = 'var(--danger)'
    }
  }

  function getCurrentData() {
    const data = {}
    table.querySelectorAll('textarea').forEach(ta => {
      const s = ta.dataset.subject
      if (!data[s]) data[s] = {}
      data[s][ta.dataset.field] = ta.value
    })
    return data
  }

  async function fillFromAI(data) {
    // 1. Set all textarea values in the DOM
    Object.entries(data).forEach(([subject, fields]) => {
      table.querySelectorAll(`textarea[data-subject="${subject}"]`).forEach(ta => {
        const field = ta.dataset.field
        if (fields[field] !== undefined) ta.value = fields[field]
      })
    })

    // 2. Batch-save all affected subjects in parallel (bypasses blur debounce)
    clearTimeout(saveTimeout)
    saveIndicator.textContent = '💾 Guardando…'
    saveIndicator.style.color = 'var(--text-muted)'

    try {
      await Promise.all(
        Object.keys(data).map(subject => {
          const current = getCurrentData()
          const d = current[subject] || {}
          const record = {
            student_id: studentId,
            month, year, subject,
            situation:    d.situation    || '',
            strengths:    d.strengths    || '',
            improvements: d.improvements || '',
          }
          recordMap[subject] = record
          return upsertRecord(record)
        })
      )
      saveIndicator.textContent = `✓ ${Object.keys(data).length} asignaturas guardadas`
      saveIndicator.style.color = 'var(--success)'
      setTimeout(() => { saveIndicator.textContent = '' }, 3000)
      showToast('Campos rellenados y guardados ✓', 'success')
    } catch (err) {
      saveIndicator.textContent = '⚠️ Error al guardar'
      saveIndicator.style.color = 'var(--danger)'
      showToast('Error al guardar: ' + err.message, 'error')
    }
  }

  // ── Sidebar: AI Assistant ──────────────────────────────────
  const sidebar = document.createElement('div')
  sidebar.className = 'ficha-sidebar'
  renderAIAssistant(sidebar, student, subjects)

  layout.appendChild(mainEl)
  layout.appendChild(sidebar)
  container.appendChild(layout)
}
