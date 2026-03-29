import { getStudents, addStudent, deleteStudent, getStudentMonthStatus } from '../supabase.js'
import { navigate, showToast, getPeriod, setPeriod } from '../main.js'
import { renderExportButtons } from '../components/ExportButtons.js'
import { usingSupabase } from '../supabase.js'

const MONTHS = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']

export async function renderStudentList(container, period) {
  let { month, year } = period
  let students = []
  let selected = new Set()

  async function load() {
    try {
      students = await getStudents()
    } catch (e) {
      showToast('Error cargando alumnos: ' + e.message, 'error')
      students = []
    }
    await draw()
  }

  async function draw() {
    // Fetch statuses in parallel
    const statuses = {}
    await Promise.all(
      students.map(async s => {
        statuses[s.id] = await getStudentMonthStatus(s.id, month, year)
      })
    )

    container.innerHTML = ''

    // ── Config banner ──────────────────────────────────────────
    if (!usingSupabase) {
      const banner = document.createElement('div')
      banner.className = 'config-banner'
      banner.innerHTML = `
        <span>⚠️</span>
        <span>Usando <strong>almacenamiento local</strong> (localStorage). Los datos no se comparten entre dispositivos.
        Configura <strong>Supabase</strong> en <code>src/config.js</code> para persistencia en la nube.</span>
      `
      container.appendChild(banner)
    }

    // ── Page header ────────────────────────────────────────────
    const header = document.createElement('div')
    header.className = 'page-header'
    header.innerHTML = `
      <div>
        <h1 class="page-title">Alumnos</h1>
        <p class="page-subtitle">${students.length} alumno${students.length !== 1 ? 's' : ''} registrado${students.length !== 1 ? 's' : ''}</p>
      </div>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
        <button class="btn btn-secondary btn-sm" id="manageSubjectsBtn">⚙️ Asignaturas</button>
        <button class="btn btn-primary" id="addStudentBtn">+ Añadir alumno</button>
      </div>
    `
    container.appendChild(header)

    // ── Period filter ──────────────────────────────────────────
    const filterRow = document.createElement('div')
    filterRow.className = 'filter-row'
    filterRow.style.marginBottom = '20px'

    const monthSel = document.createElement('select')
    monthSel.className = 'select'
    monthSel.style.width = 'auto'
    MONTHS.forEach((m, i) => {
      const opt = document.createElement('option')
      opt.value = i + 1
      opt.textContent = m
      if (i + 1 === month) opt.selected = true
      monthSel.appendChild(opt)
    })

    const yearSel = document.createElement('select')
    yearSel.className = 'select'
    yearSel.style.width = 'auto'
    const currentYear = new Date().getFullYear()
    for (let y = currentYear - 2; y <= currentYear + 1; y++) {
      const opt = document.createElement('option')
      opt.value = y
      opt.textContent = y
      if (y === year) opt.selected = true
      yearSel.appendChild(opt)
    }

    const filterLabel = document.createElement('span')
    filterLabel.style.cssText = 'font-size:13px;color:var(--text-muted);'
    filterLabel.textContent = 'Período:'

    filterRow.append(filterLabel, monthSel, yearSel)
    container.appendChild(filterRow)

    monthSel.addEventListener('change', () => {
      month = parseInt(monthSel.value)
      setPeriod(month, year)
    })
    yearSel.addEventListener('change', () => {
      year = parseInt(yearSel.value)
      setPeriod(month, year)
    })

    // ── Action bar ─────────────────────────────────────────────
    const actionBar = document.createElement('div')
    actionBar.className = `action-bar ${selected.size === 0 ? 'hidden' : ''}`
    actionBar.id = 'actionBar'
    const countSpan = document.createElement('span')
    countSpan.className = 'action-bar-info'
    countSpan.textContent = `${selected.size} alumno${selected.size !== 1 ? 's' : ''} seleccionado${selected.size !== 1 ? 's' : ''}`
    actionBar.appendChild(countSpan)
    renderExportButtons(actionBar, () => getSelectedStudents(), month, year)
    container.appendChild(actionBar)

    // ── Table ──────────────────────────────────────────────────
    const card = document.createElement('div')
    card.className = 'card'
    card.style.padding = '0'

    if (students.length === 0) {
      card.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">👩‍🎓</div>
          <h3>No hay alumnos registrados</h3>
          <p>Añade tu primer alumno para empezar el seguimiento mensual.</p>
          <button class="btn btn-primary" id="addStudentBtnEmpty">+ Añadir alumno</button>
        </div>
      `
    } else {
      const wrap = document.createElement('div')
      wrap.className = 'table-wrap'
      const table = document.createElement('table')
      table.innerHTML = `
        <thead>
          <tr>
            <th class="checkbox-cell">
              <input type="checkbox" id="selectAll" title="Seleccionar todos">
            </th>
            <th>Alumno</th>
            <th>Período</th>
            <th>Estado ${MONTHS[month-1]} ${year}</th>
            <th>Acciones</th>
          </tr>
        </thead>
      `
      const tbody = document.createElement('tbody')
      students.forEach(student => {
        const initial = student.name.charAt(0).toUpperCase()
        const status = statuses[student.id] || 'pendiente'
        const isSelected = selected.has(student.id)

        const tr = document.createElement('tr')
        if (isSelected) tr.classList.add('selected')
        tr.innerHTML = `
          <td class="checkbox-cell">
            <input type="checkbox" class="row-check" data-id="${student.id}" ${isSelected ? 'checked' : ''}>
          </td>
          <td>
            <div style="display:flex;align-items:center;gap:12px;">
              <div class="student-avatar">${initial}</div>
              <div>
                <div style="font-weight:600;">${student.name}</div>
                <div style="font-size:12px;color:var(--text-muted);">Registrado ${new Date(student.created_at).toLocaleDateString('es-ES')}</div>
              </div>
            </div>
          </td>
          <td style="font-size:13px;color:var(--text-muted);">${MONTHS[month-1]} ${year}</td>
          <td>
            ${status === 'completado'
              ? '<span class="badge badge-success">✓ Completado</span>'
              : '<span class="badge badge-warning">⏳ Pendiente</span>'
            }
          </td>
          <td>
            <div style="display:flex;gap:8px;">
              <button class="btn btn-secondary btn-sm view-btn" data-id="${student.id}">📋 Ver ficha</button>
              <button class="btn btn-ghost btn-sm btn-icon delete-btn" data-id="${student.id}" title="Eliminar alumno">🗑️</button>
            </div>
          </td>
        `
        tbody.appendChild(tr)
      })
      table.appendChild(tbody)
      wrap.appendChild(table)
      card.appendChild(wrap)

      // Select all
      table.querySelector('#selectAll').addEventListener('change', e => {
        if (e.target.checked) students.forEach(s => selected.add(s.id))
        else selected.clear()
        updateActionBar()
        tbody.querySelectorAll('tr').forEach((tr, i) => {
          tr.classList.toggle('selected', selected.has(students[i].id))
          tr.querySelector('.row-check').checked = selected.has(students[i].id)
        })
      })

      // Row checkboxes
      tbody.querySelectorAll('.row-check').forEach(cb => {
        cb.addEventListener('change', e => {
          const id = e.target.dataset.id
          if (e.target.checked) selected.add(id)
          else selected.delete(id)
          e.target.closest('tr').classList.toggle('selected', e.target.checked)
          updateActionBar()
        })
      })

      // View buttons
      tbody.querySelectorAll('.view-btn').forEach(btn => {
        btn.addEventListener('click', () => navigate(`#/student/${btn.dataset.id}`))
      })

      // Delete buttons
      tbody.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
          const student = students.find(s => s.id === btn.dataset.id)
          if (!confirm(`¿Eliminar al alumno "${student.name}"? Esta acción no se puede deshacer.`)) return
          try {
            await deleteStudent(btn.dataset.id)
            showToast(`Alumno "${student.name}" eliminado`, 'success')
            await load()
          } catch (e) {
            showToast('Error al eliminar: ' + e.message, 'error')
          }
        })
      })
    }

    container.appendChild(card)

    // ── Event: add student ─────────────────────────────────────
    function openAddModal() {
      showAddStudentModal(async (name) => {
        try {
          await addStudent(name)
          showToast(`Alumno "${name}" añadido ✓`, 'success')
          selected.clear()
          await load()
        } catch (e) {
          showToast('Error al añadir: ' + e.message, 'error')
        }
      })
    }

    container.querySelector('#addStudentBtn')?.addEventListener('click', openAddModal)
    container.querySelector('#addStudentBtnEmpty')?.addEventListener('click', openAddModal)
    container.querySelector('#manageSubjectsBtn')?.addEventListener('click', openSubjectsModal)
  }

  function getSelectedStudents() {
    return students.filter(s => selected.has(s.id))
  }

  function updateActionBar() {
    const bar = document.getElementById('actionBar')
    if (!bar) return
    if (selected.size === 0) {
      bar.classList.add('hidden')
    } else {
      bar.classList.remove('hidden')
      bar.querySelector('.action-bar-info').textContent =
        `${selected.size} alumno${selected.size !== 1 ? 's' : ''} seleccionado${selected.size !== 1 ? 's' : ''}`
    }
  }

  await load()
}

