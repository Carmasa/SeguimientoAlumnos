import { getGeminiKey, getGroqKey } from '../config.js'

// ── Provider endpoints ────────────────────────────────────────────────────────
const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key='
const GROQ_ENDPOINT   = 'https://api.groq.com/openai/v1/chat/completions'
const GROQ_MODEL      = 'llama-3.3-70b-versatile'

export function renderAIAssistant(container, student, subjects) {
  function activeProvider() {
    if (getGroqKey())   return 'groq'
    if (getGeminiKey()) return 'gemini'
    return null
  }
  function isConfigured() { return !!activeProvider() }

  const panel = document.createElement('div')
  panel.className = 'ai-panel'

  panel.innerHTML = `
    <div class="ai-header">
      <div style="font-size:22px;">🤖</div>
      <div>
        <div class="ai-title">Asistente IA</div>
        <div class="ai-subtitle">Describe al alumno y rellenaré la ficha automáticamente</div>
      </div>
    </div>
    <div class="ai-messages" id="aiMessages">
      <div class="ai-msg assistant">
        <div class="ai-avatar">🤖</div>
        <div class="ai-msg-bubble">
          ¡Hola! Soy tu asistente para rellenar la ficha de <strong>${student.name}</strong>.<br><br>
          Cuéntame cómo va en las asignaturas y yo rellenaré los campos automáticamente. Por ejemplo:<br><br>
          <em>"Marta va muy bien en Lengua, es muy creativa pero debe mejorar la ortografía. En Matemáticas le cuesta mucho, aunque se esfuerza."</em>
          ${!isConfigured() ? `<br><br>⚙️ Pulsa <strong>⚙️</strong> en el navbar para configurar una API Key de IA.<br>
            <strong>Recomendado (gratis):</strong> <a href="https://console.groq.com/keys" target="_blank" style="color:var(--accent-light);">Groq</a> — 14.400 req/día gratis, sin tarjeta de crédito.` : ''}
        </div>
      </div>
    </div>
    <div class="ai-input-row">
      <textarea class="ai-input" id="aiInput"
        placeholder="${isConfigured() ? 'Describe la situación del alumno…' : 'Configura una API Key en ⚙️'}"
        ${!isConfigured() ? 'disabled' : ''}></textarea>
      <button class="btn btn-primary btn-icon" id="aiSendBtn" ${!isConfigured() ? 'disabled' : ''} title="Enviar">➤</button>
    </div>
  `

  container.appendChild(panel)

  const messagesEl = panel.querySelector('#aiMessages')
  const inputEl    = panel.querySelector('#aiInput')
  const sendBtn    = panel.querySelector('#aiSendBtn')

  function addMessage(role, html) {
    const msg = document.createElement('div')
    msg.className = `ai-msg ${role}`
    const avatar = role === 'user' ? '👨‍🏫' : '🤖'
    msg.innerHTML = `
      <div class="ai-avatar">${avatar}</div>
      <div class="ai-msg-bubble">${html}</div>
    `
    messagesEl.appendChild(msg)
    messagesEl.scrollTop = messagesEl.scrollHeight
    return msg
  }

  async function send() {
    const text = inputEl.value.trim()
    if (!text) return

    addMessage('user', escapeHtml(text))
    inputEl.value = ''
    sendBtn.disabled = true
    inputEl.disabled = true

    const thinkingMsg = addMessage('assistant', '<div class="spinner"></div>')

    try {
      const prompt = buildPrompt(student.name, subjects, text)
      const provider = activeProvider()
      let response

      if (provider === 'groq') {
        response = await callGroq(prompt)
      } else {
        response = await callGemini(prompt)
      }

      const parsed = parseAIResponse(response, subjects)
      thinkingMsg.querySelector('.ai-msg-bubble').innerHTML = formatAIResponse(parsed)

      if (window._fichaFillData) {
        window._fichaFillData(parsed)
      }
    } catch (err) {
      thinkingMsg.querySelector('.ai-msg-bubble').innerHTML = friendlyError(err.message)
    }

    sendBtn.disabled = false
    inputEl.disabled = false
    inputEl.focus()
  }

  sendBtn.addEventListener('click', send)
  inputEl.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
  })
}

