/* ============================================================================
   feed.js — canvas-фид стола. Единственный потребитель stateAt(t).
   ---------------------------------------------------------------------------
   Никакой анимации «сама по себе»: каждый кадр — чистая функция от времени.
   Поэтому скраб-бар гарантированно попадает в то же состояние, что и журнал.
   ========================================================================== */

const Feed = (function () {
  let canvas = null, ctx = null, dpr = 1;
  let W = 0, H = 0;
  let S = 1;   // масштаб логической сетки: canvas растёт, шрифты остаются читаемыми

  /* Токены читаются из CSS — цвет остаётся в tokens.css. */
  let T = {};
  function readTokens() {
    const cs = getComputedStyle(document.documentElement);
    const v = n => cs.getPropertyValue(n).trim();
    T = {
      ink: v('--ink'), ink2: v('--ink-2'), ink3: v('--ink-3'),
      text: v('--text'), text2: v('--text-2'), text3: v('--text-3'),
      line: v('--line'), line2: v('--line-2'), lineStrong: v('--line-strong'),
      seal: v('--seal'),
      mono: v('--font-mono'), sans: v('--font-text'), display: v('--font-display'),
    };
  }

  function resize(w, h) {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = w; H = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    // Базовая сетка 480×300: рисуем в логических единицах, растягиваем всё
    // единым масштабом, чтобы шрифты и линии оставались соразмерны.
    S = Math.max(1, Math.min(w / 480, h / 300));
    ctx.setTransform(dpr * S, 0, 0, dpr * S, 0, 0);
  }

  /* Логические размеры поля — всё рисуем в них. */
  const LW = () => W / S;
  const LH = () => H / S;

  function mount(el) {
    canvas = el;
    ctx = canvas.getContext('2d');
    readTokens();
    return true;
  }

  /* ── утилиты рисования ── */

  function text(str, x, y, opts = {}) {
    const {
      size = 12, color = T.text, font = T.mono, align = 'left',
      weight = '400', spacing = 0, upper = false, baseline = 'alphabetic',
    } = opts;
    ctx.save();
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
    ctx.fillText(upper ? str.toUpperCase() : str, x, y);
    ctx.restore();
  }

  function line(x1, y1, x2, y2, color = T.line, w = 1) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x1 + 0.5, y1 + 0.5);
    ctx.lineTo(x2 + 0.5, y2 + 0.5);
    ctx.stroke();
    ctx.restore();
  }

  function rect(x, y, w, h, fill, stroke, sw = 1) {
    ctx.save();
    if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = sw; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
    ctx.restore();
  }

  /* Угловые засечки — язык IPPLUM: не рамка, а четыре уголка. */
  function corners(x, y, w, h, len, color) {
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = 1;
    ctx.beginPath();
    // ЛВ
    ctx.moveTo(x, y + len); ctx.lineTo(x, y); ctx.lineTo(x + len, y);
    // ПВ
    ctx.moveTo(x + w - len, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + len);
    // ПН
    ctx.moveTo(x + w, y + h - len); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - len, y + h);
    // ЛН
    ctx.moveTo(x + len, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - len);
    ctx.stroke();
    ctx.restore();
  }

  /* Карта: белая карта с рангом и мастью. Масти рисуются формами — у шрифтов
     нет глифов ♠♦, а рисовать их кодом честнее, чем вшивать картинки. */
  /* Карта с анимацией:
     fly — 0..1 прилёт из шуза (масштаб + смещение + прозрачность)
     flip — 0..1 переворот вокруг вертикальной оси. 0..0.5 рубашка, 0.5..1 лицо.
     Сжатие по X рисуем масштабом — это и есть «ребро» карты. */
  function card(x, y, w, h, rank, suit, faceUp, fly, flip) {
    const f = fly == null ? 1 : fly;
    if (f <= 0.001) return;

    const fl = flip == null ? (faceUp ? 1 : 0) : flip;
    const squeeze = Math.abs(Math.cos(fl * Math.PI));
    const showFace = fl >= 0.5;

    const scale = 0.55 + 0.45 * f;
    const dx = (1 - f) * (w * 1.35);
    const dy = (1 - f) * (h * 0.85);
    const alpha = 0.15 + 0.85 * f;

    const cw2 = w * scale;
    const ch2 = h * scale;
    const cx2 = x + (w - cw2) / 2 + dx;
    const cy2 = y + (h - ch2) / 2 + dy;

    const edgeW = Math.max(0.8, cw2 * squeeze);
    const ex = cx2 + (cw2 - edgeW) / 2;

    ctx.save();
    ctx.globalAlpha = alpha;

    ctx.fillStyle = T.ink;
    ctx.fillRect(ex + 2, cy2 + 2, edgeW, ch2);

    const r = 3;
    ctx.beginPath();
    roundRect(ex, cy2, edgeW, ch2, Math.min(r, edgeW / 3));

    if (!showFace) {
      // Рубашка должна читаться на столе: заливка светлее грунта,
      // рамка заметная. Иначе карта «исчезает» — проверено на скриншоте.
      ctx.fillStyle = T.text3;
      ctx.globalAlpha = alpha * 0.32;
      ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = T.text3;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.save();
      ctx.beginPath();
      roundRect(ex, cy2, edgeW, ch2, Math.min(r, edgeW / 3));
      ctx.clip();
      ctx.strokeStyle = T.text3;
      ctx.globalAlpha = alpha * 0.30;
      ctx.lineWidth = 1;
      for (let i = -ch2; i < edgeW + ch2; i += 6) {
        ctx.beginPath();
        ctx.moveTo(ex + i, cy2);
        ctx.lineTo(ex + i + ch2, cy2 + ch2);
        ctx.stroke();
      }
      ctx.globalAlpha = alpha;
      ctx.restore();
    } else {
      ctx.fillStyle = T.text;
      ctx.fill();
      ctx.strokeStyle = T.ink;
      ctx.lineWidth = 1;
      ctx.stroke();

      if (edgeW > 12) {
        const sx = edgeW / cw2;
        ctx.save();
        ctx.translate(ex, cy2);
        ctx.scale(sx, 1);
        const rankSize = Math.round(ch2 * 0.34);
        ctx.font = `600 ${rankSize}px ${T.sans}`;
        ctx.fillStyle = T.ink;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(rank, cw2 * 0.12, ch2 * 0.08);
        drawSuit(cw2 * 0.5, ch2 * 0.66, Math.min(cw2, ch2) * 0.26, suit);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function drawSuit(cx, cy, s, suit) {
    ctx.save();
    ctx.fillStyle = T.ink;
    ctx.beginPath();
    if (suit === '♠') {
      // пика: два лепестка + ножка
      ctx.moveTo(cx, cy - s);
      ctx.bezierCurveTo(cx + s * 0.9, cy - s * 0.15, cx + s * 0.55, cy + s * 0.45, cx, cy + s * 0.15);
      ctx.bezierCurveTo(cx - s * 0.55, cy + s * 0.45, cx - s * 0.9, cy - s * 0.15, cx, cy - s);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.28, cy + s * 0.42);
      ctx.lineTo(cx + s * 0.28, cy + s * 0.42);
      ctx.lineTo(cx + s * 0.16, cy + s * 0.85);
      ctx.lineTo(cx - s * 0.16, cy + s * 0.85);
      ctx.closePath();
      ctx.fill();
    } else if (suit === '♦') {
      // бубна: ромб
      ctx.moveTo(cx, cy - s);
      ctx.lineTo(cx + s * 0.62, cy);
      ctx.lineTo(cx, cy + s);
      ctx.lineTo(cx - s * 0.62, cy);
      ctx.closePath();
      ctx.fill();
    } else if (suit === '♥') {
      // черва: два круга + треугольник
      ctx.moveTo(cx, cy + s * 0.85);
      ctx.bezierCurveTo(cx - s * 1.1, cy + s * 0.05, cx - s * 0.55, cy - s * 0.85, cx, cy - s * 0.3);
      ctx.bezierCurveTo(cx + s * 0.55, cy - s * 0.85, cx + s * 1.1, cy + s * 0.05, cx, cy + s * 0.85);
      ctx.fill();
    } else if (suit === '♣') {
      // трефа: три круга + ножка
      for (const [dx, dy] of [[0, -s * 0.45], [-s * 0.45, s * 0.2], [s * 0.45, s * 0.2]]) {
        ctx.beginPath();
        ctx.arc(cx + dx, cy + dy, s * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.28, cy + s * 0.35);
      ctx.lineTo(cx + s * 0.28, cy + s * 0.35);
      ctx.lineTo(cx + s * 0.16, cy + s * 0.85);
      ctx.lineTo(cx - s * 0.16, cy + s * 0.85);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
  }

  /* ── главная отрисовка ── */

  /* Фишка: круг с ободком и номиналом. Крупная — светлая. */
  function chip(x, y, r, value, big) {
    ctx.save();
    ctx.fillStyle = T.ink;
    ctx.beginPath();
    ctx.arc(x + 1.5, y + 1.5, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = big ? T.text : T.ink3;
    ctx.fill();
    ctx.strokeStyle = big ? T.text : T.line2;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x, y, r * 0.68, 0, Math.PI * 2);
    ctx.strokeStyle = big ? T.ink : T.line;
    ctx.lineWidth = 0.8;
    ctx.stroke();

    if (r > 6) {
      ctx.font = '600 ' + Math.round(r * 0.78) + 'px ' + T.mono;
      ctx.fillStyle = big ? T.ink : T.text2;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(value, x, y + 0.5);
    }
    ctx.restore();
  }

  /* Стек фишек на боксе, без случайности: раскладка детерминирована. */
  function chipStack(cx, cy, count, r) {
    const perRow = 3;
    const gap = r * 1.9;
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / perRow);
      const col = i % perRow;
      const x = cx + (col - (perRow - 1) / 2) * gap;
      const y = cy - row * (r * 0.55);
      chip(x, y, r, '1', true);
    }
  }

  function draw(state) {
    if (!ctx) return;

    const w = LW(), h = LH();
    ctx.clearRect(0, 0, w, h);

    rect(0, 0, w, h, T.ink2);

    const anim = state.anim || { arrive: {}, flip: 0, pay: 0, seal: 0 };
    const padX = 12;
    const padY = 10;

    /* ───── Верхняя служебная строка (высота 26) ───── */
    const headH = 26;
    const recPulse = 0.55 + 0.45 * Math.abs(Math.sin(state.t / 380));
    ctx.save();
    ctx.globalAlpha = state.roundClosed ? 0.2 : recPulse;
    ctx.fillStyle = T.seal;
    ctx.beginPath();
    ctx.arc(padX + 4, padY + 8, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    text('REC', padX + 12, padY + 12, { size: 10, color: T.text2, spacing: 1.4 });
    text('CAM 1', padX + 48, padY + 12, { size: 10, color: T.text3, spacing: 1.2 });

    const phaseLabel = {
      idle: 'ОЖИДАНИЕ', betting: 'ПРИЁМ СТАВОК', dealing: 'РАЗДАЧА',
      reveal: 'ВСКРЫТИЕ', payout: 'ВЫПЛАТА', closed: 'ЗАПИСЬ',
    }[state.phase] || '';
    text(phaseLabel, w - padX, padY + 12, { size: 9, color: T.text4 || T.text3, align: 'right', spacing: 1.2 });

    line(padX, padY + headH - 6, w - padX, padY + headH - 6, T.line);

    /* ───── Подвал (высота 32) ───── */
    const footH = 32;
    const footY = h - padY - 6;
    const footLineY = h - footH;
    line(padX, footLineY, w - padX, footLineY, T.line);

    text('ШУЗ', padX, footY, { size: 9, color: T.text3, spacing: 1 });
    text(state.shoe + '/416', padX + 30, footY, { size: 11, color: T.text2 });

    const barW = 40;
    const bx = padX + 84;
    if (bx + barW < w - 86) {
      rect(bx, footY - 6, barW, 3, T.ink3);
      rect(bx, footY - 6, Math.max(1, barW * ((416 - state.shoe) / 416)), 3, T.text3);
    }

    text(window.TIMELINE.timecode(state.t), w - padX, footY, {
      size: 11, color: T.text2, align: 'right',
    });
    text('TC', w - padX, footY - 11, { size: 8, color: T.text3, align: 'right', spacing: 1 });

    /* ───── Стол: всё между шапкой и подвалом ───── */
    const tableTop = padY + headH;
    const tableH = footLineY - tableTop - 4;
    const tableW = w - padX * 2;
    rect(padX, tableTop, tableW, tableH, T.ink);

    // Дальний борт
    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = T.line;
    ctx.lineWidth = 1;
    ctx.moveTo(padX + 8, tableTop + tableH - 12);
    ctx.quadraticCurveTo(w / 2, tableTop + tableH + 12, w - padX - 8, tableTop + tableH - 12);
    ctx.stroke();
    ctx.restore();

    /* ── Вертикальная сетка стола: две линии ── */
    ctx.save();
    ctx.strokeStyle = T.line;
    ctx.setLineDash([2, 5]);
    for (const frac of [1 / 3, 2 / 3]) {
      const x = padX + tableW * frac;
      ctx.beginPath();
      ctx.moveTo(x, tableTop + 8);
      ctx.lineTo(x, tableTop + tableH - 20);
      ctx.stroke();
    }
    ctx.restore();

    /* ── Карты: высота стола делится на зоны ── */
    const labelH = 12;                       // подпись «ДРАКОН»
    const statusH = 14;                      // «ПРИЁМ СТАВОК»
    const resH = state.winner ? 32 : 18;     // строка результата
    const cardZoneTop = tableTop + labelH + 2;
    const cardZoneH = tableH - labelH - statusH - resH - 6;

    const cw = Math.max(32, Math.min(66, (tableW - 92) / 2, cardZoneH / 1.42));
    const ch = cw * 1.42;
    const cy = cardZoneTop + Math.max(0, (cardZoneH - ch) / 2);
    const dragonX = padX + 10;
    const tigerX = w - padX - 10 - cw;

    text('ДРАКОН', dragonX + cw / 2, tableTop + labelH - 2, {
      size: 8, color: T.text3, align: 'center', spacing: 0.8,
    });
    text('ТИГР', tigerX + cw / 2, tableTop + labelH - 2, {
      size: 8, color: T.text3, align: 'center', spacing: 0.8,
    });

    if (state.cards.dragon) {
      card(dragonX, cy, cw, ch, state.cards.dragon[0], state.cards.dragon.slice(1), false,
        anim.arrive.dragon, anim.flip);
    } else {
      ctx.save();
      ctx.strokeStyle = T.line;
      ctx.setLineDash([2, 4]);
      ctx.strokeRect(dragonX + 0.5, cy + 0.5, cw - 1, ch - 1);
      ctx.restore();
    }

    if (state.cards.tiger) {
      card(tigerX, cy, cw, ch, state.cards.tiger[0], state.cards.tiger.slice(1), false,
        anim.arrive.tiger, anim.flip);
    } else {
      ctx.save();
      ctx.strokeStyle = T.line;
      ctx.setLineDash([2, 4]);
      ctx.strokeRect(tigerX + 0.5, cy + 0.5, cw - 1, ch - 1);
      ctx.restore();
    }

    /* ── Боксы ставок между картами ── */
    const midX = dragonX + cw + 10;
    const midW = tigerX - 10 - midX;
    if (midW > 46) {
      const bw = midW / 3 - 2;
      const zones = [
        { key: 'dragon', label: 'ДРАКОН', x: midX },
        { key: 'tie', label: 'НИЧЬЯ', x: midX + midW / 3 },
        { key: 'tiger', label: 'ТИГР', x: midX + (midW / 3) * 2 },
      ];
      for (const z of zones) {
        const amount = state.bets[z.key] || 0;
        const active = amount > 0.004;
        const isWin = state.winner === z.key && state.payoutTarget > 0;

        rect(z.x, cy, bw, ch, active ? T.ink3 : null, active ? T.line2 : T.line);

        if (isWin) {
          const p = 0.55 + 0.45 * Math.abs(Math.sin(state.t / 220));
          ctx.save();
          ctx.globalAlpha = p;
          rect(z.x, cy, bw, ch, null, T.text, 2);
          ctx.restore();
        }

        text(z.label, z.x + bw / 2, cy + 10, {
          size: 7, color: active ? T.text2 : T.text3, align: 'center', spacing: 0.5,
        });

        if (active) {
          const n = Math.min(4, Math.max(1, Math.round(amount / 0.25)));
          const r = Math.max(3.5, Math.min(6.5, bw * 0.12, ch * 0.11));
          chipStack(z.x + bw / 2, cy + ch * 0.64, n, r);
        }
      }

      text(state.betsClosed ? 'СТАВКИ ЗАКРЫТЫ' : 'ПРИЁМ СТАВОК',
        midX + midW / 2, cy + ch + statusH - 3, {
          size: 8, color: state.betsClosed ? T.text3 : T.text2, align: 'center', spacing: 1,
        });
    }

    /* ── Строка результата прижата к низу стола ── */
    const resY = tableTop + tableH - (state.winner ? 16 : 6);
    if (state.winner) {
      const label = state.winner === 'dragon' ? 'ДРАКОН'
        : state.winner === 'tiger' ? 'ТИГР' : 'НИЧЬЯ';
      text(label + ' ПОБЕЖДАЕТ · ВЫПЛАТА ' + state.payout.toFixed(2), w / 2, resY, {
        size: 11, color: T.text, align: 'center', font: T.sans, weight: '600', spacing: 0.8,
      });
    } else if (state.roundOpen) {
      text('РАУНД R-04 · ' + state.shoe + '/416', w / 2, resY, {
        size: 8, color: T.text3, align: 'center', spacing: 1.2,
      });
    }

    /* ── Рамка и печать ── */
    corners(5, 5, w - 10, h - 10, 10, T.line2);

    if (state.roundClosed) {
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-0.06);
      const bw2 = 140, bh2 = 24;
      ctx.strokeStyle = T.text3;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-bw2 / 2, -bh2 / 2, bw2, bh2);
      ctx.font = '600 12px ' + T.display;
      ctx.fillStyle = T.text2;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('РАУНД ЗАКРЫТ', 0, 0);
      ctx.restore();
    }
  }

  return { mount, resize, draw, readTokens };
})();

window.Feed = Feed;