// ── Add Student Modal ─────────────────────────────────────────
function showAddStudentModal(onConfirm) {
  const backdrop = document.createElement('div')
  backdrop.className = 'modal-backdrop'
  backdrop.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <h2 class="modal-title" id="modal-title">➕ Añadir alumno</h2>
      <div class="form-group">
        <label class="form-label" for="studentNameInput">Nombre del alumno</label>
        <input id="studentNameInput" class="input" type="text" placeholder="Ej: María, Rubén, Nicolás…" maxlength="60" autocomplete="off" />
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" id="cancelBtn">Cancelar</button>
        <button class="btn btn-primary" id="confirmBtn">Añadir</button>
      </div>
    </div>
  `
  document.body.appendChild(backdrop)
  const input = backdrop.querySelector('#studentNameInput')
  const confirmBtn = backdrop.querySelector('#confirmBtn')
  const cancelBtn = backdrop.querySelector('#cancelBtn')

  setTimeout(() => input.focus(), 50)

  function close() { backdrop.remove() }

  async function confirm() {
    const name = input.value.trim()
    if (!name) { input.focus(); return }
    confirmBtn.disabled = true
    confirmBtn.innerHTML = '<div class="spinner"></div> Añadiendo…'
    await onConfirm(name)
    close()
  }

  confirmBtn.addEventListener('click', confirm)
  cancelBtn.addEventListener('click', close)
  input.addEventListener('keydown', e => { if (e.key === 'Enter') confirm() })
  backdrop.addEventListener('click', e => { if (e.target === backdrop) close() })
}

// ── Manage Subjects Modal ─────────────────────────────────────
import { getSubjects, saveSubjects } from '../supabase.js'
import { DEFAULT_SUBJECTS } from '../config.js'

function openSubjectsModal() {
  let subjects = getSubjects() || [...DEFAULT_SUBJECTS]

  const backdrop = document.createElement('div')
  backdrop.className = 'modal-backdrop'

  function renderModal() {
    backdrop.innerHTML = `
      <div class="modal" style="min-width:400px;">
        <h2 class="modal-title">⚙️ Gestionar asignaturas</h2>
        <p style="font-size:13px;color:var(--text-muted);margin-bottom:16px;">
          Añade o elimina las asignaturas que aparecerán en la ficha de cada alumno.
        </p>
        <div class="tag-list" id="subjectTagList">
          ${subjects.map((s, i) => `
            <div class="tag">
              <span>${s}</span>
              <button class="tag-remove" data-idx="${i}" title="Eliminar">×</button>
            </div>
          `).join('')}
        </div>
        <div style="display:flex;gap:8px;margin-top:14px;">
          <input id="newSubjectInput" class="input" placeholder="Nueva asignatura…" style="flex:1;" maxlength="50" />
          <button class="btn btn-secondary" id="addSubjectBtn">Añadir</button>
        </div>
        <div class="modal-footer">
          <button class="btn btn-ghost" id="cancelSubBtn">Cancelar</button>
          <button class="btn btn-primary" id="saveSubBtn">Guardar</button>
        </div>
      </div>
    `
    backdrop.querySelectorAll('.tag-remove').forEach(btn => {
      btn.addEventListener('click', () => {
        subjects.splice(parseInt(btn.dataset.idx), 1)
        renderModal()
      })
    })
    backdrop.querySelector('#addSubjectBtn').addEventListener('click', () => {
      const v = backdrop.querySelector('#newSubjectInput').value.trim()
      if (v && !subjects.includes(v)) { subjects.push(v); renderModal() }
    })
    backdrop.querySelector('#newSubjectInput').addEventListener('keydown', e => {
      if (e.key === 'Enter') backdrop.querySelector('#addSubjectBtn').click()
    })
    backdrop.querySelector('#cancelSubBtn').addEventListener('click', () => backdrop.remove())
    backdrop.querySelector('#saveSubBtn').addEventListener('click', () => {
      saveSubjects(subjects)
      backdrop.remove()
      showToast('Asignaturas guardadas ✓', 'success')
    })
    backdrop.addEventListener('click', e => { if (e.target === backdrop) backdrop.remove() })
  }

  renderModal()
  document.body.appendChild(backdrop)
}
