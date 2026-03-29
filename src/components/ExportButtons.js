import { getRecords, getSubjects } from '../supabase.js'
import { DEFAULT_SUBJECTS } from '../config.js'
import { showToast } from '../main.js'
import * as XLSX from 'xlsx'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

const MONTHS = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']

export function renderExportButtons(container, getStudents, month, year, single = false) {
  const xlsxBtn = document.createElement('button')
  xlsxBtn.className = 'btn btn-success btn-sm'
  xlsxBtn.innerHTML = '📊 Exportar Excel'
  xlsxBtn.id = 'exportXlsxBtn'

  const pdfBtn = document.createElement('button')
  pdfBtn.className = 'btn btn-secondary btn-sm'
  pdfBtn.innerHTML = '📄 Exportar PDF'
  pdfBtn.id = 'exportPdfBtn'

  container.appendChild(xlsxBtn)
  container.appendChild(pdfBtn)

  xlsxBtn.addEventListener('click', () => exportExcel(getStudents(), month, year))
  pdfBtn.addEventListener('click', () => exportPDF(getStudents(), month, year))
}

async function loadAllRecords(students, month, year) {
  const subjects = getSubjects() || [...DEFAULT_SUBJECTS]
  const allData = []
  for (const student of students) {
    const records = await getRecords(student.id, month, year)
    const recordMap = {}
    records.forEach(r => { recordMap[r.subject] = r })
    allData.push({ student, records: recordMap, subjects })
  }
  return allData
}

// ── Excel export ───────────────────────────────────────────────
async function exportExcel(students, month, year) {
  if (!students || students.length === 0) { showToast('Selecciona al menos un alumno', 'warning'); return }
  showToast('Generando Excel…', 'info')

  const wb = XLSX.utils.book_new()
  const allData = await loadAllRecords(students, month, year)
  const monthName = MONTHS[month - 1]

  allData.forEach(({ student, records, subjects }) => {
    const rows = [
      [`Ficha de seguimiento: ${student.name}`],
      [`Período: ${monthName} ${year}`],
      [],
      ['Asignatura', 'Situación de aprendizaje actual', 'Puntos fuertes', 'Aspectos a mejorar'],
    ]
    subjects.forEach(subject => {
      const r = records[subject] || {}
      rows.push([subject, r.situation || '', r.strengths || '', r.improvements || ''])
    })

    const ws = XLSX.utils.aoa_to_sheet(rows)
    // Column widths
    ws['!cols'] = [{ wch: 22 }, { wch: 40 }, { wch: 35 }, { wch: 35 }]
    // Merge title cell
    ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 3 } }]

    const sheetName = student.name.slice(0, 31)
    XLSX.utils.book_append_sheet(wb, ws, sheetName)
  })

  const filename = `Seguimiento_${monthName}_${year}.xlsx`
  XLSX.writeFile(wb, filename)
  showToast(`Excel descargado: ${filename}`, 'success')
}

// ── PDF export ─────────────────────────────────────────────────
async function exportPDF(students, month, year) {
  if (!students || students.length === 0) { showToast('Selecciona al menos un alumno', 'warning'); return }
  showToast('Generando PDF…', 'info')

  const allData = await loadAllRecords(students, month, year)
  const monthName = MONTHS[month - 1]
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })

  allData.forEach(({ student, records, subjects }, idx) => {
    if (idx > 0) doc.addPage()

    // Header
    doc.setFillColor(13, 15, 26)
    doc.rect(0, 0, 297, 297, 'F')

    doc.setTextColor(108, 99, 255)
    doc.setFontSize(18)
    doc.setFont('helvetica', 'bold')
    doc.text(`Ficha de seguimiento: ${student.name}`, 14, 18)

    doc.setTextColor(136, 146, 176)
    doc.setFontSize(11)
    doc.setFont('helvetica', 'normal')
    doc.text(`Período: ${monthName} ${year}`, 14, 26)

    // Table
    const tableData = subjects.map(subject => {
      const r = records[subject] || {}
      return [subject, r.situation || '—', r.strengths || '—', r.improvements || '—']
    })

    autoTable(doc, {
      startY: 32,
      head: [['Asignatura', 'Situación de aprendizaje actual', 'Puntos fuertes', 'Aspectos a mejorar']],
      body: tableData,
      theme: 'grid',
      styles: {
        fontSize: 9,
        cellPadding: 4,
        fillColor: [19, 22, 39],
        textColor: [232, 234, 246],
        lineColor: [37, 45, 74],
        lineWidth: 0.3,
      },
      headStyles: {
        fillColor: [26, 31, 54],
        textColor: [200, 200, 230],
        fontStyle: 'bold',
        fontSize: 9,
      },
      alternateRowStyles: { fillColor: [22, 26, 46] },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 40 },
        1: { cellWidth: 75 },
        2: { cellWidth: 75 },
        3: { cellWidth: 75 },
      },
    })
  })

  const filename = `Seguimiento_${monthName}_${year}.pdf`
  doc.save(filename)
  showToast(`PDF descargado: ${filename}`, 'success')
}
