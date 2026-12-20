/* =========================================================================
   X告知用スケジュール画像（1920×1080）を data/schedule.json から描く。
   要件定義書「追加要件A」。ライブラリは使わない（canvas と fetch だけ）。
   JSON の文字は fillText でだけ描き、HTML として扱わない。
   ========================================================================= */
(function () {
  'use strict';

  var W = 1920, H = 1080;
  var LEFT = 68, RIGHT = 1852;

  var C = {
    paper: '#F5F1E8', ink: '#23201A', muted: '#565048', hair: '#D8D0BE', purple: '#69508C'
  };
  var KIND = {
    radio: { color: '#69508C', label: 'ラジオ' },
    sing:  { color: '#A3456B', label: '歌枠' },
    act:   { color: '#3F6491', label: '声劇' },
    game:  { color: '#4F7A73', label: 'ゲーム' },
    vlog:  { color: '#3A6B30', label: '旅・Vlog' },
    sp:    { color: '#755E26', label: '特番' }
  };
  var KIND_ORDER = ['radio', 'sing', 'act', 'game', 'vlog', 'sp'];
  /* 限定配信の見分け方（Q-A1）: 番組名にこの言葉を含む日 */
  var LIMITED_WORDS = ['FC限定', '会員限定', 'ファンクラブ', 'FC握手会', 'メンバー限定', 'メン限'];
  /* 2本立ての見分け方（Q-A4）: 「／」の直後に 時:分〜 が続く位置で分ける */
  var DOUBLE_RE = /／\s*([0-9]{1,2}:[0-9]{2})〜\s*/;

  var JP = '"Noto Sans JP", sans-serif';
  var NUM = '"Inter", "Noto Sans JP", sans-serif';
  var FONT_TIMEOUT = 10000;

  var canvas = document.getElementById('canvas');
  var ctx = canvas.getContext('2d');
  var statusEl = document.getElementById('status');
  var preview = document.getElementById('preview');
  var button = document.getElementById('download');
  var fileName = 'AWR_schedule.png';

  function setStatus(text, warn) {
    statusEl.textContent = text;
    statusEl.className = 'status' + (warn ? ' warn' : '');
  }

  function font(weight, size, family) { return weight + ' ' + size + 'px ' + family; }

  /* 字間を空けて描く（canvas の letterSpacing に頼らない） */
  function spacedWidth(text, spacing) {
    var w = 0;
    for (var i = 0; i < text.length; i++) w += ctx.measureText(text[i]).width + (i ? spacing : 0);
    return w;
  }
  function drawSpaced(text, x, y, spacing, align) {
    var w = spacedWidth(text, spacing);
    var cx = align === 'right' ? x - w : x;
    for (var i = 0; i < text.length; i++) {
      ctx.fillText(text[i], cx, y);
      cx += ctx.measureText(text[i]).width + spacing;
    }
    return w;
  }

  /* ---------------- データの解釈 ---------------- */
  function splitDouble(day) {
    var t = String(day.title || '');
    var m = DOUBLE_RE.exec(t);
    if (!m) return [{ time: day.time || '', title: t, kind: day.kind, genre: day.genre || '' }];
    return [
      { time: day.time || '', title: t.slice(0, m.index).trim(), kind: day.kind },
      { time: m[1], title: t.slice(m.index + m[0].length).trim(), kind: day.kind2 || day.kind }
    ];
  }

  function isLimited(day) {
    var t = String(day.title || '');
    return LIMITED_WORDS.some(function (w) { return t.indexOf(w) !== -1; });
  }

  function mondayOf(range) {
    var m = /([0-9]{4})\.([0-9]{2})\.([0-9]{2})/.exec(String(range || ''));
    return m ? m[1] + '-' + m[2] + '-' + m[3] : null;
  }

  /* ---------------- 長い番組名（Q-A3） ---------------- */
  /* 収まればそのまま。収まらなければ 「」→ 最後の空白 の順で主題と副題に分ける */
  function splitTitle(title, size, maxW) {
    ctx.font = font(500, size, JP);
    if (ctx.measureText(title).width <= maxW) return { main: title, sub: '' };
    var q = /「([^」]+)」/.exec(title);
    if (q) {
      var rest = (title.slice(0, q.index) + ' ' + title.slice(q.index + q[0].length)).replace(/\s+/g, ' ').trim();
      return { main: q[1], sub: rest };
    }
    var cut = -1;
    for (var i = 1; i < title.length; i++) {
      if (/[\s　]/.test(title[i]) && ctx.measureText(title.slice(0, i)).width <= maxW) cut = i;
    }
    if (cut > 0) return { main: title.slice(0, cut).trim(), sub: title.slice(cut).trim() };
    return { main: title, sub: '' };
  }

  /* 幅に収まる大きさ（下限は size の70%）を返す */
  function fitSize(text, weight, size, family, maxW) {
    var s = size, min = Math.round(size * 0.7);
    ctx.font = font(weight, s, family);
    while (s > min && ctx.measureText(text).width > maxW) {
      s -= 1;
      ctx.font = font(weight, s, family);
    }
    return s;
  }

  /* ---------------- 描画 ---------------- */
  function drawBackground() {
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, W, H);
    /* 薄い斜線の模様（Q-A5） */
    ctx.save();
    ctx.strokeStyle = 'rgba(35,32,26,0.035)';
    ctx.lineWidth = 1.5;
    for (var x = -H; x < W; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, H);
      ctx.lineTo(x + H, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHeader(data, logo) {
    if (logo) {
      var boxW = 320, boxH = 150;
      var r = Math.min(boxW / logo.naturalWidth, boxH / logo.naturalHeight);
      var lw = logo.naturalWidth * r, lh = logo.naturalHeight * r;
      ctx.drawImage(logo, LEFT, 48 + (boxH - lh) / 2, lw, lh);
    }
    ctx.fillStyle = C.purple;
    ctx.font = font(700, 34, JP);
    ctx.textBaseline = 'alphabetic';
    drawSpaced('WEEKLY SCHEDULE', RIGHT, 122, 9, 'right');

    ctx.fillStyle = C.ink;
    ctx.font = font(700, 64, JP);
    ctx.textAlign = 'right';
    ctx.fillText(String(data.range || ''), RIGHT, 190);
    ctx.textAlign = 'left';

    ctx.fillStyle = C.ink;
    ctx.fillRect(LEFT, 218, RIGHT - LEFT, 3);
  }

  var ROW_TOP = 246, ROW_H = 101;
  var X_DATE = 90, X_TIME = 300, X_TITLE = 458;
  var TITLE_W = RIGHT - X_TITLE - 10;

  function drawProgram(p, top, height, size) {
    var mid = top + height / 2;
    /* 色の棒 */
    var k = KIND[p.kind] || KIND.radio;
    ctx.fillStyle = k.color;
    var pad = height >= ROW_H ? 14 : 5;   /* 2段の日は棒を長めにして番組ごとの色を見分けやすくする */
    ctx.fillRect(LEFT, top + pad, 6, height - pad * 2);

    /* 時刻 */
    ctx.fillStyle = C.purple;
    ctx.font = font(500, size, JP);
    ctx.textBaseline = 'middle';
    if (p.time) ctx.fillText(p.time, X_TIME, mid);

    /* 番組名（主題と副題） */
    var parts = splitTitle(p.title, size, TITLE_W);
    var hasSecond = parts.sub || (p.genre && height >= ROW_H);
    var subSize = Math.round(size * 0.56);
    var mainSize = fitSize(parts.main, 500, size, JP, TITLE_W);
    ctx.fillStyle = C.ink;
    ctx.font = font(500, mainSize, JP);
    if (hasSecond && height >= ROW_H) {
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(parts.main, X_TITLE, top + height * 0.56);
      ctx.fillStyle = C.muted;
      var second = parts.sub || p.genre;
      var s2 = fitSize(second, 400, subSize, JP, TITLE_W);
      ctx.font = font(400, s2, JP);
      ctx.fillText(second, X_TITLE, top + height * 0.56 + s2 + 8);
    } else if (parts.sub) {
      /* 2段の日の半分の高さ: 主題の後ろに副題を小さく並べる */
      ctx.textBaseline = 'middle';
      ctx.fillText(parts.main, X_TITLE, mid);
      var mw = ctx.measureText(parts.main).width;
      ctx.fillStyle = C.muted;
      var s3 = fitSize(parts.sub, 400, subSize, JP, Math.max(TITLE_W - mw - 20, 80));
      ctx.font = font(400, s3, JP);
      ctx.fillText(parts.sub, X_TITLE + mw + 20, mid + 2);
    } else {
      ctx.textBaseline = 'middle';
      ctx.fillText(parts.main, X_TITLE, mid);
    }
    ctx.textBaseline = 'alphabetic';
  }

  function drawDay(day, i) {
    var top = ROW_TOP + i * ROW_H;
    ctx.fillStyle = C.hair;
    ctx.fillRect(LEFT, top, RIGHT - LEFT, 1.5);

    /* 日付と曜日 */
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = day.off ? C.muted : C.ink;
    ctx.font = font(700, 60, NUM);
    var base = top + ROW_H / 2 + 22;
    ctx.fillText(String(day.date || ''), X_DATE, base);
    var dw = ctx.measureText(String(day.date || '')).width;
    ctx.font = font(700, 26, JP);
    drawSpaced(String(day.dow || ''), X_DATE + dw + 16, base, 4, 'left');

    if (day.off) {
      ctx.fillStyle = C.muted;
      ctx.font = font(400, 44, JP);
      ctx.textBaseline = 'middle';
      ctx.fillText(String(day.off), X_TITLE, top + ROW_H / 2);
      ctx.textBaseline = 'alphabetic';
      return;
    }
    var progs = splitDouble(day);
    if (progs.length === 1) {
      drawProgram(progs[0], top, ROW_H, 44);
    } else {
      drawProgram(progs[0], top, ROW_H / 2, 34);
      drawProgram(progs[1], top + ROW_H / 2, ROW_H / 2, 34);
    }
  }

  function legendItems(days) {
    var live = days.filter(function (d) { return !d.off && d.title; });
    if (live.length && live.every(isLimited)) {
      return [{ color: (KIND[live[0].kind] || KIND.sp).color, label: '限定配信' }];
    }
    var seen = {};
    live.forEach(function (d) {
      splitDouble(d).forEach(function (p) { if (KIND[p.kind]) seen[p.kind] = true; });
    });
    return KIND_ORDER.filter(function (k) { return seen[k]; })
      .map(function (k) { return { color: KIND[k].color, label: KIND[k].label }; });
  }

  function drawFooter(days) {
    var bottom = ROW_TOP + 7 * ROW_H;
    ctx.fillStyle = C.hair;
    ctx.fillRect(LEFT, bottom, RIGHT - LEFT, 1.5);
    ctx.fillStyle = C.ink;
    ctx.fillRect(LEFT, 974, RIGHT - LEFT, 2);

    var x = LEFT, y = 1030;
    ctx.font = font(400, 26, JP);
    ctx.textBaseline = 'alphabetic';
    legendItems(days).forEach(function (it) {
      ctx.fillStyle = it.color;
      ctx.fillRect(x, y - 20, 18, 18);
      ctx.fillStyle = C.muted;
      ctx.fillText(it.label, x + 30, y);
      x += 30 + ctx.measureText(it.label).width + 36;
    });

    ctx.fillStyle = C.ink;
    ctx.font = font(700, 32, NUM);
    drawSpaced('IWRV.NET', RIGHT, y, 8, 'right');
  }

  function draw(data, logo) {
    var days = Array.isArray(data.days) ? data.days.slice(0, 7) : [];
    drawBackground();
    drawHeader(data, logo);
    days.forEach(drawDay);
    drawFooter(days);
  }

  /* ---------------- 読み込み ---------------- */
  function loadJSON(path) {
    return fetch(path + '?ts=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('番組表（data/schedule.json）を読み込めませんでした（' + r.status + '）');
      return r.json();
    });
  }

  function loadLogo(path) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };   /* ロゴが無くても画像は作る */
      img.src = path;
    });
  }

  /* 日本語フォントは文字ごとに分けて配信されるので、描く文字を渡して読み込む */
  function loadFonts(data) {
    if (!document.fonts || !document.fonts.load) return Promise.resolve(true);
    var text = 'WEEKLY SCHEDULE IWRV.NET 0123456789:.— ／〜限定配信おやすみ未定';
    Object.keys(KIND).forEach(function (k) { text += KIND[k].label; });
    text += String(data.range || '');
    (data.days || []).forEach(function (d) {
      text += [d.date, d.dow, d.time, d.title, d.genre, d.off].join(' ');
    });
    var jobs = [400, 500, 700].map(function (w) { return document.fonts.load(w + ' 40px "Noto Sans JP"', text); })
      .concat([600, 700].map(function (w) { return document.fonts.load(w + ' 40px "Inter"', '0123456789IWRV.NET'); }));
    var timeout = new Promise(function (resolve) { setTimeout(function () { resolve(false); }, FONT_TIMEOUT); });
    return Promise.race([Promise.all(jobs).then(function () { return true; }), timeout]);
  }

  var base = '../../';
  var logoNote = '';
  loadJSON(base + 'data/schedule.json').then(function (data) {
    var monday = mondayOf(data.range);
    if (monday) fileName = 'AWR_schedule_' + monday + '.png';
    return Promise.all([loadFonts(data), loadLogo(base + 'images/awr-logo.png')]).then(function (r) {
      if (!r[1]) logoNote = ' ロゴ画像（images/awr-logo.png）が見つからないため、ロゴなしで描いています。';
      draw(data, r[1]);
      preview.src = canvas.toDataURL('image/png');
      preview.hidden = false;
      button.disabled = false;
      if (r[0]) setStatus('できました（' + fileName + '）。' + logoNote, !!logoNote);
      else setStatus('フォントの読み込みが10秒で終わらなかったため、代わりのフォントで描いています。再読み込みしてください。' + logoNote, true);
    });
  }).catch(function (e) {
    setStatus(e.message || '画像を作れませんでした', true);
  });

  button.addEventListener('click', function () {
    canvas.toBlob(function (blob) {
      if (!blob) return;
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    }, 'image/png');
  });
})();
