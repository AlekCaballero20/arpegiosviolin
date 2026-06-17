'use strict';

/* =========================================================
   DATOS — única fuente de verdad
   pcs: clases de altura (0=Do … 11=Si) para el audio (teoría, fiables)
   code: digitación cuerda-dedo de las hojas ('—' = por confirmar)
   ========================================================= */
const ARPEGIOS = {
  mayores: [
    { name: 'La mayor',  notes: 'La – Do♯ – Mi',        pcs: [9, 1, 4],  code: ['20', '22', '10'] },
    { name: 'Re mayor',  notes: 'Re – Fa♯ – La',        pcs: [2, 6, 9],  code: ['30', '32', '20'] },
    { name: 'Sol mayor', notes: 'Sol – Si – Re',        pcs: [7, 11, 2], code: ['40', '42', '30'] },
    { name: 'Do mayor',  notes: 'Do – Mi – Sol',        pcs: [0, 4, 7],  code: ['43', '31', '33'] },
    { name: 'Mi mayor',  notes: 'Mi – Sol♯ – Si',       pcs: [4, 8, 11], code: ['31', '−34', '21'] },
    { name: 'Si mayor',  notes: 'Si – Re♯ – Fa♯',       pcs: [11, 3, 6], code: ['42', '−31', '32'] },
    { name: 'Fa♯ mayor', notes: 'Fa♯ – La♯ – Do♯',      pcs: [6, 10, 1], code: ['32', '−21', '22'] },
    { name: 'Do♯ mayor', notes: 'Do♯ – Mi♯(Fa) – Sol♯', pcs: [1, 5, 8],  code: ['+43', '−32', '+43'] },
    { name: 'Sol♯ mayor',notes: 'Sol♯ – Si♯(Do) – Re♯', pcs: [8, 0, 3],  code: ['−41', '43', '−31'] },
    { name: 'Re♯ mayor', notes: 'Re♯ – Fa𝄪(Sol) – La♯', pcs: [3, 7, 10], code: ['31', '33', '21'] },
    { name: 'Fa mayor',  notes: 'Fa – La – Do',         pcs: [5, 9, 0],  code: ['−32', '20', '−22'] },
  ],
  menores: [
    { name: 'La menor',  notes: 'La – Do – Mi',     pcs: [9, 0, 4],  code: ['20', '−22', '10'] },
    { name: 'Re menor',  notes: 'Re – Fa – La',     pcs: [2, 5, 9],  code: ['30', '−32', '20'] },
    { name: 'Sol menor', notes: 'Sol – Si♭ – Re',   pcs: [7, 10, 2], code: ['40', '−42', '30'] },
    { name: 'Do menor',  notes: 'Do – Mi♭ – Sol',   pcs: [0, 3, 7],  code: ['43', '−31', '33'] },
    { name: 'Mi menor',  notes: 'Mi – Sol – Si',    pcs: [4, 7, 11], code: ['31', '33', '21'] },
    { name: 'Si menor',  notes: 'Si – Re – Fa♯',    pcs: [11, 2, 6], code: ['42', '30', '32'] },
    // Completadas para emparejar con las mayores (notas por teoría; digitación por confirmar)
    { name: 'Fa♯ menor', notes: 'Fa♯ – La – Do♯',   pcs: [6, 9, 1],  code: ['32', '20', '22'] },
    { name: 'Do♯ menor', notes: 'Do♯ – Mi – Sol♯',  pcs: [1, 4, 8],  code: ['22', '10', '—'] },
    { name: 'Sol♯ menor',notes: 'Sol♯ – Si – Re♯',  pcs: [8, 11, 3], code: ['—', '42', '—'] },
    { name: 'Re♯ menor', notes: 'Re♯ – Fa♯ – La♯',  pcs: [3, 6, 10], code: ['31', '32', '21'] },
    { name: 'Fa menor',  notes: 'Fa – La♭ – Do',    pcs: [5, 8, 0],  code: ['−32', '—', '−22'] },
  ],
};

/* =========================================================
   AUDIO — Web Audio API (sin librerías externas)
   ========================================================= */
let audioCtx = null;
const ac = () => (audioCtx ||= new (window.AudioContext || window.webkitAudioContext)());

function midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

// Convierte clases de altura en frecuencias ascendentes (octava base 4)
function pcsToFreqs(pcs) {
  let prev = -Infinity;
  return pcs.map(pc => {
    let midi = 60 + pc;               // octava 4
    while (midi <= prev) midi += 12;  // forzar arpegio ascendente
    prev = midi;
    return midiToFreq(midi);
  });
}

// Una nota tipo "violín" suave (dos osciladores + envolvente)
function playNote(freq, start, dur = 0.55, gain = 0.22) {
  const ctx = ac();
  const g = ctx.createGain();
  g.connect(ctx.destination);
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(gain, start + 0.04);
  g.gain.setValueAtTime(gain, start + dur - 0.12);
  g.gain.linearRampToValueAtTime(0, start + dur);

  [{ type: 'sawtooth', d: 0 }, { type: 'triangle', d: 0.6 }].forEach(o => {
    const osc = ctx.createOscillator();
    osc.type = o.type;
    osc.frequency.value = freq;
    const og = ctx.createGain();
    og.gain.value = o.d ? o.d : 1;
    osc.connect(og).connect(g);
    osc.start(start);
    osc.stop(start + dur);
  });
}

function playArpeggio(pcs, step = 0.42) {
  const ctx = ac();
  if (ctx.state === 'suspended') ctx.resume();
  const t0 = ctx.currentTime + 0.05;
  pcsToFreqs(pcs).forEach((f, i) => playNote(f, t0 + i * step));
}

/* =========================================================
   RENDER de tablas
   ========================================================= */
