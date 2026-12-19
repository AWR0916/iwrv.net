/* =========================================================================
   AlternativeRadio 番組ページ（/radio/）専用スクリプト
   - data/schedule.json から、次のラジオの放送（kind が radio）を表紙に出す
   - data/radio-pinned.json に特番があればそれを、無ければ data/radio.json の latest を「最新回」に出す
   - data/radio.json の recent からバックナンバーを作り直す
   読めない・形がおかしいときは、HTML の予備表示をそのまま残す。
   DOM生成は textContent のみ。innerHTML へ外部データを流し込まないこと。
   動画のクリック再生は assets/site.js（.vid-facade）が受け持つ。ここでは属性だけを差し替える。
   ========================================================================= */
(function () {
  'use strict';

  var base = document.body.getAttribute('data-base') || '';
  var STREAMS_URL = 'https://www.youtube.com/@i_w_r_v/streams';
  var DOW_JP = ['日', '月', '火', '水', '木', '金', '土'];
  var SAFE_STREAM_URL = /^https:\/\/[^\s"'<>]+$/;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    return n;
  }

  function getJSON(path) {
    return fetch(base + path + '?ts=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('load failed: ' + path);
      return r.json();
    });
  }

  /* assets/site.js の YT_PATTERNS と同じ形 */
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

  /* 「回のタイトル│藍・W・楽歌のAlternative Radio【第40回】 #podcast …」から、回のタイトルだけを取り出す。
     ハッシュタグはページに載せない（2026-12-19 決定） */
  function episodeTitle(title) {
    var s = String(title || '');
    var head = s.split(/[│|｜]/)[0].replace(/[#＃]\S+/g, '').trim();
    return head || s.replace(/[#＃]\S+/g, '').trim();
  }

  function validEpisode(ep) {
    return ep && typeof ep.no === 'number' && ep.no >= 1 && ep.title && youtubeId(ep.url);
  }

  /* ---------------- 次回の放送（data/schedule.json） ----------------
     range の先頭日を週の起点とし、まだ始まっていない最初の radio の放送を出す（日本時間で判定） */
  function renderNext(data) {
    var node = document.getElementById('radioNext');
    var link = document.getElementById('radioNextLink');
    if (!node || !data) return;
    var m = /(\d{4})\.(\d{2})\.(\d{2})/.exec(String(data.range || ''));
    if (!m) return;

    var JST_OFFSET = 9 * 60 * 60 * 1000;
    var now = Date.now();
    var found = null;
    (Array.isArray(data.days) ? data.days : []).forEach(function (d, i) {
      if (found || !d || d.off) return;
      if (d.kind !== 'radio' && d.kind2 !== 'radio') return;
      var hm = /^(\d{1,2}):(\d{2})$/.exec(String(d.time || ''));
      if (!hm) return;
      var jst = Date.UTC(+m[1], +m[2] - 1, +m[3] + i, +hm[1], +hm[2]);
      if (isNaN(jst)) return;
      /* 放送中（開始から30分）も「次回」として出す */
      if (jst - JST_OFFSET + 30 * 60 * 1000 > now) found = { jst: new Date(jst), day: d };
    });
    if (!found) return;  /* 今週の分が終わっていれば、予備表示（毎週月曜…）のまま */

    var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    node.textContent =
      p2(found.jst.getUTCMonth() + 1) + '.' + p2(found.jst.getUTCDate()) +
      ' ' + DOW_JP[found.jst.getUTCDay()] + ' ' + found.day.time +
      (found.day.title ? ' ／ ' + found.day.title : '');
    if (link && found.day.url && SAFE_STREAM_URL.test(String(found.day.url))) {
      link.href = found.day.url;
    } else if (link) {
      link.href = STREAMS_URL;
    }
  }

  /* ---------------- 最新回 ---------------- */
  function renderLatest(pinnedData, radioData) {
    var show = null;
    var pinned = pinnedData && pinnedData.pinned;
    if (pinned && youtubeId(pinned.url)) {
      var t = String(pinned.title || '').trim();
      show = { label: '特別番組', title: t || '特別番組', id: youtubeId(pinned.url), url: String(pinned.url).trim() };
    } else if (radioData && validEpisode(radioData.latest)) {
      var l = radioData.latest;
      show = { label: '第' + l.no + '回', title: episodeTitle(l.title), id: youtubeId(l.url), url: String(l.url).trim() };
    }
    if (!show) return;

    var label = 'AlternativeRadio ' + show.label + ' ' + show.title;
    var play = document.getElementById('radioLatestPlay');
    var thumb = document.getElementById('radioLatestThumb');
    var no = document.getElementById('radioLatestNo');
    var title = document.getElementById('radioLatestTitle');
    var link = document.getElementById('radioLatestLink');
    if (play) {
      play.setAttribute('data-video', show.id);
      play.setAttribute('data-title', label);
      play.setAttribute('aria-label', '動画を再生: ' + label);
    }
    if (thumb) thumb.src = 'https://i.ytimg.com/vi/' + show.id + '/hqdefault.jpg';
    if (no) no.textContent = show.label;
    if (title) title.textContent = show.title;
    if (link) link.href = 'https://youtu.be/' + show.id;
  }

  /* ---------------- バックナンバー ---------------- */
  function renderRecent(radioData) {
    var list = document.getElementById('radioEpisodes');
    var items = radioData && Array.isArray(radioData.recent) ? radioData.recent : [];
    if (!list || !items.length || !items.every(validEpisode)) return;

    list.textContent = '';
    items.slice(0, 3).forEach(function (ep) {
      var id = youtubeId(ep.url);
      var li = document.createElement('li');
      var a = el('a', 'card-link show');
      a.href = 'https://youtu.be/' + id;
      a.target = '_blank';
      a.rel = 'noopener';
      a.setAttribute('data-analytics-event', 'radio_episode_click');

      var box = el('div', 'thumb');
      var img = document.createElement('img');
      img.src = 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg';
      img.width = 480;
      img.height = 360;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.alt = '';
      box.appendChild(img);

      var body = document.createElement('div');
      body.appendChild(el('p', 'en', '第' + ep.no + '回'));
      body.appendChild(el('h3', null, episodeTitle(ep.title)));

      a.appendChild(box);
      a.appendChild(body);
      li.appendChild(a);
      list.appendChild(li);
    });
  }

  /* ---------------- 起動 ---------------- */
  getJSON('data/schedule.json').then(renderNext).catch(function () { /* 予備表示を残す */ });

  var radioP = getJSON('data/radio.json').catch(function () { return null; });
  var pinnedP = getJSON('data/radio-pinned.json').catch(function () { return null; });
  Promise.all([pinnedP, radioP]).then(function (r) {
    renderLatest(r[0], r[1]);
    renderRecent(r[1]);
  });
})();
