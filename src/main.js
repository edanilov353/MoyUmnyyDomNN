import './style.css'

const FORMSPREE_URL = 'https://formspree.io/f/moeqarky' // <-- сюда свой реальный URL

/* =========================
   helper: POST JSON (Formspree)
========================= */
async function postJSON(url, data) {
  const r = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify(data),
  })

  // Formspree обычно возвращает JSON, но на всякий случай страхуемся
  const j = await r.json().catch(() => null)

  if (!r.ok) {
    const msg =
      (j && j.errors && j.errors[0] && j.errors[0].message) ||
      (j && j.error) ||
      `Request failed: ${r.status}`
    throw new Error(msg)
  }

  // если Formspree вернул errors при 200 (редко) — тоже считаем ошибкой
  if (j && j.errors && j.errors.length) {
    throw new Error(j.errors[0].message || 'Form error')
  }

  return j || { ok: true }
}

/* =========================
   FAQ accordion (один открыт)
========================= */
const accButtons = document.querySelectorAll('[data-acc-btn]')

function closeAllAcc(exceptBtn = null) {
  accButtons.forEach((btn) => {
    if (btn === exceptBtn) return
    btn.setAttribute('aria-expanded', 'false')
    const panel = btn.parentElement.querySelector('[data-acc-panel]')
    if (panel) panel.style.maxHeight = '0px'
    const icon = btn.querySelector('.accordion-icon')
    if (icon) icon.classList.remove('is-open')
  })
}

accButtons.forEach((btn) => {
  const panel = btn.parentElement.querySelector('[data-acc-panel]')
  if (panel) panel.style.maxHeight = '0px'

  btn.addEventListener('click', () => {
    const isOpen = btn.getAttribute('aria-expanded') === 'true'
    closeAllAcc(btn)

    if (!isOpen) {
      btn.setAttribute('aria-expanded', 'true')
      if (panel) panel.style.maxHeight = panel.scrollHeight + 'px'
      btn.querySelector('.accordion-icon')?.classList.add('is-open')
    } else {
      btn.setAttribute('aria-expanded', 'false')
      if (panel) panel.style.maxHeight = '0px'
      btn.querySelector('.accordion-icon')?.classList.remove('is-open')
    }
  })
})

window.addEventListener('resize', () => {
  accButtons.forEach((btn) => {
    if (btn.getAttribute('aria-expanded') !== 'true') return
    const panel = btn.parentElement.querySelector('[data-acc-panel]')
    if (panel) panel.style.maxHeight = panel.scrollHeight + 'px'
  })
})

/* =========================
   FINAL form -> Formspree
   (кнопка disabled если нет телефона или галочки)
========================= */
const leadForm = document.querySelector('[data-lead-form]')
const leadSuccess = document.querySelector('[data-lead-success]')

if (leadForm) {
  const phoneInput = leadForm.querySelector('input[name="phone"]')
  const agree = leadForm.querySelector('input[name="agree"]')
  const submitBtn = leadForm.querySelector('button[type="submit"]')

  const syncLeadBtn = () => {
    const phoneOk = (phoneInput?.value || '').trim().length >= 6
    const agreeOk = !!agree?.checked
    if (submitBtn) submitBtn.disabled = !(phoneOk && agreeOk)
  }

  phoneInput?.addEventListener('input', syncLeadBtn)
  agree?.addEventListener('change', syncLeadBtn)
  syncLeadBtn()

  leadForm.addEventListener('submit', async (e) => {
    e.preventDefault()
    syncLeadBtn()
    if (submitBtn?.disabled) return

    try {
      submitBtn.disabled = true

      await postJSON(FORMSPREE_URL, {
        type: 'consultation',
        phone: phoneInput.value.trim(),
        source: 'final-block'
      })

      if (leadSuccess) leadSuccess.hidden = false
      leadForm.reset()
    } catch (err) {
      alert('Не удалось отправить. Попробуйте ещё раз или позвоните.')
    } finally {
      syncLeadBtn()
    }
  })
}

/* =========================
   Calc modal (5 steps) -> Formspree
========================= */
const modal = document.getElementById('calcModal')
const openBtns = document.querySelectorAll('[data-open-calc]')
const closeBtns = document.querySelectorAll('[data-close-calc]')
const steps = modal ? modal.querySelectorAll('.wizard[data-step]') : []
const stepNow = modal ? modal.querySelector('[data-step-now]') : null

