/* =========================================================================
   藍・W・楽歌 Official Site — 共通スクリプト
   - ハンバーガーメニュー（Escape・フォーカス復帰つき）
   - data/schedule.json から番組表を描画（PC=表 / スマホ=リスト）
   - data/updates.json から更新情報を描画
   - data/recommend.json からおすすめ動画を描画
   - data/works.json から実績の数字を描画（トップと business/）
   - data/travel.json から旅行記の最新話のリンクを差し替え（トップ #doors）
   - GA4 イベント送信
   DOM生成は textContent のみ。innerHTML へ外部データを流し込まないこと。
   ========================================================================= */
(function () {
  'use strict';

  /* ---------------- ナビ ---------------- */
  var nav = document.getElementById('siteNav');
  if (nav) {
    var burger = nav.querySelector('.burger');
    var menu = nav.querySelector('.nav-menu');

    var setOpen = function (open) {
      nav.setAttribute('data-open', String(open));
      if (burger) {
        burger.setAttribute('aria-expanded', String(open));
        burger.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
      }
    };

    if (burger) {
      burger.addEventListener('click', function () {
        setOpen(nav.getAttribute('data-open') !== 'true');
      });
    }
    if (menu) {
      menu.querySelectorAll('a').forEach(function (a) {
        a.addEventListener('click', function () { setOpen(false); });
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.getAttribute('data-open') === 'true') {
        setOpen(false);
        if (burger) burger.focus();
      }
    });
  }

  /* ---------------- 文字サイズ切替 ---------------- */
  (function () {
    var btns = document.querySelectorAll('.fs-btn');
    if (!btns.length) return;
    var root = document.documentElement;

    var apply = function (size, persist) {
      root.setAttribute('data-fontsize', size);
      btns.forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-fontsize') === size));
      });
      if (persist) { try { localStorage.setItem('awr-fontsize', size); } catch (e) {} }
    };

    var saved = null;
    try { saved = localStorage.getItem('awr-fontsize'); } catch (e) {}
    apply(saved === 'l' ? 'l' : 'm', false);   /* 旧「小」の保存値は標準に戻す */

    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        apply(b.getAttribute('data-fontsize'), true);
      });
    });
  })();

  /* ---------------- GA4 ---------------- */
  document.addEventListener('click', function (event) {
    var link = event.target.closest('[data-analytics-event]');
    if (!link || typeof window.gtag !== 'function') return;
    var name = link.getAttribute('data-analytics-event');
    if (!/^[a-z][a-z0-9_]{0,39}$/.test(name)) return;
    window.gtag('event', name, {
      link_text: link.textContent.trim().replace(/\s+/g, ' ').slice(0, 100),
      link_url: link.href || ''
    });
  });

  /* ---------------- 小さなDOMヘルパ ---------------- */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    return n;
  }

  function getJSON(path) {
    return fetch(path + '?ts=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('load failed: ' + path);
      return r.json();
    });
  }

  var SAFE_HREF = /^(?:#|\/(?!\/)|https?:\/\/)/;
  var DOW_JP = ['日', '月', '火', '水', '木', '金', '土'];

  /* range の先頭日を週の起点として、まだ始まっていない最初の放送を出す。
     放送時刻は日本時間なので、閲覧者の端末のタイムゾーンに関係なくJSTで判定する */
  function renderNextOnAir(data) {
    var node = document.getElementById('nextOnAir');
    if (!node) return;

    var m = /(\d{4})\.(\d{2})\.(\d{2})/.exec(String(data.range || ''));
    if (!m) return;

    var JST_OFFSET = 9 * 60 * 60 * 1000;
    var now = Date.now();
    var found = null;

    (Array.isArray(data.days) ? data.days : []).forEach(function (d, i) {
      if (found || d.off) return;
      var hm = /^(\d{1,2}):(\d{2})$/.exec(String(d.time || ''));
      if (!hm) return;                       /* 「未定」などは対象外 */
      /* JSTの日時をUTCの値として組み立て、9時間引いて実際の時刻にする */
      var jst = Date.UTC(+m[1], +m[2] - 1, +m[3] + i, +hm[1], +hm[2]);
      if (isNaN(jst)) return;
      if (jst - JST_OFFSET > now) found = { jst: new Date(jst), day: d };
    });

    if (!found) { node.textContent = '次回の放送は準備中です'; return; }

    var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    node.textContent =
      p2(found.jst.getUTCMonth() + 1) + '.' + p2(found.jst.getUTCDate()) +
      ' ' + DOW_JP[found.jst.getUTCDay()] +
      ' ' + found.day.time + ' ／ ' + (found.day.title || '');
  }

  var KIND_CLASS = { radio: 'radio', sing: 'sing', act: 'act', game: 'game', vlog: 'vlog', sp: 'sp' };
  var KIND_SWATCH = {
    radio: 'sw-radio', sing: 'sw-sing', act: 'sw-act',
    game: 'sw-game', vlog: 'sw-vlog', sp: 'sw-sp'
  };

  /* 番組名。url（https のみ）があれば配信ページへのリンクにする */
  var SAFE_STREAM_URL = /^https:\/\/[^\s"'<>]+$/;
  function titleNode(tag, d) {
    var node = el(tag, 'ttl');
    var title = d.title || '';
    if (d.url && SAFE_STREAM_URL.test(String(d.url))) {
      var a = el('a', null, title);
      a.href = d.url;
      a.target = '_blank';
      a.rel = 'noopener';
      a.setAttribute('data-analytics-event', 'schedule_stream_click');
      node.appendChild(a);
    } else {
      node.textContent = title;
    }
    return node;
  }

  /* ---------------- 番組表 ---------------- */
  function renderWeek(data) {
    var days = Array.isArray(data.days) ? data.days : [];
    if (!days.length) return;

    renderNextOnAir(data);

    var period = document.getElementById('weekPeriod');
    if (period && data.range) period.textContent = data.range;
    var issue = document.getElementById('issueRange');
    if (issue && data.range) issue.textContent = data.range + ' ／ WEEKLY SCHEDULE';

    /* PC：7列の表 */
    var week = document.getElementById('week');
    if (week) {
      week.textContent = '';
      days.forEach(function (d) {
        var cell = el('div', 'day' + (d.off ? ' off' : ''));
        var head = el('div', 'day-head');
        head.appendChild(el('span', 'd', d.date));
        head.appendChild(el('span', 'w', d.dow));
        cell.appendChild(head);

        if (d.off) {
          cell.appendChild(el('p', 'off-txt', d.off));
        } else {
          var prog = el('div', 'prog ' + (KIND_CLASS[d.kind] || 'radio'));
          if (d.time) prog.appendChild(el('div', 'time', d.time));
          prog.appendChild(titleNode('div', d));
          if (d.genre) prog.appendChild(el('div', 'gen', d.genre));
          cell.appendChild(prog);
        }
        week.appendChild(cell);
      });
    }

    /* スマホ：放送のある日だけを1行ずつ並べ、おやすみ・未定の日は最後の1行にまとめる */
    var list = document.getElementById('weekList');
    if (list) {
      list.textContent = '';
      days.forEach(function (d) {
        if (d.off) return;
        var li = document.createElement('li');
        var row = el('div', 'row');
        row.appendChild(el('span', 'date', d.date));
        row.appendChild(el('span', 'dow', d.dow || ''));
        row.appendChild(el('span', 'time', d.time || ''));
        row.appendChild(titleNode('span', d));
        var dot = el('span', 'dot ' + (KIND_SWATCH[d.kind] || 'sw-radio'));
        dot.setAttribute('aria-hidden', 'true');
        row.appendChild(dot);
        li.appendChild(row);
        list.appendChild(li);
      });

      var rest = summarizeOff(days);
      if (rest) {
        var li = el('li', 'off rest');
        var row = el('div', 'row');
        row.appendChild(el('span', 'lbl', 'ほかの日'));
        row.appendChild(el('span', 'ttl', rest));
        li.appendChild(row);
        list.appendChild(li);
      }
    }
  }

  /* 放送のない日を「5日 おやすみ ／ 6〜10日 未定」の形にまとめる。
     同じ理由が続く日は「6〜10日」と範囲にし、理由ごとに並べる */
  function summarizeOff(days) {
    var groups = [];          /* [{ label, ranges:[[from,to],...] }] 先に出た理由の順 */
    var byLabel = {};
    var prev = null;          /* 直前の日が同じ理由の放送なし日なら、その範囲 */
    days.forEach(function (d, i) {
      if (!d.off) { prev = null; return; }
      var label = String(d.off);
      var g = byLabel[label];
      if (!g) { g = byLabel[label] = { label: label, ranges: [] }; groups.push(g); }
      if (prev && prev.label === label && prev.index === i - 1) {
        prev.range[1] = d.date;
      } else {
        var range = [d.date, d.date];
        g.ranges.push(range);
        prev = { label: label, range: range };
      }
      prev.index = i;
    });
    return groups.map(function (g) {
      return g.ranges.map(function (r) {
        return (r[0] === r[1] ? r[0] : r[0] + '〜' + r[1]) + '日';
      }).join('・') + ' ' + g.label;
    }).join(' ／ ');
  }

  /* ---------------- 更新情報 ----------------
     表示用の日付（2026.12.19）は date から作る（displayDate は読まない）。
     日付の新しい順に並べ替えてから先頭5件を出す。同じ日付はファイルの順のまま */
  var UPDATE_DATE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
  function renderUpdates(data) {
    var items = Array.isArray(data.items)
      ? data.items.filter(function (i) {
          return i && typeof i.date === 'string' && UPDATE_DATE.test(i.date) && i.text;
        })
      : [];
    items = items.map(function (item, index) { return { item: item, index: index }; })
      .sort(function (a, b) {
        if (a.item.date !== b.item.date) return a.item.date < b.item.date ? 1 : -1;
        return a.index - b.index;
      })
      .map(function (x) { return x.item; })
      .slice(0, 5);
    if (!items.length) return;

    var list = document.getElementById('updatesList');
    if (!list) return;
    list.textContent = '';

    items.forEach(function (item) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = SAFE_HREF.test(item.href || '') ? item.href : '#site-updates';

      var time = document.createElement('time');
      time.dateTime = item.date;
      time.textContent = item.date.replace(/-/g, '.');

      var arrow = el('span', 'arrow', '→');
      arrow.setAttribute('aria-hidden', 'true');

      a.appendChild(time);
      a.appendChild(el('span', null, item.text));
      a.appendChild(arrow);
      li.appendChild(a);
      list.appendChild(li);
    });
  }

  /* ---------------- おすすめ動画（data/recommend.json） ----------------
     YouTube の URL から動画ID（11文字）を取り出し、サムネイルを組み立てる。
     3件すべてが正しいときだけ作り直し、そうでなければ HTML の予備表示を残す */
  var YT_PATTERNS = [
    /^https:\/\/youtu\.be\/([A-Za-z0-9_-]{11})(?:[?#&/]|$)/,
    /^https:\/\/(?:www\.|m\.)?youtube\.com\/watch\?(?:[^#]*&)?v=([A-Za-z0-9_-]{11})(?:[&#]|$)/,
    /^https:\/\/(?:www\.|m\.)?youtube\.com\/(?:live|shorts)\/([A-Za-z0-9_-]{11})(?:[?#&/]|$)/
  ];
  function youtubeId(url) {
    var s = String(url || '').trim();
    for (var i = 0; i < YT_PATTERNS.length; i++) {
      var m = YT_PATTERNS[i].exec(s);
      if (m) return m[1];
    }
    return null;
  }

  var SAFE_LINK = /^(?:\/(?!\/)|https:\/\/)[^\s"'<>]*$/;

  function renderRecommend(data) {
    var list = document.getElementById('recommendList');
    var items = Array.isArray(data.items) ? data.items : [];
    if (!list || items.length !== 3) return;

    var cards = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i] || {};
      var id = youtubeId(it.url);
      var href = it.href ? String(it.href).trim() : String(it.url || '').trim();
      if (!id || !it.label || !it.title || !it.text || !SAFE_LINK.test(href)) return;  /* 1件でも不正なら予備表示のまま */
      cards.push({ id: id, href: href, label: it.label, title: it.title, text: it.text });
    }

    list.textContent = '';
    cards.forEach(function (c) {
      var li = document.createElement('li');
      var a = el('a', 'card-link show');
      a.href = c.href;
      if (/^https:\/\//.test(c.href)) {
        a.target = '_blank';
        a.rel = 'noopener';
      }
      a.setAttribute('data-analytics-event', 'recommend_click');

      var thumb = el('div', 'thumb');
      var img = document.createElement('img');
      img.src = 'https://i.ytimg.com/vi/' + c.id + '/hqdefault.jpg';
      img.width = 480;
      img.height = 360;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.alt = '';
      thumb.appendChild(img);

      var body = document.createElement('div');
      body.appendChild(el('p', 'en', c.label));
      body.appendChild(el('h3', null, c.title));
      body.appendChild(el('p', 'body', c.text));

      a.appendChild(thumb);
      a.appendChild(body);
      li.appendChild(a);
      list.appendChild(li);
    });
  }

  /* ---------------- 実績の数字（data/works.json） ----------------
     トップ（#worksTop）は top が true の3件、business/（#works）は5件すべて。
     5件・top 3件の条件を満たさないときは HTML の予備表示を残す */
  function statNode(s, withDetail) {
    var cell = el('div', 'stat');
    var v = el('p', s.jp === true ? 'v jp' : 'v', s.value);
    if (s.suffix) {
      var suf = el('span', null, s.suffix);
      suf.style.fontSize = '.66em';
      v.appendChild(suf);
    }
    var k = el('p', 'k', s.label);
    if (withDetail && s.detail) k.appendChild(el('small', null, s.detail));
    cell.appendChild(v);
    cell.appendChild(k);
    return cell;
  }

  function renderWorks(data) {
    var stats = Array.isArray(data.stats) ? data.stats : [];
    var valid = stats.length === 5 && stats.every(function (s) { return s && s.value && s.label; });
    var top = stats.filter(function (s) { return s && s.top === true; });
    if (!valid || top.length !== 3) return;

    var topBox = document.getElementById('worksTop');
    if (topBox) {
      topBox.textContent = '';
      top.forEach(function (s) { topBox.appendChild(statNode(s, false)); });
      var noteTop = document.getElementById('worksNoteTop');
      if (noteTop && data.noteTop) noteTop.textContent = data.noteTop;
    }

    var box = document.getElementById('works');
    if (box) {
      box.textContent = '';
      stats.forEach(function (s) { box.appendChild(statNode(s, true)); });
      var note = document.getElementById('worksNote');
      if (note && data.noteBusiness) note.textContent = data.noteBusiness;
      var asOf = document.getElementById('worksAsOf');
      if (asOf && data.asOf) asOf.textContent = data.asOf;
    }
  }

  /* ---------------- 旅行記の最新話（data/travel.json） ----------------
     トップ #doors の「読む」の a.door-sub（#travelLatest）の文字と href だけを差し替える。
     path は /travel/ で始まり / で終わるものだけ（実在の確認は保存後の検査で行う） */
  var TRAVEL_PATH = /^\/travel\/(?:[a-z0-9-]+\/)*$/;

  function renderTravelLatest(data) {
    var a = document.getElementById('travelLatest');
    var latest = data && data.latest;
    if (!a || !latest) return;
    var name = String(latest.name || '').trim();
    var path = String(latest.path || '').trim();
    if (!name || !TRAVEL_PATH.test(path)) return;
    a.textContent = '最新話：' + name;
    a.href = path;
  }

  /* ---------------- 記事ページ：動画のクリック再生 ---------------- */
  Array.prototype.forEach.call(document.querySelectorAll('.vid-facade'), function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-video');
      if (!id) return;
      var box = btn.parentNode;
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
      f.title = btn.getAttribute('data-title') || '動画';
      f.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
      f.setAttribute('allowfullscreen', '');
      f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      box.replaceChild(f, btn);
    });
  });

  /* ---------------- スマホ固定CTA ----------------
     data-hide-sticky を付けた表紙が見えている間は出さない。
     表紙の主ボタンと並んで、最初の画面でボタンが競合しないようにする */
  (function () {
    var sticky = document.querySelector('.sticky-cta');
    var hero = document.querySelector('[data-hide-sticky]');
    if (!sticky || !hero || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (entries) {
      sticky.setAttribute('data-hidden', String(entries[0].isIntersecting));
    }).observe(hero);
  })();

  /* ---------------- 起動 ---------------- */
  var base = document.body.getAttribute('data-base') || '';

  if (document.getElementById('week') || document.getElementById('weekList')) {
    getJSON(base + 'data/schedule.json').then(renderWeek).catch(function () { /* HTMLの初期値を残す */ });
  }
  if (document.getElementById('updatesList')) {
    getJSON(base + 'data/updates.json').then(renderUpdates).catch(function () { /* 同上 */ });
  }
  if (document.getElementById('recommendList')) {
    getJSON(base + 'data/recommend.json').then(renderRecommend).catch(function () { /* 同上 */ });
  }
  if (document.getElementById('worksTop') || document.getElementById('works')) {
    getJSON(base + 'data/works.json').then(renderWorks).catch(function () { /* 同上 */ });
  }
  if (document.getElementById('travelLatest')) {
    getJSON(base + 'data/travel.json').then(renderTravelLatest).catch(function () { /* 同上 */ });
  }
})();
