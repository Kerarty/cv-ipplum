/* ============================================================================
   rtpview.js — секция 02. UI поверх RTP: кнопки, метрики, график сходимости.
   ========================================================================== */

const RTPView = (function () {
  let root = null;
  let canvas = null, ctx = null;
  let els = {};
  let running = false;
  let lastResult = null;
  let curve = [];

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  function build(container) {
    root = container;
    const m = C.math;

    // ── Спецификация модели ──
    const spec = el('div', 'panel spec');
    spec.appendChild(el('div', 'panel__bar', `
      <span class="panel__label">${m.model.title}</span>
      <span class="panel__tag">5 × 3 · 9 LINES</span>
    `));
    const specBody = el('div', 'spec__body');
    for (const [k, v] of m.model.rows) {
      specBody.appendChild(el('div', 'spec__row',
        `<span class="spec__k">${k}</span><span class="spec__v">${v}</span>`));
    }
    spec.appendChild(specBody);
    container.appendChild(spec);

    // ── Панель управления ──
    const ctrl = el('div', 'panel ctrl');
    ctrl.appendChild(el('div', 'panel__bar', `<span class="panel__label">ПРОГОН</span>`));

    const ctrlBody = el('div', 'ctrl__body');

    // Пресеты выборки
    const rowSpins = el('div', 'ctrl__row');
    rowSpins.appendChild(el('span', 'ctrl__label', m.controls.spinsLabel));
    const presetWrap = el('div', 'ctrl__presets');
    for (const p of m.presets) {
      const b = el('button', 'chip', p >= 1000000 ? '1 000 000' : p.toLocaleString('ru-RU').replace(/,/g, ' '));
      b.type = 'button';
      b.dataset.spins = String(p);
      if (p === 100000) b.classList.add('is-on');
      presetWrap.appendChild(b);
    }
    rowSpins.appendChild(presetWrap);
    ctrlBody.appendChild(rowSpins);

    // Сид
    const rowSeed = el('div', 'ctrl__row');
    rowSeed.appendChild(el('span', 'ctrl__label', m.controls.seedLabel));
    const seedInput = el('input', 'ctrl__input');
    seedInput.type = 'number';
    seedInput.value = '20260107';
    seedInput.setAttribute('aria-label', 'Сид генератора');
    rowSeed.appendChild(seedInput);
    ctrlBody.appendChild(rowSeed);

    // Кнопки
    const rowBtns = el('div', 'ctrl__row ctrl__row--btns');
    const runBtn = el('button', 'btn btn--solid', m.controls.runLabel);
    runBtn.type = 'button';
    const resetBtn = el('button', 'btn btn--ghost', m.controls.resetLabel);
    resetBtn.type = 'button';
    rowBtns.appendChild(runBtn);
    rowBtns.appendChild(resetBtn);
    ctrlBody.appendChild(rowBtns);

    // Прогресс
    const prog = el('div', 'ctrl__prog');
    const progBar = el('div', 'ctrl__progbar');
    const progFill = el('div', 'ctrl__progfill');
    progBar.appendChild(progFill);
    prog.appendChild(progBar);
    ctrlBody.appendChild(prog);

    // Вердикт
    const verdict = el('div', 'verdict');
    verdict.innerHTML = `
      <div class="verdict__row">
        <span class="verdict__dot"></span>
        <span class="verdict__text">${m.verdict.tolerance}</span>
      </div>
      <div class="verdict__note">${m.verdict.note}</div>
    `;
    ctrlBody.appendChild(verdict);

    ctrl.appendChild(ctrlBody);
    container.appendChild(ctrl);

    // ── Метрики ──
    const metrics = el('div', 'metrics');
    const metricDefs = [
      ['rtp', m.metrics.rtp, '—'],
      ['ci', m.metrics.ci, '—'],
      ['hit', m.metrics.hit, '—'],
      ['sigma', m.metrics.sigma, '—'],
      ['max', m.metrics.max, '—'],
      ['bonus', m.metrics.bonus, '—'],
    ];
    for (const [key, label, val] of metricDefs) {
      const cell = el('div', 'metric');
      cell.innerHTML = `
        <div class="metric__label">${label}</div>
        <div class="metric__value" data-m="${key}">${val}</div>
      `;
      metrics.appendChild(cell);
      els[key] = cell.querySelector('.metric__value');
    }
    container.appendChild(metrics);

    // ── График сходимости ──
    const chart = el('div', 'panel chart');
    chart.appendChild(el('div', 'panel__bar', `
      <span class="panel__label">СХОДИМОСТЬ</span>
      <span class="panel__tag">RTP ОТ ЧИСЛА СПИНОВ</span>
    `));
    const chartBody = el('div', 'chart__body');
    canvas = document.createElement('canvas');
    canvas.className = 'chart__canvas';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'График сходимости RTP к целевому значению');
    chartBody.appendChild(canvas);
    chart.appendChild(chartBody);
    container.appendChild(chart);

    ctx = canvas.getContext('2d');

    // ── Таблица выплат ──
    const pay = el('div', 'panel paytable');
    pay.appendChild(el('div', 'panel__bar', `
      <span class="panel__label">${m.paytable.title}</span>
      <span class="panel__tag">× BET LINE</span>
    `));
    const payBody = el('div', 'paytable__body');
    const t = el('table', 'tbl');
    const thead = el('thead');
    thead.innerHTML = '<tr>' + m.paytable.head.map(h => `<th>${h}</th>`).join('') + '</tr>';
    t.appendChild(thead);
    const tbody = el('tbody');
    for (const sym of ['S', 'B', 'A', 'K', 'Q', 'J', 'T']) {
      const row = document.createElement('tr');
      const cells = [RTP.SYMBOL_NAMES[sym] + ' · ' + sym,
        RTP.PAY[sym][3], RTP.PAY[sym][4], RTP.PAY[sym][5]];
      row.innerHTML = cells.map((c, i) => i === 0 ? `<td class="tbl__sym">${c}</td>` : `<td class="tbl__num">×${c}</td>`).join('');
      tbody.appendChild(row);
    }
    const wRow = document.createElement('tr');
    wRow.className = 'tbl__row--wild';
    wRow.innerHTML = `<td class="tbl__sym">${RTP.SYMBOL_NAMES.W} · W</td><td class="tbl__num">wild</td><td class="tbl__num">wild</td><td class="tbl__num">wild</td>`;
    tbody.appendChild(wRow);
    t.appendChild(tbody);
    payBody.appendChild(t);
    payBody.appendChild(el('p', 'paytable__note', m.paytable.note));
    pay.appendChild(payBody);
    container.appendChild(pay);

    // ── Объяснения ──
    const explain = el('div', 'explain');
    for (const e of m.explain) {
      const card = el('article', 'explain__card');
      card.innerHTML = `<h3 class="explain__t">${e.t}</h3><p class="explain__d">${e.d}</p>`;
      explain.appendChild(card);
    }
    container.appendChild(explain);

    // ── Подпись о происхождении модели ──
    container.appendChild(el('p', 'disclaimer', m.disclaimer));

    // ── Привязки ──
    let selectedSpins = 100000;

    presetWrap.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-spins]');
      if (!b || running) return;
      selectedSpins = Number(b.dataset.spins);
      presetWrap.querySelectorAll('.chip').forEach(c => c.classList.toggle('is-on', c === b));
    });

    runBtn.addEventListener('click', () => {
      if (running) return;
      run(selectedSpins, Number(seedInput.value) || 20260107);
    });

    resetBtn.addEventListener('click', () => {
      if (running) return;
      curve = [];
      lastResult = null;
      for (const k in els) els[k].textContent = '—';
      progFill.style.width = '0%';
      drawChart();
    });

    drawChart();
    return true;
  }

  function run(spins, seed) {
    running = true;
    curve = [];
    const runBtn = root.querySelector('.btn--solid');
    const resetBtn = root.querySelector('.btn--ghost');
    runBtn.disabled = true;
    resetBtn.disabled = true;
    runBtn.textContent = 'Идёт прогон…';

    const progFill = root.querySelector('.ctrl__progfill');

    RTP.simulate({
      spins, seed,
      onProgress: ({ done, spins: total, rtp }) => {
        progFill.style.width = Math.round((done / total) * 100) + '%';
        els.rtp.textContent = (rtp * 100).toFixed(2) + '%';
      },
      onDone: (res) => {
        lastResult = res;
        curve = res.curve;
        paintResult(res);
        running = false;
        runBtn.disabled = false;
        resetBtn.disabled = false;
        runBtn.textContent = C.math.controls.runLabel;
        progFill.style.width = '100%';
      },
    });
  }

  function paintResult(res) {
    const target = 0.96;
    const tol = 0.005;
    const inTolerance = Math.abs(res.rtp - target) <= tol;

    els.rtp.textContent = (res.rtp * 100).toFixed(2) + '%';
    els.ci.textContent = '± ' + (res.ci * 100).toFixed(2) + ' п.п.';
    els.hit.textContent = (res.hit * 100).toFixed(1) + '%';
    els.sigma.textContent = res.sigma.toFixed(2);
    els.max.textContent = Math.round(res.maxWin) + '×';
    els.bonus.textContent = (res.bonus * 100).toFixed(2) + '%';

    const verdict = root.querySelector('.verdict');
    verdict.classList.toggle('is-pass', inTolerance);
    verdict.classList.toggle('is-fail', !inTolerance);
    verdict.querySelector('.verdict__text').textContent =
      (inTolerance ? C.math.verdict.pass : C.math.verdict.fail) +
      ' · ' + (res.rtp * 100).toFixed(2) + '% при цели 96,00%';

    drawChart();
  }

  /* ── График: RTP по числу спинов + целевая линия + доверительный коридор ── */
  function drawChart() {
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const w = Math.max(rect.width, 240);
    const h = Math.max(rect.height, 120);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, w, h);

    const cs = getComputedStyle(document.documentElement);
    const cLine = cs.getPropertyValue('--line').trim();
    const cLine2 = cs.getPropertyValue('--line-2').trim();
    const cText3 = cs.getPropertyValue('--text-3').trim();
    const cText2 = cs.getPropertyValue('--text-2').trim();
    const cText = cs.getPropertyValue('--text').trim();
    const cInk = cs.getPropertyValue('--ink-2').trim();
    const cSeal = cs.getPropertyValue('--seal').trim();
    const mono = cs.getPropertyValue('--font-mono').trim();

    const padL = 46, padR = 14, padT = 14, padB = 26;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    // Диапазон Y: вокруг цели
    const yMin = 0.90, yMax = 1.02;
    const yOf = v => padT + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
    const xOf = i => padL + (i / Math.max(1, curve.length - 1)) * plotW;

    // Сетка
    ctx.save();
    ctx.strokeStyle = cLine;
    ctx.lineWidth = 1;
    ctx.font = `10px ${mono}`;
    ctx.fillStyle = cText3;
    for (const v of [0.92, 0.94, 0.96, 0.98, 1.00]) {
      const y = Math.round(yOf(v)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.textAlign = 'right';
      ctx.fillText((v * 100).toFixed(0) + '%', padL - 8, y + 3);
    }
    ctx.restore();

    // Коридор допуска
    ctx.save();
    ctx.fillStyle = cInk;
    const upper = yOf(0.965), lower = yOf(0.955);
    ctx.fillRect(padL, upper, plotW, lower - upper);
    ctx.strokeStyle = cLine2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(padL, upper + 0.5); ctx.lineTo(w - padR, upper + 0.5);
    ctx.moveTo(padL, lower + 0.5); ctx.lineTo(w - padR, lower + 0.5);
    ctx.stroke();
    ctx.restore();

    // Целевая линия
    ctx.save();
    ctx.strokeStyle = cText2;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const ty = Math.round(yOf(0.96)) + 0.5;
    ctx.moveTo(padL, ty); ctx.lineTo(w - padR, ty);
    ctx.stroke();
    ctx.font = `9px ${mono}`;
    ctx.fillStyle = cText3;
    ctx.textAlign = 'left';
    ctx.fillText('ЦЕЛЬ 96,00', padL + 4, ty - 4);
    ctx.restore();

    // Кривая
    if (curve.length > 1) {
      ctx.save();
      ctx.strokeStyle = cText;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < curve.length; i++) {
        const x = xOf(i), y = yOf(curve[i].rtp);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Эффект «шума» до первого прогона — сухая сетка как в протоколе
    if (!curve.length) {
      ctx.save();
      ctx.font = `11px ${mono}`;
      ctx.fillStyle = cText3;
      ctx.textAlign = 'center';
      ctx.fillText('ЗАПУСТИТЕ ПРОГОН', padL + plotW / 2, padT + plotH / 2);
      ctx.restore();
    }

    // Оси
    ctx.save();
    ctx.font = `9px ${mono}`;
    ctx.fillStyle = cText3;
    ctx.textAlign = 'right';
    ctx.fillText('СПИНОВ →', w - padR, h - 8);
    ctx.restore();
  }

  function onResize() {
    drawChart();
  }

  return { build, onResize };
})();

window.RTPView = RTPView;
