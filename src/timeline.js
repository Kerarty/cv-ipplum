/* ============================================================================
   timeline.js — единственный источник правды для фида и журнала.
   ---------------------------------------------------------------------------
   События раунда описаны один раз, с таймкодом и длительностью анимации.
   Из них выводится:
     · кадр стола на момент t (что видно на камере) — включая промежуточные
       фазы: карта летит, карта переворачивается, фишка падает на стол
     · строки журнала, у которых t <= now

   Поэтому видео и данные не могут разойтись: у них общий источник. Это ровно
   то, что делает ILS — синхронизация захвата и разметки событий.

   ВАЖНО: каждая фаза — чистая функция от t. Никакого накопленного состояния,
   поэтому скраб-бар назад работает так же точно, как вперёд.
   ========================================================================== */

const ROUND = (function build() {
  const events = [];
  let t = 0;
  const push = (ev) => { events.push(Object.assign({ t }, ev)); };

  /* ── Служебная часть: камера, синхронизация, открытие раунда ── */
  push({ kind: 'capture', tag: 'CAM', text: 'Камера 1 · поток открыт · 1080p25', dur: 360 });
  t += 380;
  push({ kind: 'capture', tag: 'SYNC', text: 'Синхронизация с устройством учёта · OK', dur: 280 });
  t += 340;
  push({ kind: 'round', tag: 'R-04', text: 'Раунд открыт · шуз 312/416', round: 'open', dur: 380 });
  t += 420;

  /* ── Ставки: фишка летит на поле ── */
  push({ kind: 'bet', tag: 'BET', text: 'Игрок · Дракон · 1,00', side: 'dragon', amount: 1.0, dur: 520 });
  t += 620;
  push({ kind: 'bet', tag: 'BET', text: 'Игрок · Тигр · 0,50', side: 'tiger', amount: 0.5, dur: 520 });
  t += 640;

  /* ── Ставки закрыты: печать на боксе ── */
  push({ kind: 'seal', tag: 'SQ', text: 'Ставки закрыты · сумма 1,50', dur: 420 });
  t += 560;

  /* ── Раздача: две карты закрытыми, из шуза ── */
  push({
    kind: 'deal', tag: 'DEAL', text: 'Раздача · Дракон: карта закрыта',
    who: 'dragon', card: 'K♠', faceDown: true, dur: 620,
  });
  t += 700;
  push({
    kind: 'deal', tag: 'DEAL', text: 'Раздача · Тигр: карта закрыта',
    who: 'tiger', card: '9♦', faceDown: true, dur: 620,
  });
  t += 760;

  /* ── Вскрытие: обе карты переворачиваются ── */
  push({
    kind: 'reveal', tag: 'REV', text: 'Вскрытие · Дракон K♠ · Тигр 9♦',
    dur: 760,
  });
  t += 900;

  /* ── Выплата: счётчик доходит до суммы, фишки проигравшего уходят ── */
  push({
    kind: 'pay', tag: 'PAY', text: 'Дракон побеждает · выплата 2,00',
    winner: 'dragon', payout: 2.0, dur: 820,
  });
  t += 1180;

  /* ── Закрытие раунда и запись ── */
  push({ kind: 'round', tag: 'R-04', text: 'Раунд закрыт · 5,4 с · записан в отчёт', round: 'close', dur: 460 });
  t += 520;
  push({ kind: 'capture', tag: 'LOG', text: 'Событие размечено · SHA записан', dur: 300 });

  return { events, duration: t + 1000 };
})();

const DURATION = ROUND.duration;

/* Плавное затухание: не линейно — фишка должна «прилипать», а не ползти. */
function easeOut(p) {
  return 1 - Math.pow(1 - Math.min(1, Math.max(0, p)), 3);
}

/* Прогресс события в 0..1. */
function eventProgress(event, t) {
  if (!event) return 0;
  const dur = event.dur || 1;
  return Math.min(1, Math.max(0, (t - event.t) / dur));
}

/* Последнее событие указанного типа, случившееся к моменту t. */
function lastEvent(done, kind, filter) {
  for (let i = done.length - 1; i >= 0; i--) {
    const e = done[i];
    if (e.kind === kind && (!filter || filter(e))) return e;
  }
  return null;
}

/* Состояние стола на момент t: всё, что нужно нарисовать. */
function stateAt(t) {
  const done = ROUND.events.filter(e => e.t <= t);

  const roundOpen = lastEvent(done, 'round', e => e.round === 'open');
  const roundClose = lastEvent(done, 'round', e => e.round === 'close');
  const seal = lastEvent(done, 'seal');
  const pay = lastEvent(done, 'pay');
  const reveal = lastEvent(done, 'reveal');

  /* ── Ставки: сумма растёт по мере прилёта фишек ── */
  const bets = { dragon: 0, tiger: 0, tie: 0 };
  const chips = { dragon: 0, tiger: 0, tie: 0 };
  let lastBet = null;
  for (const e of done) {
    if (e.kind !== 'bet') continue;
    const p = easeOut(eventProgress(e, t));
    bets[e.side] += e.amount * p;
    // число фишек: 1 фишка = 0.25, крупная = 1.0
    chips[e.side] += Math.round(e.amount / 0.25) * p;
    lastBet = e;
  }

  /* ── Карты: прилёт из шуза, затем переворот ── */
  const dealDragon = lastEvent(done, 'deal', e => e.who === 'dragon');
  const dealTiger = lastEvent(done, 'deal', e => e.who === 'tiger');

  const arriveD = dealDragon ? easeOut(eventProgress(dealDragon, t)) : 0;
  const arriveT = dealTiger ? easeOut(eventProgress(dealTiger, t)) : 0;

  // Переворот: прогресс события вскрытия, общий для обеих карт
  const flipRaw = reveal ? eventProgress(reveal, t) : 0;
  // Первая половина — карта «схлопывается» в ребро, вторая — раскрывается лицом
  const flip = flipRaw;

  const cards = {
    dragon: dealDragon ? dealDragon.card : null,
    tiger: dealTiger ? dealTiger.card : null,
  };

  /* ── Выплата: счётчик анимируется ── */
  const payProg = pay ? easeOut(eventProgress(pay, t)) : 0;
  const payoutShown = pay ? pay.payout * payProg : 0;

  /* ── Шуз: убывает по одной карте за раздачу ── */
  const dealt = (dealDragon ? 1 : 0) + (dealTiger ? 1 : 0);
  const shoe = 312 + dealt;

  /* ── Фазы для подсветки и подсказок ── */
  const phase = roundClose ? 'closed'
    : pay ? 'payout'
    : reveal ? 'reveal'
    : seal ? 'dealing'
    : (dealDragon || dealTiger) ? 'dealing'
    : lastBet ? 'betting'
    : roundOpen ? 'betting'
    : 'idle';

  return {
    t,
    phase,
    bets,
    chips,
    betsClosed: !!seal,
    cards,
    // анимационные прогрессы
    anim: {
      arrive: { dragon: arriveD, tiger: arriveT },
      flip,
      pay: payProg,
      seal: seal ? easeOut(eventProgress(seal, t)) : 0,
    },
    winner: pay ? pay.winner : null,
    payout: payoutShown,
    payoutTarget: pay ? pay.payout : 0,
    roundOpen: !!roundOpen,
    roundClosed: !!roundClose,
    shoe,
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
