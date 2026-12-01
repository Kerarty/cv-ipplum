/* ============================================================================
   main.js — сборка страницы и вся интерактивность.
   ---------------------------------------------------------------------------
   Порядок: контент → разметка → фид/журнал → секции → навигация → проба.
   Таймлайн один: анимация и скраб-бар двигают одно и то же t.
   ========================================================================== */

(function () {
  'use strict';

  const t0 = performance.now();
  const errors = [];

  window.addEventListener('error', (e) => {
    errors.push(String(e.message) + ' @' + (e.filename || '') + ':' + (e.lineno || 0));
  });
  window.addEventListener('unhandledrejection', (e) => {
    errors.push('REJ: ' + String((e.reason && e.reason.stack) || e.reason).slice(0, 300));
  });

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  /* ─────────────────────────────────────────────────────────────────────────
     1. ШАПКА
     ───────────────────────────────────────────────────────────────────────── */

  function buildHeader() {
    const header = el('header', 'top no-print');
    header.innerHTML = `
      <div class="top__inner">
        <a class="top__brand" href="#top" aria-label="К началу протокола">
          <span class="top__mark" aria-hidden="true"></span>
          <span class="top__name">${C.profile.name}</span>
          <span class="top__role">${C.profile.role}</span>
        </a>
        <nav class="top__nav" aria-label="${C.ui.menu}">
          <ul class="top__list">
            ${C.ui.nav.map(n => `<li><a class="top__link" href="#${n.id}" data-nav="${n.id}"><span class="top__no">${n.no}</span>${n.label}</a></li>`).join('')}
          </ul>
        </nav>
        <div class="top__right">
          <span class="top__case">ДЕЛО ${C.profile.caseNo}</span>
          <a class="top__pdf" href="${C.profile.pdf}" download>PDF</a>
          <button class="top__menu" type="button" aria-expanded="false" aria-controls="mobile-nav">
            <span class="top__menu-line"></span>
            <span class="sr">${C.ui.menu}</span>
          </button>
        </div>
      </div>
      <div class="top__progress" aria-hidden="true"><div class="top__progressfill"></div></div>
    `;
    document.body.appendChild(header);
    return header;
  }

  /* ─────────────────────────────────────────────────────────────────────────
     2. ТИТУЛ: фид + журнал
     ───────────────────────────────────────────────────────────────────────── */

  function buildHero() {
    const sec = el('section', 'hero');
    sec.id = 'top';
    sec.innerHTML = `
      <div class="wrap hero__wrap">
        <div class="hero__meta">
          <span class="hero__kicker">${C.hero.kicker}</span>
          <span class="hero__case">ДЕЛО ${C.profile.caseNo} · ${C.profile.table}</span>
        </div>
        <h1 class="hero__title">${C.hero.title}</h1>
        <p class="hero__sub">${C.hero.subtitle}</p>
        <div class="hero__actions">
          <a class="btn btn--solid" href="#rules">${C.hero.cta}</a>
          <a class="btn btn--ghost" href="#protocol">${C.hero.ctaSecondary}</a>
        </div>

        <div class="stage">
          <div class="stage__feed">
            <div class="stage__bar">
              <span class="stage__label">${C.hero.feedLabel}</span>
              <span class="stage__live"><span class="stage__dot"></span>LIVE</span>
            </div>
            <div class="stage__canvas-wrap">
              <canvas class="stage__canvas" aria-label="Запись игрового стола, синхронизированная с журналом"></canvas>
            </div>
          </div>
          <div class="stage__log" id="hero-log"></div>
        </div>

        <p class="hero__note">${C.hero.note}</p>
      </div>
    `;
    document.body.appendChild(sec);
    return sec;
  }

  /* ─────────────────────────────────────────────────────────────────────────
     3. СЕКЦИЯ 01: правила
     ───────────────────────────────────────────────────────────────────────── */

  function buildRules() {
    const r = C.rules;
    const sec = el('section', 'sec');
    sec.id = 'rules';
    sec.innerHTML = `
      <div class="wrap">
        <header class="sechead">
          <div class="sechead__no"><span class="sechead__nolabel">${r.noLabel}</span><span class="sechead__num">${r.no}</span></div>
          <h2 class="sechead__title">${r.title}</h2>
        </header>
        <p class="lead">${r.lead}</p>

        <div class="cycle">
          ${r.cycle.map(c => `
            <article class="cycle__item">
              <div class="cycle__no">${c.n}</div>
              <div class="cycle__role">${c.role}</div>
              <h3 class="cycle__title">${c.title}</h3>
              <p class="cycle__text">${c.text}</p>
              <div class="cycle__proof">${c.proof}</div>
            </article>
          `).join('')}
        </div>

        <div class="stats">
          ${r.stats.map(s => `
            <div class="stat">
              <div class="stat__value">${s.value}<span class="stat__unit">${s.unit}</span></div>
              <div class="stat__label">${s.label}</div>
              <div class="stat__note">${s.note}</div>
            </div>
          `).join('')}
        </div>

        <div class="grid-2 grid-2--rules">
          <div class="panel about">
            <div class="panel__bar"><span class="panel__label">${r.about.title}</span></div>
            <div class="about__body">
              ${r.about.body.map(p => `<p class="about__p">${p}</p>`).join('')}
            </div>
          </div>
          <div class="panel edu">
            <div class="panel__bar"><span class="panel__label">${r.education.title}</span></div>
            <div class="edu__body">
              <div class="edu__place">${r.education.place}</div>
              <div class="edu__program">${r.education.program}</div>
              <div class="edu__meta"><span>${r.education.years}</span><span>${r.education.degree}</span></div>
              <p class="edu__extra">${r.education.extra}</p>
              <div class="edu__langs">
                ${r.languages.map(l => `<div class="edu__lang"><span>${l.label}</span><span class="edu__level">${l.level}</span></div>`).join('')}
              </div>
            </div>
          </div>
        </div>

        <div class="skills">
          ${r.skills.map(s => `
            <div class="skills__col">
              <h3 class="skills__title">${s.title}</h3>
              <ul class="skills__list">
                ${s.items.map(i => `<li class="skills__item">${i}</li>`).join('')}
              </ul>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    document.body.appendChild(sec);
    return sec;
  }

  /* ─────────────────────────────────────────────────────────────────────────
     4. СЕКЦИЯ 02: математика
     ───────────────────────────────────────────────────────────────────────── */

  function buildMath() {
    const m = C.math;
    const sec = el('section', 'sec');
    sec.id = 'math';
    sec.innerHTML = `
      <div class="wrap">
        <header class="sechead">
          <div class="sechead__no"><span class="sechead__nolabel">${m.noLabel}</span><span class="sechead__num">${m.no}</span></div>
          <h2 class="sechead__title">${m.title}</h2>
        </header>
        <p class="lead">${m.lead}</p>
        <div class="math" id="math-root"></div>
      </div>
    `;
    document.body.appendChild(sec);
    RTPView.build(sec.querySelector('#math-root'));
    return sec;
  }

  /* ─────────────────────────────────────────────────────────────────────────
     5. СЕКЦИЯ 03: документация
     ───────────────────────────────────────────────────────────────────────── */

  function buildDocs() {
    const d = C.docs;
    const sec = el('section', 'sec');
    sec.id = 'docs';
    sec.innerHTML = `
      <div class="wrap">
        <header class="sechead">
          <div class="sechead__no"><span class="sechead__nolabel">${d.noLabel}</span><span class="sechead__num">${d.no}</span></div>
          <h2 class="sechead__title">${d.title}</h2>
        </header>
        <p class="lead">${d.lead}</p>

        <div class="docs">
          <div class="panel gdd">
            <div class="panel__bar">
              <span class="panel__label">${d.gdd.title}</span>
              <span class="panel__tag">${d.gdd.subtitle}</span>
            </div>
            <ol class="gdd__list">
              ${d.gdd.sections.map((s, i) => `<li class="gdd__item"><span class="gdd__n">${String(i + 1).padStart(2, '0')}</span><span class="gdd__s">${s}</span></li>`).join('')}
            </ol>
          </div>

          <div class="panel states">
            <div class="panel__bar"><span class="panel__label">${d.states.title}</span></div>
            <div class="states__body">
              <div class="states__flow">
                ${d.states.flow.map((s, i) => `
                  <div class="states__node">
                    <span class="states__name">${s}</span>
                    ${i < d.states.flow.length - 1 ? '<span class="states__arrow" aria-hidden="true">→</span>' : ''}
                  </div>
                  ${i === d.states.flow.length - 1 ? '<div class="states__back" aria-hidden="true">↺ в Ready</div>' : ''}
                `).join('')}
              </div>
              <p class="states__note">${d.states.note}</p>
            </div>
          </div>
        </div>

        <div class="panel symbols">
          <div class="panel__bar"><span class="panel__label">${d.symbols.title}</span></div>
          <table class="tbl tbl--symbols">
            <thead><tr>${d.symbols.head.map(h => `<th>${h}</th>`).join('')}</tr></thead>
            <tbody>
              ${d.symbols.rows.map(r => `<tr><td class="tbl__sym">${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}
            </tbody>
          </table>
        </div>

        <div class="decisions">
          <h3 class="decisions__title">${d.decisions.title}</h3>
          ${d.decisions.items.map(it => `
            <article class="decisions__item">
              <h4 class="decisions__t">${it.t}</h4>
              <p class="decisions__d">${it.d}</p>
            </article>
          `).join('')}
        </div>
      </div>
    `;
    document.body.appendChild(sec);
    return sec;
  }

  /* ─────────────────────────────────────────────────────────────────────────
     6. СЕКЦИИ 04, 05, 06
     ───────────────────────────────────────────────────────────────────────── */

  function buildQASection() {
    const q = C.qa;
    const sec = el('section', 'sec');
    sec.id = 'qa';
    sec.innerHTML = `
      <div class="wrap">
        <header class="sechead">
          <div class="sechead__no"><span class="sechead__nolabel">${q.noLabel}</span><span class="sechead__num">${q.no}</span></div>
          <h2 class="sechead__title">${q.title}</h2>
        </header>
        <p class="lead">${q.lead}</p>
        <div id="qa-root"></div>
      </div>
    `;
    document.body.appendChild(sec);
    Protocol.buildQA(sec.querySelector('#qa-root'));
    return sec;
  }

  function buildLogSection() {
    const l = C.log;
    const sec = el('section', 'sec');
    sec.id = 'log';
    sec.innerHTML = `
      <div class="wrap">
        <header class="sechead">
          <div class="sechead__no"><span class="sechead__nolabel">${l.noLabel}</span><span class="sechead__num">${l.no}</span></div>
          <h2 class="sechead__title">${l.title}</h2>
        </header>
        <p class="lead">${l.lead}</p>
        <div id="log-root"></div>
      </div>
    `;
    document.body.appendChild(sec);
    Protocol.buildLog(sec.querySelector('#log-root'));
    return sec;
  }

  function buildProtocolSection() {
    const p = C.protocol;
    const sec = el('section', 'sec sec--final');
    sec.id = 'protocol';
    sec.innerHTML = `
      <div class="wrap">
        <header class="sechead">
          <div class="sechead__no"><span class="sechead__nolabel">ПУНКТ</span><span class="sechead__num">06</span></div>
          <h2 class="sechead__title">${p.title}</h2>
        </header>
        <p class="lead">${p.lead}</p>
        <div id="protocol-root"></div>
      </div>
    `;
    document.body.appendChild(sec);
    Protocol.buildProtocol(sec.querySelector('#protocol-root'));
    return sec;
  }

  function buildFooter() {
    const f = C.protocol.footer;
    const foot = el('footer', 'foot');
    foot.innerHTML = `
      <div class="wrap foot__inner">
        <div class="foot__left">
          <span class="foot__name">${C.profile.name}</span>
          <span class="foot__role">${C.profile.role}</span>
        </div>
        <div class="foot__right">
          <span>${f.noNetwork}</span>
          <span>${f.fontNote}</span>
        </div>
      </div>
      <div class="wrap foot__note">${f.built}</div>
    `;
    document.body.appendChild(foot);
  }

  /* ─────────────────────────────────────────────────────────────────────────
     7. ТИТУЛ: синхронизация фида и журнала
     ───────────────────────────────────────────────────────────────────────── */

  function initStage() {
    const canvas = document.querySelector('.stage__canvas');
    const wrap = document.querySelector('.stage__canvas-wrap');
    const logRoot = document.getElementById('hero-log');
    if (!canvas || !wrap || !logRoot) return;

    Feed.mount(canvas);

    const fit = () => {
      const r = wrap.getBoundingClientRect();
      Feed.resize(Math.max(280, r.width), Math.max(240, r.height));
      render(now);
    };

    LogPanel.build(logRoot, {
      onSeek: (t) => { pause(); now = t; render(t); },
      onReplay: () => { play(); },
    });

    let now = 0;
    let playing = false;
    let last = 0;
    let raf = null;
    let scrubbing = false;

    function render(t) {
      const st = window.TIMELINE.stateAt(t);
      Feed.draw(st);
      LogPanel.update(st, scrubbing);
    }

    function loop(ts) {
      if (!playing) return;
      if (!last) last = ts;
      const dt = ts - last;
      last = ts;
      now += dt;
      if (now >= window.TIMELINE.DURATION) {
        now = window.TIMELINE.DURATION;
        render(now);
        playing = false;
        return;
      }
      render(now);
      raf = requestAnimationFrame(loop);
    }

    function play() {
      now = 0;
      LogPanel.reset();
      playing = true;
      last = 0;
      render(0);
      raf = requestAnimationFrame(loop);
    }

    function pause() {
      playing = false;
      if (raf) cancelAnimationFrame(raf);
      raf = null;
    }

    // Автозапуск, если пользователь не просил меньше движения
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    fit();
    render(0);

    if (!reduce) {
      // Небольшая задержка: даём шрифтам и вёрстке устояться
      setTimeout(play, 600);
    }

    window.addEventListener('resize', () => {
      clearTimeout(window.__fitT);
      window.__fitT = setTimeout(fit, 160);
    });

    // Клик по фиду — пауза/продолжение
    wrap.addEventListener('click', () => {
      if (playing) pause();
      else {
        playing = true; last = 0;
        raf = requestAnimationFrame(loop);
      }
    });
    wrap.style.cursor = 'pointer';
    wrap.setAttribute('title', 'Клик — пауза/продолжить');
  }

  /* ─────────────────────────────────────────────────────────────────────────
     8. НАВИГАЦИЯ: прогресс и активная секция
     ───────────────────────────────────────────────────────────────────────── */

  function initNav() {
    const fill = document.querySelector('.top__progressfill');
    const links = Array.from(document.querySelectorAll('[data-nav]'));
    const sections = links
      .map(a => document.getElementById(a.dataset.nav))
      .filter(Boolean);

    function onScroll() {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? window.scrollY / max : 0;
      if (fill) fill.style.transform = `scaleX(${p})`;

      // Активная секция: первая, чей верх выше середины экрана
      let active = null;
      const mid = window.scrollY + window.innerHeight * 0.35;
      for (const s of sections) {
        if (s.offsetTop <= mid) active = s.id;
      }
      for (const a of links) {
        a.classList.toggle('is-on', a.dataset.nav === active);
        if (a.dataset.nav === active) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ─────────────────────────────────────────────────────────────────────────
     9. ПЕЧАТЬ И ПРОБА СЕТИ
     ───────────────────────────────────────────────────────────────────────── */

  function initProbe() {
    // Ноль сетевых запросов — проверяется на живой странице, не грепом.
    let count = 0;
    try {
      count = performance.getEntriesByType('resource').filter((r) => {
        // сама страница с file:// может попасть как navigation, не resource
        return r.initiatorType !== 'navigation';
      }).length;
    } catch (e) { count = -1; }

    const ms = Math.round(performance.now() - t0);
    const note = document.querySelector('.hero__meta');
    if (note && count >= 0) {
      const badge = document.createElement('span');
      badge.className = 'hero__probe';
      badge.textContent = `собрано за ${(ms / 1000).toFixed(2)} с · сетевых запросов: ${count}`;
      note.appendChild(badge);
    }
  }

  function initPrint() {
    // Кнопка печати не нужна как отдельный контрол: PDF собирается сборкой.
    // Но Ctrl+P должен давать читаемый документ — это в @media print.
  }

  /* ─────────────────────────────────────────────────────────────────────────
     10. СБОРКА
     ───────────────────────────────────────────────────────────────────────── */

  function boot() {
    // Порядок важен: шапка и титул первыми — это первый экран.
    buildHeader();
    buildHero();
    buildRules();
    buildMath();
    buildDocs();
    buildQASection();
    buildLogSection();
    buildProtocolSection();
    buildFooter();

    initStage();
    initNav();
    initProbe();
    initPrint();

    // Пересчёт графика при ресайзе
    let rt = null;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => RTPView.onResize(), 180);
    });

    window.__errors = errors;
    window.__ready = true;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
