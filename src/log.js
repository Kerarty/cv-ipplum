/* ============================================================================
   log.js — журнал захвата. Второе представление того же таймлайна.
   ---------------------------------------------------------------------------
   Журнал не «обновляется по таймеру» — он перерисовывается из stateAt(t).
   Поэтому он физически не может расходиться с кадром.
   ========================================================================== */

const LogPanel = (function () {
  let root = null, listEl = null, scrub = null, tcEl = null, roundEl = null;
  let lastClock = -1;
  let lastRows = 0;
  let onSeek = null;

  function build(container, opts) {
    root = container;
    onSeek = opts.onSeek || null;

    // Шапка журнала
    const head = document.createElement('div');
    head.className = 'log__head';
    head.innerHTML = `
      <span class="log__title">${C.hero.logLabel}</span>
      <span class="log__meta"><span class="log__round"></span> · <span class="log__count"></span></span>
    `;
    root.appendChild(head);

    // Список строк
    listEl = document.createElement('div');
    listEl.className = 'log__list';
    listEl.setAttribute('role', 'log');
    listEl.setAttribute('aria-live', 'polite');
    listEl.setAttribute('aria-label', 'Журнал событий раунда');
    root.appendChild(listEl);

    // Скраб-бар
    const foot = document.createElement('div');
    foot.className = 'log__foot';

    const tc = document.createElement('span');
    tc.className = 'log__tc';
    tc.textContent = '00:00.000';

    scrub = document.createElement('input');
    scrub.type = 'range';
    scrub.min = '0';
    scrub.max = String(window.TIMELINE.DURATION);
    scrub.step = '10';
    scrub.value = '0';
    scrub.className = 'log__scrub';
    scrub.setAttribute('aria-label', 'Таймкод записи');
    scrub.addEventListener('input', () => {
      if (onSeek) onSeek(Number(scrub.value));
    });

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'log__play';
    playBtn.textContent = C.ui.play;
    playBtn.setAttribute('aria-label', 'Проиграть запись с начала');
    playBtn.addEventListener('click', () => {
      if (opts.onReplay) opts.onReplay();
    });

    foot.appendChild(tc);
    foot.appendChild(scrub);
    foot.appendChild(playBtn);
    root.appendChild(foot);

    tcEl = tc;
    roundEl = head.querySelector('.log__round');

    return true;
  }

  /* Перерисовка из состояния. Добавляем строки инкрементально, чтобы
     не мигало и не теряло фокус. */
  function update(state, isScrubbing) {
    if (!listEl) return;

    const rows = state.rows;

    // Новая строка — добавить
    if (rows.length > lastRows) {
      for (let i = lastRows; i < rows.length; i++) {
        const r = rows[i];
        const el = document.createElement('div');
        el.className = 'log__row log__row--' + r.kind;
        el.innerHTML =
          '<span class="log__t">' + window.TIMELINE.timecode(r.t) + '</span>' +
          '<span class="log__tag">' + r.tag + '</span>' +
          '<span class="log__text">' + r.text + '</span>';
        listEl.appendChild(el);
      }
      // Прокрутка к последней строке, если не скрабим вручную
      if (!isScrubbing) {
        listEl.scrollTop = listEl.scrollHeight;
      }
      lastRows = rows.length;
    } else if (rows.length < lastRows) {
      // Откат назад: перерисовываем полностью
      listEl.innerHTML = '';
      for (const r of rows) {
        const el = document.createElement('div');
        el.className = 'log__row log__row--' + r.kind;
        el.innerHTML =
          '<span class="log__t">' + window.TIMELINE.timecode(r.t) + '</span>' +
          '<span class="log__tag">' + r.tag + '</span>' +
          '<span class="log__text">' + r.text + '</span>';
        listEl.appendChild(el);
      }
      lastRows = rows.length;
    }

    // Часы обновляем по изменению секунд, чтобы не дёргать DOM каждый кадр
    const tc = window.TIMELINE.timecode(state.t);
    if (tc !== tcEl.textContent) tcEl.textContent = tc;

    if (scrub && Number(scrub.value) !== Math.round(state.t)) {
      scrub.value = String(Math.round(state.t));
    }

    const roundLabel = state.roundClosed ? 'R-04 · закрыт'
      : state.roundOpen ? 'R-04 · идёт' : 'R-04 · ожидание';
    if (roundEl.textContent !== roundLabel) roundEl.textContent = roundLabel;
  }

  function reset() {
    if (listEl) listEl.innerHTML = '';
    lastRows = 0;
    lastClock = -1;
  }

  return { build, update, reset };
})();

window.LogPanel = LogPanel;
