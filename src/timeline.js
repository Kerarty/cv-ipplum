/* ============================================================================
   timeline.js — единственный источник правды для фида и журнала.
   ---------------------------------------------------------------------------
   События раунда описаны один раз, с таймкодом. Из них выводится:
     · кадр стола на момент t (что видно на камере)
     · строки журнала, у которых t <= now

   Поэтому видео и данные не могут разойтись: у них общий источник. Это ровно
   то, что делает ILS — синхронизация захвата и разметки событий.
   ========================================================================== */

/* Раунд баккара — самый показательный: карты, счёт, выплата. */
const ROUND = (function build() {
  const events = [];
  let t = 0;
  const push = (ev) => { events.push(Object.assign({ t }, ev)); };

  // Служебные события захвата
  push({ kind: 'capture', tag: 'CAM', text: 'Камера 1 · поток открыт · 1080p25' });
  t += 420;
  push({ kind: 'capture', tag: 'SYNC', text: 'Синхронизация с устройством учёта · OK' });
  t += 380;
  push({ kind: 'round', tag: 'R-04', text: 'Раунд открыт · шуз 312/416' });
  t += 300;

  // Ставки
  push({ kind: 'bet', tag: 'BET', text: 'Игрок · Дракон · 1,00', side: 'dragon', amount: 1 });
  t += 260;
  push({ kind: 'bet', tag: 'BET', text: 'Игрок · Тигр · 0,50', side: 'tiger', amount: 0.5 });
  t += 300;
  push({ kind: 'seal', tag: 'SQ', text: 'Ставки закрыты · сумма 1,50' });
  t += 340;

  // Раздача: Дракон получает одну, Тигр одну
  push({
    kind: 'deal', tag: 'DEAL', text: 'Раздача · Дракон: K♠ · Тигр: 9♦',
    dragon: 'K♠', tiger: '9♦', reveal: { dragon: true, tiger: false },
  });
  t += 900;
  push({
    kind: 'deal', tag: 'DEAL', text: 'Вскрытие · Дракон K♠ · Тигр 9♦',
    dragon: 'K♠', tiger: '9♦', reveal: { dragon: true, tiger: true },
  });
  t += 700;

  // Выплата и закрытие
  push({
    kind: 'pay', tag: 'PAY', text: 'Дракон побеждает · выплата 2,00 · RTP раунда 100%',
    winner: 'dragon', payout: 2.0,
  });
  t += 560;
  push({ kind: 'round', tag: 'R-04', text: 'Раунд закрыт · 4,2 с · записан в отчёт' });
  t += 380;
  push({ kind: 'capture', tag: 'LOG', text: 'Событие размечено · SHA записан' });

  return { events, duration: t };
})();

const DURATION = ROUND.duration;

/* Состояние стола на момент t: всё, что нужно нарисовать. */
function stateAt(t) {
  const done = ROUND.events.filter(e => e.t <= t);
  const last = (kind) => {
    for (let i = done.length - 1; i >= 0; i--) if (done[i].kind === kind) return done[i];
    return null;
  };

  const shoe = 312 + Math.min(done.filter(e => e.kind === 'deal').length, 2);

  return {
    t,
    // Ставки на столе
    bets: { dragon: 0, tiger: 0, tie: 0 },
    betsClosed: !!done.find(e => e.kind === 'seal'),
    // Карты
    cards: { dragon: null, tiger: null },
    revealed: { dragon: false, tiger: false },
    // Результат
    winner: null,
    payout: 0,
    roundOpen: !!done.find(e => e.kind === 'round' && /открыт/.test(e.text)),
    roundClosed: !!done.find(e => e.kind === 'round' && /закрыт/.test(e.text)),
    shoe,
    // Журнал: строки, которые уже случились
    rows: done.map(e => ({ t: e.t, tag: e.tag, text: e.text, kind: e.kind })),
  };
}

/* Прогресс 0..1 для скраб-бара. */
function progressOf(t) {
  return DURATION > 0 ? Math.min(1, Math.max(0, t / DURATION)) : 0;
}

/* Время в формате таймкода записи. */
function timecode(t) {
  const total = Math.round(t);
  const mm = Math.floor(total / 60000);
  const ss = Math.floor((total % 60000) / 1000);
  const ms = total % 1000;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

window.TIMELINE = { ROUND, DURATION, stateAt, progressOf, timecode };
