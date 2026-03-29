import { getGeminiKey, getGroqKey, getSupabaseUrl, getSupabaseKey, saveSettings } from '../config.js'
import { reinitSupabase, usingSupabase } from '../supabase.js'
import { showToast } from '../main.js'

export function openSettingsModal() {
  const backdrop = document.createElement('div')
  backdrop.className = 'modal-backdrop'

  backdrop.innerHTML = `
    <div class="modal" style="min-width:440px;max-width:96vw;max-height:92vh;overflow-y:auto;">
      <h2 class="modal-title">⚙️ Configuración</h2>

      <div style="display:flex;flex-direction:column;gap:20px;">

        <!-- GROQ (recomendado) -->
        <div style="background:rgba(0,212,170,0.07);border:1px solid rgba(0,212,170,0.25);border-radius:var(--radius);padding:16px;">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
            <span style="font-size:18px;">⚡</span>
            <span style="font-weight:600;font-size:15px;">Asistente IA — Groq</span>
            <span class="badge badge-success" style="margin-left:auto;font-size:11px;">Recomendado · Gratis</span>
          </div>
          <p style="font-size:13px;color:var(--text-muted);margin-bottom:10px;">
            Usa el modelo <strong>Llama 3.3</strong>. Gratis sin tarjeta de crédito:
            14.400 peticiones/día, 30/minuto. Obtén tu clave en
            <a href="https://console.groq.com/keys" target="_blank" style="color:var(--accent2);">console.groq.com/keys</a>.
          </p>
          <div class="form-group">
            <label class="form-label" for="groqKeyInput">Groq API Key</label>
            <div style="position:relative;">
              <input id="groqKeyInput" class="input" type="password"
                placeholder="gsk_…"
                value="${getGroqKey()}"
                autocomplete="off" />
              <button class="toggle-vis-btn" data-target="groqKeyInput" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;color:var(--text-muted);cursor:pointer;font-size:16px;" title="Mostrar/ocultar">👁</button>
            </div>
          </div>
        </div>

        <!-- GEMINI (alternativa) -->
        <div>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
            <span style="font-size:18px;">🤖</span>
            <span style="font-weight:600;font-size:15px;">Asistente IA — Gemini</span>
            <span class="badge badge-warning" style="margin-left:auto;font-size:11px;">Alternativa</span>
          </div>
          <p style="font-size:13px;color:var(--text-muted);margin-bottom:10px;">
            Gemini 1.5 Flash de Google. Requiere crear la clave desde
            <a href="https://aistudio.google.com" target="_blank" style="color:var(--accent-light);">aistudio.google.com</a>
            (puede tener cuota limitada según la región).
            <br><em style="font-size:11px;">Si configuras las dos, se usa Groq primero.</em>
          </p>
          <div class="form-group">
            <label class="form-label" for="geminiKeyInput">Gemini API Key</label>
            <div style="position:relative;">
              <input id="geminiKeyInput" class="input" type="password"
                placeholder="AIza…"
                value="${getGeminiKey()}"
                autocomplete="off" />
              <button class="toggle-vis-btn" data-target="geminiKeyInput" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;color:var(--text-muted);cursor:pointer;font-size:16px;" title="Mostrar/ocultar">👁</button>
            </div>
          </div>
        </div>

        <hr style="border-color:var(--border);" />

        <!-- Supabase -->
        <div>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
            <span style="font-size:18px;">🗄️</span>
            <span style="font-weight:600;font-size:15px;">Base de datos — Supabase</span>
            <span class="badge ${usingSupabase ? 'badge-success' : 'badge-warning'}" style="margin-left:auto;font-size:11px;">
              ${usingSupabase ? '✓ Conectado' : 'No configurado'}
            </span>
          </div>
          <p style="font-size:13px;color:var(--text-muted);margin-bottom:10px;">
            <strong>Opcional.</strong> Sin Supabase los datos se guardan solo en este navegador.
            Necesario para acceder desde otros dispositivos. Crea un proyecto gratis en
            <a href="https://supabase.com" target="_blank" style="color:var(--accent-light);">supabase.com</a>.
          </p>
          <div class="form-group" style="margin-bottom:10px;">
            <label class="form-label" for="supabaseUrlInput">URL del proyecto</label>
            <input id="supabaseUrlInput" class="input" type="text"
              placeholder="https://xxxx.supabase.co"
              value="${getSupabaseUrl() !== 'YOUR_SUPABASE_URL' ? getSupabaseUrl() : ''}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="supabaseKeyInput">Anon Key</label>
            <div style="position:relative;">
              <input id="supabaseKeyInput" class="input" type="password"
                placeholder="eyJhbGci…"
                value="${getSupabaseKey() !== 'YOUR_SUPABASE_ANON_KEY' ? getSupabaseKey() : ''}"
                autocomplete="off" />
              <button class="toggle-vis-btn" data-target="supabaseKeyInput" style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;color:var(--text-muted);cursor:pointer;font-size:16px;" title="Mostrar/ocultar">👁</button>
            </div>
          </div>
        </div>

        <!-- Info -->
        <div style="background:rgba(108,99,255,0.08);border:1px solid rgba(108,99,255,0.25);border-radius:var(--radius-sm);padding:12px 14px;font-size:12px;color:var(--text-muted);">
          🔒 Tus claves se guardan <strong>únicamente en el almacenamiento local de tu navegador</strong>.
          No se envían a ningún servidor de esta app ni se incluyen en el código fuente.
        </div>
      </div>

      <div class="modal-footer">
        <button class="btn btn-ghost" id="cancelSettingsBtn">Cancelar</button>
        <button class="btn btn-primary" id="saveSettingsBtn">💾 Guardar</button>
      </div>
    </div>
  `

  document.body.appendChild(backdrop)

  // Toggle password visibility for all fields
  backdrop.querySelectorAll('.toggle-vis-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = backdrop.querySelector(`#${btn.dataset.target}`)
      if (input) input.type = input.type === 'password' ? 'text' : 'password'
    })
  })

  function close() { backdrop.remove() }

  backdrop.querySelector('#cancelSettingsBtn').addEventListener('click', close)
  backdrop.addEventListener('click', e => { if (e.target === backdrop) close() })

  backdrop.querySelector('#saveSettingsBtn').addEventListener('click', () => {
    const groqKey      = backdrop.querySelector('#groqKeyInput').value.trim()
    const geminiKey    = backdrop.querySelector('#geminiKeyInput').value.trim()
    const supabaseUrl  = backdrop.querySelector('#supabaseUrlInput').value.trim()
    const supabaseKey  = backdrop.querySelector('#supabaseKeyInput').value.trim()

    saveSettings({ groqKey, geminiKey, supabaseUrl, supabaseKey })
    reinitSupabase()
    close()
    showToast('Configuración guardada ✓', 'success')
    setTimeout(() => window.dispatchEvent(new HashChangeEvent('hashchange')), 300)
  })
}