// ── Prompt ────────────────────────────────────────────────────────────────────
function buildPrompt(studentName, subjects, description) {
  return `Eres un asistente para profesores de primaria/secundaria en España. El profesor te describirá en lenguaje natural cómo va el alumno "${studentName}" en diferentes asignaturas.

Tu tarea es extraer esa información y rellenar una ficha de seguimiento con los siguientes campos para cada asignatura:
- situation: situación de aprendizaje actual (1-2 frases claras y profesionales)
- strengths: puntos fuertes (1-2 frases)
- improvements: aspectos a mejorar (1-2 frases)

Las asignaturas disponibles son: ${subjects.join(', ')}

Solo rellena las asignaturas que el profesor mencione. Si no hay información para una asignatura, omítela.

Responde ÚNICAMENTE con un JSON válido, sin texto extra ni markdown. Formato:
{"Lengua":{"situation":"...","strengths":"...","improvements":"..."},"Matemáticas":{"situation":"...","strengths":"...","improvements":"..."}}

Descripción del profesor: "${description}"`
}

// ── Groq API (OpenAI-compatible) ──────────────────────────────────────────────
async function callGroq(prompt) {
  const res = await fetch(GROQ_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${getGroqKey()}`
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: 1500,
    })
  })
  if (!res.ok) {
    const err = await res.json()
    throw new Error(err.error?.message || `HTTP ${res.status}`)
  }
  const data = await res.json()
  return data.choices?.[0]?.message?.content || ''
}

// ── Gemini API ────────────────────────────────────────────────────────────────
async function callGemini(prompt) {
  const res = await fetch(`${GEMINI_ENDPOINT}${getGeminiKey()}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 1500 }
    })
  })
  if (!res.ok) {
    const err = await res.json()
    throw new Error(err.error?.message || `HTTP ${res.status}`)
  }
  const data = await res.json()
  return data.candidates?.[0]?.content?.parts?.[0]?.text || ''
}

// ── Parse & format ────────────────────────────────────────────────────────────
function parseAIResponse(text, subjects) {
  const clean = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
  // sometimes the model wraps in extra text; extract JSON object
  const match = clean.match(/\{[\s\S]*\}/)
  try {
    const parsed = JSON.parse(match ? match[0] : clean)
    const result = {}
    subjects.forEach(s => { if (parsed[s]) result[s] = parsed[s] })
    return result
  } catch {
    throw new Error('No se pudo interpretar la respuesta de la IA. Inténtalo de nuevo con una descripción más detallada.')
  }
}

function formatAIResponse(data) {
  const keys = Object.keys(data)
  if (keys.length === 0) return '⚠️ No encontré información sobre asignaturas. Intenta ser más específico mencionando el nombre de alguna asignatura.'

  let html = `✅ He rellenado los campos de <strong>${keys.length}</strong> asignatura${keys.length !== 1 ? 's' : ''}:<br><br>`
  keys.forEach(subject => {
    html += `<strong>${subject}</strong><br>`
    const d = data[subject]
    if (d.situation)    html += `📌 ${escapeHtml(d.situation)}<br>`
    if (d.strengths)    html += `⭐ ${escapeHtml(d.strengths)}<br>`
    if (d.improvements) html += `📈 ${escapeHtml(d.improvements)}<br>`
    html += '<br>'
  })
  html += '<em style="font-size:11px;color:var(--text-muted);">Revisa los campos y ajusta si es necesario.</em>'
  return html
}

function friendlyError(msg = '') {
  if (msg.includes('quota') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('rate_limit_exceeded')) {
    const retryMatch = msg.match(/try again in ([\d.]+)s/)
    const wait = retryMatch ? ` Prueba en ${Math.ceil(parseFloat(retryMatch[1]))} segundos.` : ''
    return `⏳ <strong>Límite de peticiones alcanzado.</strong>${wait}<br><br>
      El plan gratuito tiene un límite por minuto. Espera unos segundos e inténtalo de nuevo.`
  }
  if (msg.includes('invalid_api_key') || msg.includes('API_KEY_INVALID') || msg.includes('401') || msg.includes('403')) {
    return `🔑 <strong>API Key no válida.</strong><br><br>
      Ve a ⚙️ Configuración y comprueba que has pegado la clave correctamente.`
  }
  return `❌ ${escapeHtml(msg)}`
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
