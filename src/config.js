// ─── Config resolution order ──────────────────────────────────────────────────
// 1. Vite env vars (from .env.local — never committed to git)
// 2. localStorage (entered by the user via the Settings modal in the UI)
// 3. Empty string (feature disabled)

export function getSupabaseUrl() {
  return import.meta.env.VITE_SUPABASE_URL || localStorage.getItem('cfg_supabase_url') || ''
}
export function getSupabaseKey() {
  return import.meta.env.VITE_SUPABASE_ANON_KEY || localStorage.getItem('cfg_supabase_key') || ''
}
export function getGeminiKey() {
  return import.meta.env.VITE_GEMINI_API_KEY || localStorage.getItem('cfg_gemini_key') || ''
}
export function getGroqKey() {
  return import.meta.env.VITE_GROQ_API_KEY || localStorage.getItem('cfg_groq_key') || ''
}

export function saveSettings({ supabaseUrl, supabaseKey, geminiKey, groqKey }) {
  if (supabaseUrl !== undefined) localStorage.setItem('cfg_supabase_url', supabaseUrl)
  if (supabaseKey !== undefined) localStorage.setItem('cfg_supabase_key', supabaseKey)
  if (geminiKey   !== undefined) localStorage.setItem('cfg_gemini_key',  geminiKey)
  if (groqKey     !== undefined) localStorage.setItem('cfg_groq_key',    groqKey)
}

// Default subjects list
export const DEFAULT_SUBJECTS = [
  'Lengua',
  'Valenciano',
  'Inglés',
  'Matemáticas',
  'Ciencias Naturales',
  'Ciencias Sociales',
  'Ed. Física',
  'Música',
]
