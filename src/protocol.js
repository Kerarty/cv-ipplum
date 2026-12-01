/* ============================================================================
   protocol.js — секции 03 (документация), 04 (приёмка), 05 (журнал), 06 (итог).
   ---------------------------------------------------------------------------
   03 и 04 сделаны интерактивными не ради эффекта, а потому что это честнее:
   документ показывается как читалка (выбрал раздел — видишь содержимое), а
   трассируемость — как связь: клик по правилу подсвечивает покрывающие тесты
   и наоборот. Связь задана один раз в данных (cases.rows[].rule), поэтому
   матрица не может разойтись с тестами.
   ========================================================================== */

const Protocol = (function () {

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  /* ─────────────────────────────────────────────────────────────────────
     03 · ДОКУМЕНТАЦИЯ — читалка GDD
     ───────────────────────────────────────────────────────────────────── */

  function buildDocs(container) {
    const d = C.docs;
    const r = d.gdd.reader;
    const sections = r.sections;

    const wrap = el('div', 'gddview');

    /* ── Левая колонка: оглавление документа ── */
    const aside = el('div', 'gddview__aside');
    aside.appendChild(el('div', 'gddview__asidehead', `
      <span class="gddview__docname">${d.gdd.title}</span>
      <span class="gddview__docsub">${d.gdd.subtitle}</span>
    `));

    const nav = el('nav', 'gddview__nav');
    nav.setAttribute('aria-label', 'Разделы документа');

    const navItems = [];
    sections.forEach((sec, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'gddnav' + (i === 0 ? ' is-on' : '');
      b.dataset.i = String(i);
      b.innerHTML = `
        <span class="gddnav__n">${String(i + 1).padStart(2, '0')}</span>
        <span class="gddnav__t">${sec.t}</span>
        <span class="gddnav__k">${sec.kind}</span>
      `;
      b.setAttribute('aria-current', i === 0 ? 'true' : 'false');
      nav.appendChild(b);
      navItems.push(b);
    });
    aside.appendChild(nav);
    wrap.appendChild(aside);

    /* ── Правая колонка: страница документа ── */
    const paper = el('div', 'gddview__paper');
    const paperHead = el('div', 'gddpaper__head');
    const paperBody = el('div', 'gddpaper__body');
    const paperNote = el('div', 'gddpaper__note');
    paper.appendChild(paperHead);
    paper.appendChild(paperBody);
    paper.appendChild(paperNote);
    wrap.appendChild(paper);

    /* Отрисовка выбранного раздела: полная замена содержимого.
       Это документ, а не лента — состояние одно, поэтому перерисовка честная. */
    function show(i) {
      const sec = sections[i];

      navItems.forEach((b, k) => {
        const on = k === i;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-current', on ? 'true' : 'false');
      });

      paperHead.innerHTML = `
        <span class="gddpaper__kind">${sec.kind}</span>
        <span class="gddpaper__of">${r.of.replace('{n}', String(i + 1))}</span>
      `;

      /* Блоки: текст, список, таблица, схема — разный вид, одна структура. */
      const blocks = [];
      blocks.push(`<h3 class="gddpaper__title">${sec.t}</h3>`);
      blocks.push(`<p class="gddpaper__lead">${sec.body}</p>`);

      if (sec.extra && sec.extra.length) {
        if (sec.kind === 'таблица' || sec.kind === 'схема') {
          blocks.push('<ul class="gddpaper__list gddpaper__list--kv">' +
            sec.extra.map(x => `<li>${x}</li>`).join('') + '</ul>');
        } else {
          blocks.push('<ul class="gddpaper__list">' +
            sec.extra.map(x => `<li>${x}</li>`).join('') + '</ul>');
        }
      }
      paperBody.innerHTML = blocks.join('');
      paperNote.textContent = sec.note;

      // Плавное появление: документ «перевернули»
      paper.classList.remove('is-flip');
      void paper.offsetWidth;
      paper.classList.add('is-flip');
    }

    nav.addEventListener('click', (ev) => {
      const b = ev.target.closest('.gddnav');
      if (!b) return;
      show(Number(b.dataset.i));
    });

    // Клавиатура: стрелки ходят по оглавлению
    nav.addEventListener('keydown', (ev) => {
      if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
      const cur = navItems.findIndex(b => b.classList.contains('is-on'));
      const next = ev.key === 'ArrowDown'
        ? Math.min(navItems.length - 1, cur + 1)
        : Math.max(0, cur - 1);
      ev.preventDefault();
      navItems[next].focus();
      show(next);
    });

    container.appendChild(wrap);
    show(0);

    /* ── Таблица символов: отдельным блоком под читалкой ── */
    const sym = el('div', 'panel symbols');
    sym.appendChild(el('div', 'panel__bar', `
      <span class="panel__label">${d.symbols.title}</span>
      <span class="panel__tag">ПРИЛОЖЕНИЕ К РАЗДЕЛУ 03</span>
    `));
    const symBody = el('div', 'symbols__body');

    // Символы показаны карточками, а не строкой таблицы: видно иерархию
    for (const [sym_name, role, behaviour] of d.symbols.rows) {
      const card = el('div', 'symcard');
      card.innerHTML = `
        <div class="symcard__glyph">${sym_name.split(' · ')[0]}</div>
        <div class="symcard__main">
          <div class="symcard__role">${role}</div>
          <div class="symcard__beh">${behaviour}</div>
        </div>
      `;
      symBody.appendChild(card);
    }
    sym.appendChild(symBody);
    container.appendChild(sym);

    /* ── Три решения: оставляем, но компактнее ── */
    const dec = el('div', 'decisions');
    dec.appendChild(el('h3', 'decisions__title', d.decisions.title));
    for (const it of d.decisions.items) {
      dec.appendChild(el('article', 'decisions__item', `
        <h4 class="decisions__t">${it.t}</h4>
        <p class="decisions__d">${it.d}</p>
      `));
    }
    container.appendChild(dec);
  }

  /* ─────────────────────────────────────────────────────────────────────
     04 · ПРИЁМКА — связная матрица трассируемости
     ───────────────────────────────────────────────────────────────────── */

  function buildQA(container) {
    const q = C.qa;
    const cases = q.cases.rows;

    /* Покрытие считаем из данных: связь задана один раз в cases[].rule. */
    const coverage = {};
    for (const rule of q.trace.rules) coverage[rule.id] = [];
    for (const c of cases) {
      if (coverage[c.rule]) coverage[c.rule].push(c);
    }

    /* ── Верх: сводка из трёх чисел ── */
    const passed = cases.filter(c => c.status === 'pass').length;
    const failed = cases.length - passed;
    const coveredRules = Object.values(coverage).filter(a => a.length > 0).length;

    const summary = el('div', 'qasum');
    summary.innerHTML = `
      <div class="qasum__cell">
        <span class="qasum__v">${cases.length}</span>
        <span class="qasum__l">тест-кейсов</span>
      </div>
      <div class="qasum__cell">
        <span class="qasum__v">${passed}<span class="qasum__of">/${cases.length}</span></span>
        <span class="qasum__l">прошло</span>
      </div>
      <div class="qasum__cell qasum__cell--fail">
        <span class="qasum__v">${failed}</span>
        <span class="qasum__l">открыт</span>
      </div>
      <div class="qasum__cell">
        <span class="qasum__v">${coveredRules}<span class="qasum__of">/${q.trace.rules.length}</span></span>
        <span class="qasum__l">правил покрыто</span>
      </div>
    `;
    container.appendChild(summary);

    /* ── Главный блок: два столбца, связанные подсветкой ── */
    const board = el('div', 'qaboard');

    /* Правая часть: правила. Левая: тесты. Связь — data-rule. */
    const testsCol = el('div', 'qaboard__col qaboard__col--tests');
    testsCol.appendChild(el('div', 'qaboard__head', 'ТЕСТ-КЕЙСЫ'));

    const testEls = [];
    for (const c of cases) {
      const node = document.createElement('button');
      node.type = 'button';
      node.className = 'qatest qatest--' + c.status;
      node.dataset.id = c.id;
      node.dataset.rule = c.rule;
      node.innerHTML = `
        <span class="qatest__id">${c.id}</span>
        <span class="qatest__check">${c.check}</span>
        <span class="qatest__status">${c.status === 'pass' ? C.ui.pass : C.ui.fail}</span>
      `;
      testsCol.appendChild(node);
      testEls.push(node);
    }
    board.appendChild(testsCol);

    /* Колонка правил */
    const rulesCol = el('div', 'qaboard__col qaboard__col--rules');
    rulesCol.appendChild(el('div', 'qaboard__head', q.trace.title));
    rulesCol.appendChild(el('div', 'qaboard__hint', q.trace.hint));

    const ruleEls = [];
    for (const rule of q.trace.rules) {
      const list = coverage[rule.id] || [];
      const node = document.createElement('button');
      node.type = 'button';
      node.className = 'qarule' + (list.length === 0 ? ' qarule--empty' : '');
      node.dataset.rule = rule.id;

      const hasFail = list.some(c => c.status === 'fail');
      if (hasFail) node.classList.add('qarule--hasfail');

      node.innerHTML = `
        <span class="qarule__label">${rule.label}</span>
        <span class="qarule__cov">${list.length ? list.map(c => c.id.replace('TC-', '')).join(' · ') : q.trace.uncovered}</span>
      `;
      rulesCol.appendChild(node);
      ruleEls.push(node);
    }
    board.appendChild(rulesCol);
    container.appendChild(board);

    /* ── Логика подсветки: одно наведение связывает обе колонки ── */
    function highlight(ruleId) {
      for (const t of testEls) {
        t.classList.toggle('is-dim', !!ruleId && t.dataset.rule !== ruleId);
        t.classList.toggle('is-hit', !!ruleId && t.dataset.rule === ruleId);
      }
      for (const r of ruleEls) {
        r.classList.toggle('is-dim', !!ruleId && r.dataset.rule !== ruleId);
        r.classList.toggle('is-hit', !!ruleId && r.dataset.rule === ruleId);
      }
    }

    for (const t of testEls) {
      const on = () => highlight(t.dataset.rule);
      const off = () => highlight(null);
      t.addEventListener('mouseenter', on);
      t.addEventListener('focus', on);
      t.addEventListener('mouseleave', off);
      t.addEventListener('blur', off);
    }
    for (const r of ruleEls) {
      const id = r.dataset.rule;
      const on = () => highlight(id);
      const off = () => highlight(null);
      r.addEventListener('mouseenter', on);
      r.addEventListener('focus', on);
      r.addEventListener('mouseleave', off);
      r.addEventListener('blur', off);
    }

    /* ── Баг-репорт: отдельная карточка «дефекта» ── */
    const bug = el('div', 'panel bug');
    bug.appendChild(el('div', 'panel__bar', `
      <span class="panel__label">${q.bug.title}</span>
      <span class="panel__tag panel__tag--fail">ОТКРЫТ</span>
    `));
    const bugBody = el('div', 'bug__body');
    for (const [k, v] of q.bug.fields) {
      bugBody.appendChild(el('div', 'bug__row',
        `<span class="bug__k">${k}</span><span class="bug__v">${v}</span>`));
    }
    bug.appendChild(bugBody);
    container.appendChild(bug);

    container.appendChild(el('p', 'qa__note', q.cases.failNote));
    container.appendChild(el('p', 'qa__note qa__note--dim', q.note));
  }

  /* ─────────────────────────────────────────────────────────────────────
     05 · ЖУРНАЛ
     ───────────────────────────────────────────────────────────────────── */

  function buildLog(container) {
    const l = C.log;

    const filters = el('div', 'filters');
    filters.setAttribute('role', 'group');
    filters.setAttribute('aria-label', 'Фильтр журнала по типу');
    for (const f of l.filters) {
      const b = el('button', 'chip' + (f.id === 'all' ? ' is-on' : ''), f.label);
      b.type = 'button';
      b.dataset.filter = f.id;
      b.setAttribute('aria-pressed', f.id === 'all' ? 'true' : 'false');
      filters.appendChild(b);
    }
    container.appendChild(filters);

    const wrap = el('div', 'panel logtbl');
    wrap.appendChild(el('div', 'panel__bar', `
      <span class="panel__label">ЗАПИСИ ПРОЕКТОВ</span>
      <span class="panel__tag"><span class="logtbl__count">${l.entries.length}</span> / ${l.entries.length}</span>
    `));
    const body = el('div', 'logtbl__body');
    const list = el('div', 'entries');
    list.setAttribute('role', 'list');

    for (const e of l.entries) {
      const row = el('article', 'entry');
      row.setAttribute('role', 'listitem');
      row.dataset.type = e.type;
      row.innerHTML = `
        <div class="entry__time">${e.time}</div>
        <div class="entry__type"><span class="tag tag--${e.type}">${e.typeLabel}</span></div>
        <div class="entry__main">
          <h3 class="entry__title">${e.title}</h3>
          <p class="entry__detail">${e.detail}</p>
        </div>
        <div class="entry__proof">${e.proof}</div>
        <div class="entry__link">
          <a class="link" href="${e.href}"${e.href.startsWith('http') ? ' target="_blank" rel="noopener noreferrer"' : ''}>${e.hrefLabel} ↗</a>
        </div>
      `;
      list.appendChild(row);
    }
    body.appendChild(list);
    wrap.appendChild(body);
    container.appendChild(wrap);

    const counter = wrap.querySelector('.logtbl__count');

    filters.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-filter]');
      if (!b) return;
      const id = b.dataset.filter;
      filters.querySelectorAll('.chip').forEach(c => {
        const on = c === b;
        c.classList.toggle('is-on', on);
        c.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      let shown = 0;
      list.querySelectorAll('.entry').forEach(row => {
        const show = id === 'all' || row.dataset.type === id;
        row.hidden = !show;
        if (show) shown++;
      });
      counter.textContent = String(shown);
    });
  }

  /* ─────────────────────────────────────────────────────────────────────
     06 · ИТОГ
     ───────────────────────────────────────────────────────────────────── */

  function buildProtocol(container) {
    const p = C.protocol;

    const verdict = el('div', 'panel verdictblock');
    const vb = el('div', 'verdictblock__body');

    const left = el('div', 'verdictblock__left');
    left.appendChild(el('div', 'verdictblock__label', p.verdict.label));
    left.appendChild(el('div', 'verdictblock__note', p.verdict.note));

    const right = el('div', 'verdictblock__right');
    const stamp = el('div', 'stamp', p.verdict.stamp);
    stamp.setAttribute('aria-label', p.verdict.stamp);
    right.appendChild(stamp);

    vb.appendChild(left);
    vb.appendChild(right);
    verdict.appendChild(vb);
    container.appendChild(verdict);

    const two = el('div', 'grid-2');

    const check = el('div', 'panel check');
    check.appendChild(el('div', 'panel__bar', `<span class="panel__label">${p.checklist.title}</span>`));
    const checkBody = el('div', 'check__body');
    for (const [item, res] of p.checklist.rows) {
      checkBody.appendChild(el('div', 'check__row',
        `<span class="check__mark">✓</span><span class="check__item">${item}</span><span class="check__res">${res}</span>`));
    }
    check.appendChild(checkBody);
    two.appendChild(check);

    const plan = el('div', 'panel plan');
    plan.appendChild(el('div', 'panel__bar', `<span class="panel__label">${p.plan.title}</span>`));
    const planBody = el('div', 'plan__body');
    for (const it of p.plan.items) {
      planBody.appendChild(el('div', 'plan__row', `
        <div class="plan__when">${it.when}</div>
        <div class="plan__main">
          <div class="plan__what">${it.what}</div>
          <div class="plan__detail">${it.detail}</div>
        </div>
      `));
    }
    plan.appendChild(planBody);
    two.appendChild(plan);

    container.appendChild(two);

    const nc = el('section', 'nc');
    nc.setAttribute('aria-labelledby', 'nc-title');
    nc.innerHTML = `
      <div class="nc__head">
        <h3 class="nc__title" id="nc-title">${p.nc.title}</h3>
        <p class="nc__sub">${p.nc.subtitle}</p>
      </div>
    `;
    const ncTbl = el('table', 'tbl tbl--nc');
    ncTbl.innerHTML = '<thead><tr>' + p.nc.head.map(h => `<th>${h}</th>`).join('') + '</tr></thead>';
    const ncBody = el('tbody');
    for (const r of p.nc.rows) {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="tbl__gap">${r.gap}</td>
        <td class="tbl__action">${r.action}</td>
        <td class="tbl__term">${r.term}</td>
      `;
      ncBody.appendChild(tr);
    }
    ncTbl.appendChild(ncBody);
    nc.appendChild(ncTbl);
    container.appendChild(nc);

    const contact = el('div', 'panel contact');
    contact.appendChild(el('div', 'panel__bar', `<span class="panel__label">${p.contact.title}</span>`));
    const cb = el('div', 'contact__body');

    const cList = el('div', 'contact__list');
    for (const c of C.profile.contacts) {
      const a = document.createElement('a');
      a.className = 'contact__item';
      a.href = c.href;
      if (c.href.startsWith('http')) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
      a.innerHTML = `<span class="contact__label">${c.label}</span><span class="contact__value">${c.value}</span>`;
      cList.appendChild(a);
    }
    cb.appendChild(cList);

    const actions = el('div', 'contact__actions');
    const pdf = document.createElement('a');
    pdf.className = 'btn btn--solid';
    pdf.href = C.profile.pdf;
    pdf.download = '';
    pdf.textContent = p.contact.pdfLabel;
    actions.appendChild(pdf);

    const mail = document.createElement('a');
    mail.className = 'btn btn--ghost';
    mail.href = 'mailto:kukar.yar@gmail.com?subject=' + encodeURIComponent('Протокол К-2026/07 · разбор задачи');
    mail.textContent = p.contact.emailLabel;
    actions.appendChild(mail);

    cb.appendChild(actions);
    cb.appendChild(el('p', 'contact__note', p.contact.note));
    contact.appendChild(cb);
    container.appendChild(contact);
  }

  return { buildDocs, buildQA, buildLog, buildProtocol };
})();

window.Protocol = Protocol;