let currentStep = 1
const calcData = {
  area: null,
  repair: null,
  alice: null,
  control: [],
  name: '',
  phone: ''
}

function showStep(n) {
  currentStep = n
  if (stepNow) stepNow.textContent = String(n)

  steps.forEach((s) => {
    const sn = Number(s.getAttribute('data-step'))
    s.hidden = sn !== n
  })

  syncStepButtons()
}

function openModal() {
  if (!modal) return
  modal.hidden = false
  document.body.style.overflow = 'hidden'
  showStep(1)
}

function closeModal() {
  if (!modal) return
  modal.hidden = true
  document.body.style.overflow = ''
}

openBtns.forEach((b) => b.addEventListener('click', openModal))
closeBtns.forEach((b) => b.addEventListener('click', closeModal))
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modal && !modal.hidden) closeModal()
})

function syncStepButtons() {
  if (!modal) return
  const stepEl = modal.querySelector(`.wizard[data-step="${currentStep}"]`)
  if (!stepEl) return

  const nextBtn = stepEl.querySelector('[data-next]')
  const submitBtn = stepEl.querySelector('[data-submit]')

  if (nextBtn) {
    let ok = false
    if (currentStep === 1) ok = !!calcData.area
    if (currentStep === 2) ok = !!calcData.repair
    if (currentStep === 3) ok = !!calcData.alice
    if (currentStep === 4) ok = Array.isArray(calcData.control) && calcData.control.length > 0
    nextBtn.disabled = !ok
  }

  if (submitBtn) {
    const step5 = modal.querySelector('.wizard[data-step="5"]')
    const agree = step5?.querySelector('input[name="agree"]')
    const nameOk = (calcData.name || '').trim().length >= 2
    const phoneOk = (calcData.phone || '').trim().length >= 6
    const agreeOk = !!agree?.checked
    submitBtn.disabled = !(nameOk && phoneOk && agreeOk)
  }
}

if (modal) {
  modal.addEventListener('change', (e) => {
    const t = e.target
    if (!t) return

    if (t.name === 'area') calcData.area = t.value
    if (t.name === 'repair') calcData.repair = t.value
    if (t.name === 'alice') calcData.alice = t.value

    if (t.name === 'control') {
      calcData.control = Array.from(modal.querySelectorAll('input[name="control"]:checked')).map(x => x.value)
    }

    syncStepButtons()
  })

  modal.addEventListener('input', (e) => {
    const t = e.target
    if (!t) return
    if (currentStep !== 5) return

    if (t.name === 'name') calcData.name = t.value
    if (t.name === 'phone') calcData.phone = t.value

    syncStepButtons()
  })

  modal.addEventListener('click', (e) => {
    const btn = e.target.closest('button')
    if (!btn) return

    if (btn.hasAttribute('data-prev')) showStep(Math.max(1, currentStep - 1))
    if (btn.hasAttribute('data-next')) {
      if (btn.disabled) return
      showStep(Math.min(5, currentStep + 1))
    }
  })

  const calcForm = modal.querySelector('[data-calc-form]')
  const calcSuccess = modal.querySelector('[data-calc-success]')

  calcForm?.addEventListener('submit', async (e) => {
    e.preventDefault()
    syncStepButtons()

    const submitBtn = calcForm.querySelector('[data-submit]')
    if (submitBtn?.disabled) return

    try {
      submitBtn.disabled = true

      await postJSON(FORMSPREE_URL, {
        type: 'calc',
        name: calcData.name.trim(),
        phone: calcData.phone.trim(),
        area: calcData.area,
        repair: calcData.repair,
        alice: calcData.alice,
        control: calcData.control,
        source: 'calc-modal'
      })

      if (calcSuccess) calcSuccess.hidden = false
      calcForm.reset()

      calcData.area = null
      calcData.repair = null
      calcData.alice = null
      calcData.control = []
      calcData.name = ''
      calcData.phone = ''
    } catch (err) {
      alert('Не удалось отправить. Попробуйте ещё раз или позвоните.')
    } finally {
      syncStepButtons()
    }
  })
}