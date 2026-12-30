"""data/schedule.json・data/updates.json・data/recommend.json・data/works.json・data/travel.json・
data/radio.json・data/radio-pinned.json の形を検査する。

docs/site-editor/requirements.md の「データ構造（JSONスキーマ案）」と、
docs/radio/requirements.md（ラジオの2ファイル）に合わせている。
Python の標準ライブラリだけを使う。問題があれば日本語で場所と内容を出し、終了コード1で終わる。

使い方: python3 .github/scripts/check_site_data.py [リポジトリのルート] [検査するファイル ...]
  ファイルを書かなければ全部を検査する。「data/radio.json」のように書くと、そのファイルだけを検査する
  （ラジオの自動更新が、番組表など別のファイルの書きもれで止まらないようにするため）
"""

import datetime
import json
import os
import re
import sys

DOWS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]
KINDS = ["radio", "sing", "act", "game", "vlog", "sp"]
# \d は全角数字にも当てはまるため、半角の [0-9] だけを許す
TIME_RE = re.compile(r"^[0-9]{2}:[0-5][0-9]$")
DATE_RE = re.compile(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$")
MAX_UPDATES = 5
RECOMMEND_COUNT = 3
# assets/site.js の YT_PATTERNS と同じ形（動画IDは英数字と - _ の11文字）
YT_PATTERNS = [
    re.compile(r"^https://youtu\.be/([A-Za-z0-9_-]{11})(?:[?#&/]|$)", re.ASCII),
    re.compile(r"^https://(?:www\.|m\.)?youtube\.com/watch\?(?:[^#]*&)?v=([A-Za-z0-9_-]{11})(?:[&#]|$)", re.ASCII),
    re.compile(r"^https://(?:www\.|m\.)?youtube\.com/(?:live|shorts)/([A-Za-z0-9_-]{11})(?:[?#&/]|$)", re.ASCII),
]
SAFE_LINK_RE = re.compile(r"^(?:/(?!/)|https://)[^\s\"'<>]*$")

errors = []


def error(path, where, message):
    """GitHub Actions の注釈と、通常のログの両方に出す。"""
    errors.append((path, where, message))
    print(f"::error file={path}::{where}: {message}")


def load(root, path):
    full = os.path.join(root, path)
    try:
        with open(full, "rb") as f:
            raw = f.read()
    except OSError as e:
        error(path, "ファイル", f"読み込めません（{e.strerror}）")
        return None
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError as e:
        error(path, "ファイル", f"UTF-8 として読めません（{e.start}バイト目）")
        return None
    try:
        return json.loads(text)
    except json.JSONDecodeError as e:
        error(path, f"{e.lineno}行目 {e.colno}文字目", f"JSONとして読めません（{e.msg}）")
        return None


def is_text(value):
    return isinstance(value, str) and value.strip() != ""


def check_schedule(path, data):
    if not isinstance(data, dict):
        error(path, "ファイル全体", "一番外側が { } ではありません")
        return
    # note は必須にしない（Pages CMS は空の値を保存しないため。要件定義書 T7 の結論）
    for key in ["period", "range", "days"]:
        if key not in data:
            error(path, "一番外側", f"キー「{key}」がありません")
    for key in ["period", "range", "note"]:
        if key in data and not isinstance(data[key], str):
            error(path, key, "文字列ではありません")

    days = data.get("days")
    if "days" in data and not isinstance(days, list):
        error(path, "days", "配列（[ ]）ではありません")
        return
    if not isinstance(days, list):
        return
    if len(days) != 7:
        error(path, "days", f"ちょうど7件必要ですが、{len(days)}件あります")

    for i, day in enumerate(days):
        expected = DOWS[i] if i < len(DOWS) else None
        where = f"days[{i}]" + (f"（{expected}の日）" if expected else "")
        if not isinstance(day, dict):
            error(path, where, "{ } ではありません")
            continue
        for key in ["date", "dow"]:
            if key not in day:
                error(path, where, f"キー「{key}」がありません")
        dow = day.get("dow")
        if expected and "dow" in day and dow != expected:
            error(path, where, f"dow が「{dow}」です。月曜から順に並べるので「{expected}」にしてください")

        if day.get("off"):
            continue  # 放送のない日。ほかの項目は問わない

        time = day.get("time")
        if not is_text(time):
            error(path, where, "放送の日なのに time がありません（放送がない日は off を書きます）")
        elif not TIME_RE.match(time):
            error(path, where, f"time「{time}」が HH:MM の形ではありません（例: 21:00）")
        if not is_text(day.get("title")):
            error(path, where, "放送の日なのに title がありません")
        kind = day.get("kind")
        if not is_text(kind):
            error(path, where, "放送の日なのに kind がありません")
        elif kind not in KINDS:
            error(path, where, f"kind「{kind}」は使えません（{'/'.join(KINDS)} のどれか）")
        kind2 = day.get("kind2")  # 任意。2本立ての後半のカテゴリ（追加要件A Q-A2）
        if kind2 not in (None, "") and kind2 not in KINDS:
            error(path, where, f"kind2「{kind2}」は使えません（{'/'.join(KINDS)} のどれか）")
        url = day.get("url")
        if url not in (None, "") and not (isinstance(url, str) and url.startswith("https://")):
            error(path, where, f"url「{url}」が https:// で始まっていません")


def check_updates(path, data):
    if not isinstance(data, dict):
        error(path, "ファイル全体", "一番外側が { } ではありません")
        return
    if "items" not in data:
        error(path, "一番外側", "キー「items」がありません")
        return
    items = data["items"]
    if not isinstance(items, list):
        error(path, "items", "配列（[ ]）ではありません")
        return
    if len(items) > MAX_UPDATES:
        error(path, "items", f"{MAX_UPDATES}件以下にしてください（{len(items)}件あります）")

    for i, item in enumerate(items):
        where = f"items[{i}]"
        if not isinstance(item, dict):
            error(path, where, "{ } ではありません")
            continue
        date = item.get("date")
        if not is_text(date):
            error(path, where, "date がありません")
        elif not DATE_RE.match(date):
            error(path, where, f"date「{date}」が yyyy-MM-dd の形ではありません（例: 2026-11-30）")
        else:
            try:
                datetime.date.fromisoformat(date)
            except ValueError:
                error(path, where, f"date「{date}」は存在しない日付です")
        # displayDate は任意（サイトが date から作る。追加要件F）。残っている場合だけ date と同じ日か確かめる
        display = item.get("displayDate")
        if display is not None:
            if not is_text(display):
                error(path, where, "displayDate が文字列ではありません（不要なら消してください）")
            elif is_text(date) and display != date.replace("-", "."):
                error(path, where, f"displayDate「{display}」が date「{date}」と違う日です（不要なら消してください）")
        if not is_text(item.get("text")):
            error(path, where, "text がありません")


def youtube_id(url):
    for pattern in YT_PATTERNS:
        m = pattern.match(url.strip())
        if m:
            return m.group(1)
    return None


def check_recommend(path, data):
    """おすすめ動画（要件定義書 追加要件B）。ちょうど3件、URL から動画IDが取れること。"""
    if not isinstance(data, dict):
        error(path, "ファイル全体", "一番外側が { } ではありません")
        return
    if "items" not in data:
        error(path, "一番外側", "キー「items」がありません")
        return
    items = data["items"]
    if not isinstance(items, list):
        error(path, "items", "配列（[ ]）ではありません")
        return
    if len(items) != RECOMMEND_COUNT:
        error(path, "items", f"ちょうど{RECOMMEND_COUNT}件必要ですが、{len(items)}件あります")

    for i, item in enumerate(items):
        where = f"items[{i}]"
        if not isinstance(item, dict):
            error(path, where, "{ } ではありません")
            continue
        for key in ["label", "title", "text", "url"]:
            if not is_text(item.get(key)):
                error(path, where, f"{key} がありません")
        url = item.get("url")
        if is_text(url) and youtube_id(url) is None:
            error(path, where, f"url「{url}」から YouTube の動画IDを取り出せません（例: https://youtu.be/xxxxxxxxxxx）")
        href = item.get("href")
        if href not in (None, "") and not (isinstance(href, str) and SAFE_LINK_RE.match(href.strip())):
            error(path, where, f"href「{href}」は「/」か「https://」で始めてください")


WORKS_COUNT = 5
WORKS_TOP_COUNT = 3


def check_works(path, data):
    """実績の数字（要件定義書 追加要件C）。ちょうど5件、トップに出すのはちょうど3件。"""
    if not isinstance(data, dict):
        error(path, "ファイル全体", "一番外側が { } ではありません")
        return
    for key in ["asOf", "noteTop", "noteBusiness"]:
        if not is_text(data.get(key)):
            error(path, "一番外側", f"キー「{key}」がありません（空でもいけません）")
    stats = data.get("stats")
    if not isinstance(stats, list):
        error(path, "stats", "配列（[ ]）がありません")
        return
    if len(stats) != WORKS_COUNT:
        error(path, "stats", f"ちょうど{WORKS_COUNT}件必要ですが、{len(stats)}件あります")
    top = 0
    for i, s in enumerate(stats):
        where = f"stats[{i}]"
        if not isinstance(s, dict):
            error(path, where, "{ } ではありません")
            continue
        for key in ["value", "label"]:
            if not is_text(s.get(key)):
                error(path, where, f"{key} がありません")
        for key in ["jp", "top"]:
            if key in s and not isinstance(s[key], bool):
                error(path, where, f"{key} は true か false にしてください（「{s[key]}」になっています）")
        for key in ["suffix", "detail"]:
            if key in s and not isinstance(s[key], str):
                error(path, where, f"{key} は文字にしてください")
        if s.get("top") is True:
            top += 1
    if top != WORKS_TOP_COUNT:
        error(path, "stats", f"トップに出す（top が true の）件はちょうど{WORKS_TOP_COUNT}件必要ですが、{top}件あります")


TRAVEL_PATH_RE = re.compile(r"^/travel/(?:[a-z0-9-]+/)*$", re.ASCII)


def check_travel(path, data, root):
    """旅行記の最新話（要件定義書 追加要件D）。リンク先は実在する旅行記のページだけ。"""
    if not isinstance(data, dict) or not isinstance(data.get("latest"), dict):
        error(path, "一番外側", "キー「latest」（{ }）がありません")
        return
    latest = data["latest"]
    if not is_text(latest.get("name")):
        error(path, "latest", "name（回の名前）がありません")
    page = latest.get("path")
    if not is_text(page):
        error(path, "latest", "path（リンク先）がありません")
    elif not TRAVEL_PATH_RE.match(page):
        error(path, "latest", f"path「{page}」は「/travel/」で始まり「/」で終わる形にしてください（例: /travel/castle/utsunomiya/）")
    elif not os.path.isfile(os.path.join(root, page.strip("/"), "index.html")):
        error(path, "latest", f"path「{page}」のページ（{page.strip('/')}/index.html）がありません。記事を公開してから選んでください")


RADIO_RECENT_MAX = 10


def check_radio_episode(path, where, ep):
    if not isinstance(ep, dict):
        error(path, where, "{ } ではありません")
        return
    no = ep.get("no")
    if not isinstance(no, int) or isinstance(no, bool) or no < 1:
        error(path, where, f"no（回数）は1以上の整数にしてください（「{no}」になっています）")
    if not is_text(ep.get("title")):
        error(path, where, "title がありません")
    url = ep.get("url")
    if not is_text(url):
        error(path, where, "url がありません")
    elif youtube_id(url) is None:
        error(path, where, f"url「{url}」から YouTube の動画IDを取り出せません")
    published = ep.get("published")
    if published not in (None, ""):
        if not (isinstance(published, str) and DATE_RE.match(published)):
            error(path, where, f"published「{published}」が yyyy-MM-dd の形ではありません")
        else:
            try:
                datetime.date.fromisoformat(published)
            except ValueError:
                error(path, where, f"published「{published}」は存在しない日付です")


def check_radio(path, data):
    """ラジオの最新回（docs/radio/requirements.md REQ-R12）。Actions が自動で書く。"""
    if not isinstance(data, dict):
        error(path, "ファイル全体", "一番外側が { } ではありません")
        return
    if "latest" not in data:
        error(path, "一番外側", "キー「latest」がありません")
    else:
        check_radio_episode(path, "latest", data["latest"])
    recent = data.get("recent")
    if recent is None:
        return
    if not isinstance(recent, list):
        error(path, "recent", "配列（[ ]）ではありません")
        return
    if len(recent) > RADIO_RECENT_MAX:
        error(path, "recent", f"{RADIO_RECENT_MAX}件以下にしてください（{len(recent)}件あります）")
    for i, ep in enumerate(recent):
        check_radio_episode(path, f"recent[{i}]", ep)


def check_radio_pinned(path, data):
    """ラジオの特番（docs/radio/requirements.md REQ-R13）。Pages CMS で手で入れる。空なら自動の最新回を出す。"""
    if not isinstance(data, dict):
        error(path, "ファイル全体", "一番外側が { } ではありません")
        return
    pinned = data.get("pinned")
    if pinned is None:
        return  # Pages CMS は空の値を保存しないため、キーごと無いことがある
    if not isinstance(pinned, dict):
        error(path, "pinned", "{ } ではありません")
        return
    title = pinned.get("title")
    if title is not None and not isinstance(title, str):
        error(path, "pinned", "title は文字にしてください")
    url = pinned.get("url")
    if url in (None, ""):
        if is_text(title):
            error(path, "pinned", "番組名が入っているのに url がありません（特番を出さないときは両方とも空欄にします）")
        return
    if not isinstance(url, str) or youtube_id(url) is None:
        error(path, "pinned", f"url「{url}」から YouTube の動画IDを取り出せません（例: https://youtu.be/xxxxxxxxxxx）")


CHECKS = [
    ("data/schedule.json", lambda path, data, root: check_schedule(path, data)),
    ("data/updates.json", lambda path, data, root: check_updates(path, data)),
    ("data/recommend.json", lambda path, data, root: check_recommend(path, data)),
    ("data/works.json", lambda path, data, root: check_works(path, data)),
    ("data/travel.json", check_travel),
    ("data/radio.json", lambda path, data, root: check_radio(path, data)),
    ("data/radio-pinned.json", lambda path, data, root: check_radio_pinned(path, data)),
]


def main():
    root = sys.argv[1] if len(sys.argv) > 1 else "."
    all_paths = [path for path, _ in CHECKS]
    targets = sys.argv[2:] or all_paths
    for path in targets:
        if path not in all_paths:  # 名前の書き間違いで、何も検査せずに通るのを防ぐ
            error(path, "指定", f"検査できるファイルではありません（{'・'.join(all_paths)} のどれか）")
    for path, check in CHECKS:
        if path not in targets:
            continue
        data = load(root, path)
        if data is not None:
            check(path, data, root)

    if errors:
        print(f"\n検査で {len(errors)} 件の問題が見つかりました。")
        return 1
    print("・".join(targets) + " の検査に通りました。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