function renderTable(tipo) {
  const degrees = tipo === 'mayores' ? ['1', '3', '5'] : ['1', '♭3', '5'];
  let html = '';

  ARPEGIOS[tipo].forEach((a, idx) => {
    const notes = a.notes.split('–').map(n => n.trim());
    const chips = notes.map((n, i) =>
      `<span class="note-chip note-${i}"><b>${degrees[i] || ''}</b>${n}</span>`
    ).join('');
    const codes = a.code.map(c =>
      `<span class="code-badge${c === '—' ? ' is-empty' : ''}">${c}</span>`
    ).join('');

    html += `<article class="arp-card" data-name="${a.name.toLowerCase()}">
      <header class="arp-head">
        <h3 class="arp-name">${a.name}</h3>
        <button class="play-btn" data-tipo="${tipo}" data-idx="${idx}" aria-label="Escuchar ${a.name}">
          <span class="play-ico">▶</span>
        </button>
      </header>
      <div class="arp-notes">${chips}</div>
      <div class="arp-code"><span class="arp-code-label">cuerda-dedo</span>${codes}</div>
    </article>`;
  });

  document.getElementById('table-' + tipo).innerHTML = html;
}

['mayores', 'menores'].forEach(renderTable);

// Delegación de eventos para play
document.querySelectorAll('.arp-grid').forEach(grid => {
  grid.addEventListener('click', e => {
    const btn = e.target.closest('.play-btn');
    if (!btn) return;
    const { tipo, idx } = btn.dataset;
    playArpeggio(ARPEGIOS[tipo][idx].pcs);
    btn.closest('.arp-card').classList.remove('pulse');
    void btn.offsetWidth;
    btn.closest('.arp-card').classList.add('pulse');
  });
});

/* =========================================================
   TABS
   ========================================================= */
const tabs = document.querySelectorAll('.tab');
const panels = {
  mayores: document.getElementById('panel-mayores'),
  menores: document.getElementById('panel-menores'),
};
tabs.forEach(btn => {
  btn.addEventListener('click', () => {
    tabs.forEach(b => { b.classList.remove('is-active'); b.setAttribute('aria-selected', 'false'); });
    btn.classList.add('is-active');
    btn.setAttribute('aria-selected', 'true');
    Object.values(panels).forEach(p => p.classList.remove('is-active'));
    panels[btn.dataset.tab]?.classList.add('is-active');
    applyFilter();
  });
});

/* =========================================================
   BUSCADOR / FILTRO
   ========================================================= */
const search = document.getElementById('search');
const searchCount = document.getElementById('search-count');
function applyFilter() {
  const q = search.value.trim().toLowerCase();
  const activePanel = document.querySelector('.panel.is-active');
  let visible = 0;
  activePanel.querySelectorAll('[data-name]').forEach(el => {
    const match = el.dataset.name.includes(q);
    el.hidden = !match;
    if (match) visible++;
  });
  searchCount.textContent = q ? `${visible} resultado(s)` : '';
}
search.addEventListener('input', applyFilter);

/* =========================================================
   QUIZ DE OÍDO
   ========================================================= */
const quizPlay = document.getElementById('quiz-play');
const quizReplay = document.getElementById('quiz-replay');
const quizAnswers = document.querySelectorAll('.quiz-ans[data-q]');
const quizFeedback = document.getElementById('quiz-feedback');
const quizHits = document.getElementById('quiz-hits');
const quizTotal = document.getElementById('quiz-total');
let quizCurrent = null, quizHitCount = 0, quizTotalCount = 0, quizAnswered = false;

function newQuiz() {
  const tipo = Math.random() < 0.5 ? 'mayores' : 'menores';
  const list = ARPEGIOS[tipo];
  quizCurrent = { tipo, arp: list[Math.floor(Math.random() * list.length)] };
  quizAnswered = false;
  quizFeedback.textContent = '';
  quizFeedback.className = 'quiz-feedback';
  quizAnswers.forEach(b => { b.disabled = false; b.classList.remove('right', 'wrong'); });
  quizReplay.disabled = false;
  playArpeggio(quizCurrent.arp.pcs);
}

quizPlay.addEventListener('click', newQuiz);
quizReplay.addEventListener('click', () => quizCurrent && playArpeggio(quizCurrent.arp.pcs));

quizAnswers.forEach(btn => {
  btn.addEventListener('click', () => {
    if (!quizCurrent || quizAnswered) return;
    quizAnswered = true;
    quizTotalCount++;
    const correct = quizCurrent.tipo === 'mayores' ? 'mayor' : 'menor';
    const ok = btn.dataset.q === correct;
    if (ok) { quizHitCount++; btn.classList.add('right'); }
    else { btn.classList.add('wrong'); }
    quizFeedback.textContent = ok
      ? `✅ ¡Correcto! Era ${quizCurrent.arp.name}.`
      : `❌ Era ${quizCurrent.arp.name} (${correct}).`;
    quizFeedback.classList.add(ok ? 'good' : 'bad');
    quizHits.textContent = quizHitCount;
    quizTotal.textContent = quizTotalCount;
    quizAnswers.forEach(b => b.disabled = true);
  });
});

/* =========================================================
   TEMA CLARO / OSCURO (persistente)
   ========================================================= */
const themeToggle = document.getElementById('theme-toggle');
const root = document.documentElement;
const savedTheme = localStorage.getItem('theme') || 'dark';
root.setAttribute('data-theme', savedTheme);
themeToggle.textContent = savedTheme === 'dark' ? '☀️' : '🌙';
themeToggle.addEventListener('click', () => {
  const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  root.setAttribute('data-theme', next);
  localStorage.setItem('theme', next);
  themeToggle.textContent = next === 'dark' ? '☀️' : '🌙';
});
