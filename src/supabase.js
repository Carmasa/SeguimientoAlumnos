import { createClient } from '@supabase/supabase-js'
import { getSupabaseUrl, getSupabaseKey } from './config.js'

// Create (or skip) the Supabase client based on available credentials
function makeClient() {
  const url = getSupabaseUrl()
  const key = getSupabaseKey()
  if (url && key && url !== 'YOUR_SUPABASE_URL') {
    return createClient(url, key)
  }
  return null
}

export let supabase = makeClient()
export let usingSupabase = !!supabase

// Call this after the user saves new credentials in the Settings modal
export function reinitSupabase() {
  supabase = makeClient()
  usingSupabase = !!supabase
}

// ─── LocalStorage fallback helpers ───────────────────────────────────────────
function lsGet(key, def = []) {
  try {
    const v = localStorage.getItem(key)
    return v ? JSON.parse(v) : def
  } catch {
    return def
  }
}
function lsSet(key, value) {
  localStorage.setItem(key, JSON.stringify(value))
}

// ─── Students ────────────────────────────────────────────────────────────────
export async function getStudents() {
  if (supabase) {
    const { data, error } = await supabase
      .from('students')
      .select('*')
      .order('name')
    if (error) throw error
    return data
  }
  return lsGet('students')
}

export async function addStudent(name) {
  const student = { id: crypto.randomUUID(), name: name.trim(), created_at: new Date().toISOString() }
  if (supabase) {
    const { data, error } = await supabase.from('students').insert(student).select().single()
    if (error) throw error
    return data
  }
  const students = lsGet('students')
  students.push(student)
  lsSet('students', students)
  return student
}

export async function deleteStudent(id) {
  if (supabase) {
    const { error } = await supabase.from('students').delete().eq('id', id)
    if (error) throw error
    return
  }
  const students = lsGet('students').filter(s => s.id !== id)
  lsSet('students', students)
  lsSet('records', lsGet('records').filter(r => r.student_id !== id))
}

// ─── Monthly Records ─────────────────────────────────────────────────────────
export async function getRecords(studentId, month, year) {
  const filter = { student_id: studentId, month, year }
  if (supabase) {
    const { data, error } = await supabase
      .from('monthly_records')
      .select('*')
      .match(filter)
    if (error) throw error
    return data
  }
  return lsGet('records').filter(
    r => r.student_id === studentId && r.month === month && r.year === year
  )
}

export async function upsertRecord(record) {
  if (supabase) {
    const { data, error } = await supabase
      .from('monthly_records')
      .upsert(record, { onConflict: 'student_id,month,year,subject' })
      .select()
      .single()
    if (error) throw error
    return data
  }
  const records = lsGet('records')
  const idx = records.findIndex(
    r =>
      r.student_id === record.student_id &&
      r.month === record.month &&
      r.year === record.year &&
      r.subject === record.subject
  )
  if (idx >= 0) {
    records[idx] = { ...records[idx], ...record }
  } else {
    records.push({ id: crypto.randomUUID(), ...record })
  }
  lsSet('records', records)
  return record
}

export async function getStudentMonthStatus(studentId, month, year) {
  const records = await getRecords(studentId, month, year)
  if (!records || records.length === 0) return 'pendiente'
  const filled = records.some(
    r => r.situation?.trim() || r.strengths?.trim() || r.improvements?.trim()
  )
  return filled ? 'completado' : 'pendiente'
}

// ─── Subjects ────────────────────────────────────────────────────────────────
export function getSubjects() {
  return lsGet('subjects', null)
}

export function saveSubjects(subjects) {
  lsSet('subjects', subjects)
}
