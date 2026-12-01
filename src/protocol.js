/* ============================================================================
   protocol.js — секции 04 (приёмка), 05 (журнал), 06 (итог).
   ---------------------------------------------------------------------------
   Все три — про одно: документ, который можно проверить. Приёмка показывает
   тест-кейсы и один честный FAIL, журнал — проекты с артефактами, итог —
   штамп и акт о несоответствии.
   ========================================================================== */

const Protocol = (function () {

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  /* ── Секция 04: приёмка ── */
  function buildQA(container) {
    const q = C.qa;

    // Тест-кейсы
    const cases = el('div', 'panel cases');
    cases.appendChild(el('div', 'panel__bar', `
      <span class="panel__label">${q.cases.title}</span>
      <span class="panel__tag">${q.cases.rows.filter(r => r.status === 'pass').length}/${q.cases.rows.length} PASS</span>
    `));
    const casesBody = el('div', 'cases__body');

    const tbl = el('table', 'tbl tbl--cases');
    const thead = el('thead');
    thead.innerHTML = '<tr>' + q.cases.head.map(h => `<th>${h}</th>`).join('') + '</tr>';
    tbl.appendChild(thead);
    const tbody = el('tbody');
    for (const r of q.cases.rows) {
      const tr = document.createElement('tr');
      tr.className = 'tbl__row tbl__row--' + r.status;
      tr.innerHTML = `
        <td class="tbl__id">${r.id}</td>
        <td class="tbl__check">${r.check}</td>
        <td class="tbl__expect">${r.expect}</td>
        <td class="tbl__status"><span class="status status--${r.status}">${r.status === 'pass' ? C.ui.pass : C.ui.fail}</span></td>
      `;
      tbody.appendChild(tr);
    }
    tbl.appendChild(tbody);
    casesBody.appendChild(tbl);
    casesBody.appendChild(el('p', 'cases__note', q.cases.failNote));
    cases.appendChild(casesBody);
    container.appendChild(cases);

    // Матрица трассируемости + баг-репорт в две колонки
    const two = el('div', 'grid-2');

    const trace = el('div', 'panel trace');
    trace.appendChild(el('div', 'panel__bar', `<span class="panel__label">${q.trace.title}</span>`));
    const traceBody = el('div', 'trace__body');
    const tt = el('table', 'tbl tbl--trace');
    tt.innerHTML = '<thead><tr>' + q.trace.head.map(h => `<th>${h}</th>`).join('') + '</tr></thead>';
    const ttb = el('tbody');
    for (const [rule, covered] of q.trace.rows) {
      const tr = document.createElement('tr');
      const fail = /FAIL/.test(covered);
      tr.className = 'tbl__row' + (fail ? ' tbl__row--fail' : '');
      tr.innerHTML = `<td>${rule}</td><td class="tbl__num">${covered}</td>`;
      ttb.appendChild(tr);
    }
    tt.appendChild(ttb);
    traceBody.appendChild(tt);
    traceBody.appendChild(el('p', 'trace__note', q.trace.note));
    trace.appendChild(traceBody);
    two.appendChild(trace);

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
    two.appendChild(bug);

    container.appendChild(two);
    container.appendChild(el('p', 'qa__note', q.note));
  }

  /* ── Секция 05: журнал ── */
  function buildLog(container) {
    const l = C.log;

    // Фильтр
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

    // Таблица журнала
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

  /* ── Секция 06: итог ── */
  function buildProtocol(container) {
    const p = C.protocol;

    // Штамп + заключение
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

    // Чек-лист + 90 дней в две колонки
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

    // Акт о несоответствии — на бумаге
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

    // Контакты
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

  return { buildQA, buildLog, buildProtocol };
})();

window.Protocol = Protocol;
