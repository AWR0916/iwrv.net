"""AlternativeRadio の最新回を、番組の再生リストの公開フィードから data/radio.json に書き込む。

docs/radio/requirements.md（REQ-R10〜R15）と docs/radio/adr-001-latest-auto-update.md に合わせている。
Python の標準ライブラリだけを使う。

- 読む先: YouTube が再生リストごとに出している公開フィード（APIキー不要）
- 最新回の見分け方: タイトルの「【第N回】」の数字がいちばん大きい回
- 書き換えるのは data/radio.json の latest（最新回）と recent（その前の3回）だけ。ほかのキーとほかのファイルには触らない
- 読めない、【第N回】が無い、前より古い回しか無い、のどれかなら何も書き換えない

使い方:
  python3 -I .github/scripts/update_radio_latest.py check [リポジトリのルート]
      フィードを読んで結果を表示するだけ（書き込まない）。プルリクエストの検査用
  python3 -I .github/scripts/update_radio_latest.py write [リポジトリのルート]
      最新回が変わっていれば data/radio.json の latest と recent を書き換える
終了コード: 0 = 成功（変更なしを含む）、1 = 読めない・見つからないなどの失敗
"""

import datetime
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET

PLAYLIST_ID = "PLJEEgIdXDLFYv-IcjOnJS76dQ4KEJKu5x"
FEED_URL = "https://www.youtube.com/feeds/videos.xml?playlist_id=" + PLAYLIST_ID
DATA_PATH = "data/radio.json"
MAX_BYTES = 2 * 1024 * 1024
TIMEOUT_S = 20
RETRY_WAITS_S = (10, 30)  # YouTube側の一時的な不調（503など）のとき、待ってから読み直す秒数
RECENT_COUNT = 3  # バックナンバーに並べる、最新回の前の回数

NS = {
    "atom": "http://www.w3.org/2005/Atom",
    "yt": "http://www.youtube.com/xml/schemas/2015",
}
# 「【第40回】」。全角数字と前後の空白も受ける
EPISODE_RE = re.compile(r"【\s*第\s*([0-9０-９]{1,4})\s*回\s*】")
VIDEO_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$", re.ASCII)
JST = datetime.timezone(datetime.timedelta(hours=9))


def log(message):
    print(message, flush=True)


def fail(message):
    print(f"::error::{message}", flush=True)
    return 1


def fetch_feed():
    req = urllib.request.Request(FEED_URL, headers={"User-Agent": "iwrv.net-radio-latest/1.0"})
    with urllib.request.urlopen(req, timeout=TIMEOUT_S) as res:
        if res.status != 200:
            raise RuntimeError(f"HTTP {res.status}")
        raw = res.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise RuntimeError("フィードが大きすぎます")
    return raw


def is_temporary(e):
    """少し待てば直りそうな失敗か（サーバー側の5xx、混雑の429、接続の失敗や時間切れ）。"""
    if isinstance(e, urllib.error.HTTPError):
        return e.code == 429 or e.code >= 500
    return isinstance(e, OSError)  # URLError と TimeoutError を含む


def fetch_feed_with_retry():
    for wait in RETRY_WAITS_S:
        try:
            return fetch_feed()
        except Exception as e:
            if not is_temporary(e):
                raise
            log(f"フィードを読めませんでした（{type(e).__name__}: {e}）。{wait}秒待って読み直します")
            time.sleep(wait)
    return fetch_feed()


def episode_no(title):
    m = EPISODE_RE.search(title)
    if not m:
        return None
    digits = m.group(1).translate(str.maketrans("０１２３４５６７８９", "0123456789"))
    return int(digits)


def parse_entries(raw):
    # フィードに DOCTYPE や実体宣言は無いはず。あれば読まない（外部実体・実体の膨張を避ける）
    head = raw[:4096].upper()
    if b"<!DOCTYPE" in head or b"<!ENTITY" in raw.upper():
        raise RuntimeError("フィードに DOCTYPE か ENTITY が含まれています")
    root = ET.fromstring(raw)
    entries = []
    for entry in root.findall("atom:entry", NS):
        video_id = (entry.findtext("yt:videoId", default="", namespaces=NS) or "").strip()
        title = (entry.findtext("atom:title", default="", namespaces=NS) or "").strip()
        published = (entry.findtext("atom:published", default="", namespaces=NS) or "").strip()
        entries.append({"id": video_id, "title": title, "published": published})
    return entries


