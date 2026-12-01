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
  function card(x, y, w, h, rank, suit, faceUp) {
    const r = 3;
    ctx.save();
    // тело
    ctx.beginPath();
    roundRect(x, y, w, h, r);
    if (faceUp) {
      ctx.fillStyle = T.text;
      ctx.fill();
      ctx.strokeStyle = T.ink;
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      ctx.fillStyle = T.ink3;
      ctx.fill();
      ctx.strokeStyle = T.line2;
      ctx.lineWidth = 1;
      ctx.stroke();
      // рубашка: диагональ
      ctx.save();
      ctx.beginPath();
      roundRect(x, y, w, h, r);
      ctx.clip();
      ctx.strokeStyle = T.line;
      ctx.lineWidth = 1;
      for (let i = -h; i < w + h; i += 7) {
        ctx.beginPath();
        ctx.moveTo(x + i, y);
        ctx.lineTo(x + i + h, y + h);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();

    if (!faceUp) return;

    // ранг
    const rankSize = Math.round(h * 0.34);
    ctx.save();
    ctx.font = `600 ${rankSize}px ${T.sans}`;
    ctx.fillStyle = T.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(rank, x + w * 0.12, y + h * 0.08);
    ctx.restore();

    // масть — кодом
    const cx = x + w * 0.5, cy = y + h * 0.66, s = Math.min(w, h) * 0.26;
    drawSuit(cx, cy, s, suit);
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

  function draw(state) {
    if (!ctx) return;

    const w = LW(), h = LH();
    ctx.clearRect(0, 0, w, h);

    // Внутренняя поверхность камеры
    rect(0, 0, w, h, T.ink2);

    const pad = 12;

    // ── Верхняя строка служебных меток ──
    const recPulse = 0.55 + 0.45 * Math.abs(Math.sin(state.t / 420));
    ctx.save();
    ctx.globalAlpha = state.roundClosed ? 0.2 : recPulse;
    ctx.fillStyle = T.seal;
    ctx.beginPath();
    ctx.arc(pad + 4, 15, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    text('REC', pad + 12, 19, { size: 11, color: T.text2, spacing: 1.6 });
    text('CAM 1', pad + 52, 19, { size: 11, color: T.text3, spacing: 1.6 });
    text('1080p25', w - pad, 19, { size: 11, color: T.text3, align: 'right', spacing: 1 });

    line(pad, 28, w - pad, 28, T.line);

    // ── Зона стола ──
    const tableTop = 38;
    const tableH = h - tableTop - 74;
    const tableW = w - pad * 2;
    rect(pad, tableTop, tableW, tableH, T.ink);

    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = T.line;
    ctx.lineWidth = 1;
    ctx.moveTo(pad + 8, tableTop + tableH - 18);
    ctx.quadraticCurveTo(w / 2, tableTop + tableH + 18, w - pad - 8, tableTop + tableH - 18);
    ctx.stroke();
    ctx.restore();

    // ── Две позиции: Дракон слева, Тигр справа ──
    const cardMaxW = 62;
    const cw = Math.min(cardMaxW, (tableW - 110) / 2, (tableH - 60) / 1.42);
    const ch = cw * 1.42;
    const cy = tableTop + 30;
    const dragonX = pad + 16;
    const tigerX = w - pad - 16 - cw;

    text('ДРАКОН', dragonX + cw / 2, cy - 8, { size: 10, color: T.text3, align: 'center', spacing: 1.2 });
    card(dragonX, cy, cw, ch,
      state.cards.dragon ? state.cards.dragon[0] : '',
      state.cards.dragon ? state.cards.dragon.slice(1) : '',
      state.cards.dragon ? state.revealed.dragon : false);

    text('ТИГР', tigerX + cw / 2, cy - 8, { size: 10, color: T.text3, align: 'center', spacing: 1.2 });
    card(tigerX, cy, cw, ch,
      state.cards.tiger ? state.cards.tiger[0] : '',
      state.cards.tiger ? state.cards.tiger.slice(1) : '',
      state.cards.tiger ? state.revealed.tiger : false);

    // ── Центральная зона: ставки ──
    const midX = dragonX + cw + 12;
    const midW = tigerX - 12 - midX;
    if (midW > 50) {
      const zones = [
        { key: 'dragon', label: 'ДРАКОН', x: midX, w: midW / 3 - 3 },
        { key: 'tie', label: 'НИЧЬЯ', x: midX + midW / 3, w: midW / 3 - 3 },
        { key: 'tiger', label: 'ТИГР', x: midX + (midW / 3) * 2, w: midW / 3 - 3 },
      ];
      for (const z of zones) {
        const amount = state.bets[z.key] || 0;
        const active = amount > 0;
        rect(z.x, cy, z.w, ch, active ? T.ink3 : null, active ? T.line2 : T.line);
        text(z.label, z.x + z.w / 2, cy + ch / 2 - 2, {
          size: 9, color: active ? T.text : T.text3, align: 'center', spacing: 0.8,
        });
        if (active) {
          text(amount.toFixed(2), z.x + z.w / 2, cy + ch / 2 + 13, {
            size: 12, color: T.text, align: 'center',
          });
        }
        if (state.winner === z.key) rect(z.x, cy, z.w, ch, null, T.text, 2);
      }
      text(state.betsClosed ? 'СТАВКИ ЗАКРЫТЫ' : 'ПРИЁМ СТАВОК', midX + midW / 2, cy + ch + 16, {
        size: 10, color: state.betsClosed ? T.text3 : T.text2, align: 'center', spacing: 1.4,
      });
    }

    // ── Строка результата ──
    const resY = cy + ch + 38;
    if (state.winner) {
      const label = state.winner === 'dragon' ? 'ДРАКОН' : state.winner === 'tiger' ? 'ТИГР' : 'НИЧЬЯ';
      text(label + ' ПОБЕЖДАЕТ', w / 2, resY, {
        size: 15, color: T.text, align: 'center', font: T.sans, weight: '600', spacing: 1.6,
      });
      text('ВЫПЛАТА ' + state.payout.toFixed(2), w / 2, resY + 17, {
        size: 12, color: T.text2, align: 'center', spacing: 1.2,
      });
    } else {
      text(state.roundOpen ? 'РАУНД ' + state.shoe : 'ОЖИДАНИЕ', w / 2, resY, {
        size: 11, color: T.text3, align: 'center', spacing: 2,
      });
    }

    // ── Нижняя зона: шуз и таймкод ──
    const footY = h - 14;
    line(pad, footY - 14, w - pad, footY - 14, T.line);

    text('ШУЗ', pad, footY, { size: 10, color: T.text3, spacing: 1.2 });
    text(state.shoe + ' / 416', pad + 34, footY, { size: 12, color: T.text2 });

    const barW = 46;
    const bx = pad + 100;
    if (bx + barW < w - 90) {
      rect(bx, footY - 7, barW, 3, T.ink3);
      rect(bx, footY - 7, Math.max(1, barW * (state.shoe / 416)), 3, T.text3);
    }

    text(window.TIMELINE.timecode(state.t), w - pad, footY, {
      size: 12, color: T.text2, align: 'right',
    });
    text('TC', w - pad, footY - 13, { size: 9, color: T.text3, align: 'right', spacing: 1 });

    // Уголки кадра — маркеры кадрирования
    corners(5, 5, w - 10, h - 10, 10, T.line2);

    if (state.roundClosed) {
      text('ЗАПИСЬ ОСТАНОВЛЕНА', w / 2, h / 2 - 4, {
        size: 11, color: T.text3, align: 'center', spacing: 3,
      });
    }
  }

  return { mount, resize, draw, readTokens };
})();

window.Feed = Feed;