def jst_date(iso_text):
    """フィードの published（例: 2026-12-14T12:30:05+00:00）を日本時間の日付にする。"""
    try:
        dt = datetime.datetime.fromisoformat(iso_text.replace("Z", "+00:00"))
    except ValueError:
        return ""
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=datetime.timezone.utc)
    return dt.astimezone(JST).date().isoformat()


def pick_episodes(entries):
    """【第N回】の付いた回を、回数の大きい順に並べる（同じ回数は新しい公開を優先し、1件にする）。"""
    candidates = []
    for e in entries:
        no = episode_no(e["title"])
        if no is None or not VIDEO_ID_RE.match(e["id"]) or not e["title"]:
            continue
        candidates.append((no, e["published"], e))
    candidates.sort(key=lambda c: (c[0], c[1]), reverse=True)
    episodes, seen = [], set()
    for no, _, e in candidates:
        if no in seen:
            continue
        seen.add(no)
        episodes.append({
            "no": no,
            "title": e["title"][:200],
            "url": "https://youtu.be/" + e["id"],
            "published": jst_date(e["published"]),
        })
    return episodes


def load_current(path):
    try:
        with open(path, encoding="utf-8-sig") as f:
            data = json.load(f)
    except FileNotFoundError:
        return {}
    if not isinstance(data, dict):
        raise RuntimeError(f"{DATA_PATH} の一番外側が {{ }} ではありません")
    return data


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "check"
    root = sys.argv[2] if len(sys.argv) > 2 else "."
    if mode not in ("check", "write"):
        return fail("使い方: update_radio_latest.py check|write [ルート]")

    try:
        raw = fetch_feed_with_retry()
        entries = parse_entries(raw)
    except Exception as e:  # 読めないときは何も書き換えない（REQ-R14）
        return fail(f"再生リストのフィードを読めませんでした（{type(e).__name__}: {e}）。data/radio.json は変えていません")

    log(f"フィード: {len(entries)}件")
    for e in entries:
        no = episode_no(e["title"])
        log(f"  - {e['published'][:10]} {e['id']} {'第' + str(no) + '回' if no is not None else '（回数なし）'} {e['title']}")

    episodes = pick_episodes(entries)
    if not episodes:
        return fail("タイトルに【第N回】が付いた回が見つかりませんでした。data/radio.json は変えていません")
    latest, recent = episodes[0], episodes[1:1 + RECENT_COUNT]
    log("選んだ最新回: " + json.dumps(latest, ensure_ascii=False))
    log("バックナンバー: " + json.dumps(recent, ensure_ascii=False))

    path = os.path.join(root, DATA_PATH)
    try:
        current = load_current(path)
    except (RuntimeError, ValueError) as e:
        return fail(f"{DATA_PATH} を読めませんでした（{e}）。書き換えません")
    cur = current.get("latest") if isinstance(current.get("latest"), dict) else {}
    cur_no = cur.get("no") if isinstance(cur.get("no"), int) else 0

    if latest["no"] < cur_no:
        log(f"::warning::フィードの最新（第{latest['no']}回）が、いま載っている第{cur_no}回より古いので書き換えません")
        return 0
    if cur == latest and current.get("recent") == recent:
        log("変更なし")
        return 0
    if mode == "check":
        log(f"（check のため書き込みません。write なら第{cur_no}回 → 第{latest['no']}回に更新します）")
        return 0

    current["latest"] = latest
    current["recent"] = recent
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(current, f, ensure_ascii=False, indent=2)
        f.write("\n")
    log(f"{DATA_PATH} を第{latest['no']}回に更新しました")
    return 0


if __name__ == "__main__":
    sys.exit(main())
