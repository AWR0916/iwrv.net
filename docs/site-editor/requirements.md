# 要件定義書: サイト内容のフォーム編集（データ化）

## 基本情報

- 責任者: 藍・W・楽歌（リポジトリ管理者）
- 状態: Approved
- 最終更新日: 2026-11-30
- 作成: Claude（Claude Code）による下書き。内容の承認は責任者が行う
- 準拠: [AI開発標準 v1.0.0](https://github.com/AWR0916/ai-development-standard/tree/v1.0.0) の [要件定義標準](https://github.com/AWR0916/ai-development-standard/blob/v1.0.0/docs/requirements-standard.md) と [要件定義テンプレート](https://github.com/AWR0916/ai-development-standard/blob/v1.0.0/templates/requirements-template.md)
- 関連資料: [AGENTS.md](../../AGENTS.md)、[CLAUDE.md](../../CLAUDE.md)、[SCHEDULE_UPDATE_v2.md](../../SCHEDULE_UPDATE_v2.md)、[Pages CMS ドキュメント](https://pagescms.org/docs/)
- 調査時点: `main` の `802d527`（サイト更新 2026-11-30）。その後 `main` に Pages CMS の設定 `.pages.yml` が追加された（`bbb52f5` `cbeddeb`、2026-11-30）ので、「Pages CMS の現在の設定」で扱う
- 改訂: 2026-11-30 責任者の回答（要確認 Q-01〜Q-12）を反映。「残すべき要素」を責任者の正式な表に差し替え。Q-01 の訂正により、お知らせサイネージを対象から外した
- 改訂: 2026-11-30 責任者の決定（Pages CMS の保存先は `main` のまま、保存後の自動チェックで守る）により、移行計画に段階2bを追加し、R-04 の対策を更新
- 改訂: 2026-11-30 Q-06 を (b) に決定（番組表の予備表示を X への案内に、更新情報の予備表示は古くなることを承知で残す）。段階3を段階2に統合
- 改訂: 2026-11-30 Pages CMS テスト T7 の結果により、`schedule.json` の `note` を必須キーから外した（`merge` は使わない）。失敗通知の代替案（R-10）を追記

この文書は分析と方針の下書きです。作成にあたって `index.html`、CSS、JavaScript、`data/`、`.pages.yml` は変更していません。

## 背景と目的

サイトの中身を更新するには、いまはHTMLかJSONを直接書き換える必要があります。番組表と更新情報はJSON化されていますが、JSONの書式ミスや、`index.html` 内の予備表示との食い違いが起きやすい状態です。旅行記の新しい回が出るたびに、複数のページの文言を手で直す必要もあります。

HTMLとCSSを知らない人でも、フォームから安全に中身を更新できるようにします。第一段階として、現状の構造を整理し、「よく変える中身」をJSONに分ける設計案をまとめます。

編集ツールは Pages CMS を第一候補とし、要件を満たせない場合は自作のローカル編集アプリにします。

## 利用者と期待価値

| 利用者 | 期待価値 |
|---|---|
| 編集者（藍・W・楽歌本人。HTMLの知識を前提にしない） | 番組表・お知らせ・おすすめ動画などを、フォームに入力するだけで更新できる。書式ミスで表示が壊れない |
| 閲覧者（30〜50代の趣味層、企業担当者） | 最新の番組表と記事への導線が、スマホでも崩れずに表示される |
| AIエージェント（Claude、Codexなど） | 変更範囲がJSONに限られ、`index.html` の書き換えによる先祖返りの危険が減る |

## 現状分析

### 1. 公開の仕組み

| 項目 | 調査結果 | 根拠 |
|---|---|---|
| 公開方式 | GitHub Pages、`main` ブランチのルートから公開。`build_type: legacy`（ブランチから公開する従来方式） | `gh api repos/AWR0916/iwrv.net/pages` |
| Jekyll | `.nojekyll` は無い。`_config.yml`、`_data/`、`Gemfile`、`.github/workflows/` も無い。したがって従来方式の既定どおり Jekyll がビルドを実行している（front matter のあるファイルが無いので、HTMLはそのまま複製されている） | リポジトリのルートを確認 |
| 直近のビルド | `802d527` を約38秒でビルド済み | `pages/builds/latest` |
| 独自ドメイン | `iwrv.net`（`CNAME`）、HTTPS強制、独自404あり | 同上 |
| 公開対象 | Git管理下のファイルだけ。制作フォルダや引き継ぎ書は `.gitignore` で除外 | `git ls-files`、`.gitignore` |

### 2. `index.html` のセクション一覧

| 行 | id / 要素 | 役割 | 中身の出どころ |
|---|---|---|---|
| 1–85 | `<head>` | title、description、OGP、GA4、フォント、構造化データ（JSON-LD） | HTML直書き |
| 92–111 | `header#siteNav` | ナビ（今週号／番組表／旅行記／藍・W・楽歌について／ファンクラブ／問い合わせ／お仕事のご相談） | HTML直書き |
| 114–122 | `.fontsize-bar` | 文字サイズ切替 | HTML直書き＋`site.js` |
| 127–132 | `section#top`（マストヘッド） | 名前、週の期間 `#issueRange` | 期間だけ `schedule.json` で上書き（予備表示あり） |
| 135–157 | `section.cover`（`#coverTitle`） | キャッチコピー、NEXT ON AIR `#nextOnAir`、チャンネル登録ボタン、表紙イラスト | `#nextOnAir` だけ `schedule.json` から計算（予備表示あり）。他は直書き |
| 160–190 | `section#doors` | 3つの入口（見る／読む／応援する）。画像・題名・説明文・補助リンク（「最新話：宇都宮城」） | HTML直書き |
| 193–240 | `section#programme` | 今週の番組表。PC用 `#week`（7列）、スマホ用 `#weekList`、期間 `#weekPeriod`、凡例、Xへの案内 | `#week` `#weekList` `#weekPeriod` は `schedule.json`（予備表示あり）。凡例と案内は直書き |
| 243–295 | `section#radio` | AlternativeRadio の紹介と、おすすめ動画3件（`.show-list`） | HTML直書き |
| 298–312 | `section.band-dark`（`#bizBandTitle`） | 企業向け帯。実績の数字3つと注記 | HTML直書き |
| 315–325 | `section#profile` | 短い自己紹介と `/profile/` への導線 | HTML直書き |
| 328–339 | `section#contact` | 問い合わせ（フォーム、X DM） | HTML直書き |
| 342–354 | `section#site-updates` | サイト更新情報 `#updatesList` | `updates.json`（予備表示あり） |
| 359–382 | `footer.foot` | フッター（SNS・各ページへのリンク、クレジット、プライバシーポリシー） | HTML直書き |
| 385–388 | `.sticky-cta` | スマホ固定ボタン（今週の放送を見る／お仕事のご相談） | HTML直書き＋`site.js`（表紙が見えている間は隠す） |
| 390 | `<script src="assets/site.js">` | 共通スクリプト | — |

### 3. JSONの読み込みと予備表示の仕組み（`assets/site.js`）

- 起動時、`body` の `data-base` を前に付けて `data/schedule.json` と `data/updates.json` を `fetch` する（`?ts=現在時刻` と `cache: 'no-store'` でキャッシュを避ける）。`#week` か `#weekList` があるページだけ番組表を、`#updatesList` があるページだけ更新情報を読む（`site.js:309-316`）。
- 読み込みや解析に失敗したら何もしない。HTMLに書いてある内容がそのまま残る。これが予備表示（fallback）の仕組み。
- 描画は `textContent` だけで行い、`innerHTML` は使わない（`site.js:7`）。リンクは許可した形だけ通す。
  - 番組表の `url`: `https://` で始まるものだけ（`SAFE_STREAM_URL`）
  - 更新情報の `href`: `#`、`/`（`//` を除く）、`http(s)://` で始まるものだけ。それ以外は `#site-updates` に置き換え（`SAFE_HREF`）
- `schedule.json` から描画するもの
  - `#issueRange`: `range` ＋「 ／ WEEKLY SCHEDULE」
  - `#weekPeriod`: `range`
  - `#nextOnAir`: `range` の先頭日を月曜とし、`days` の順番から日付を計算。日本時間で、まだ始まっていない最初の放送を表示。無ければ「次回の放送は準備中です」（`site.js:101-129`）
  - `#week`（PC）: 7日ぶんを順に表示。`off` の日は細い列
  - `#weekList`（スマホ）: 放送のある日だけを1行ずつ。放送の無い日は `summarizeOff` で「2〜3日 おやすみ」のように理由ごと・連続日を範囲にまとめ、最後の1行にする（`site.js:191-247`）
  - `kind` は `radio` `sing` `act` `game` `vlog` `sp` の6種。それ以外は `radio` として表示
- `updates.json` から描画するもの: `date` `displayDate` `text` の3つがそろう項目だけを先頭から最大5件。
- `schedule.json` の `period` と `note` は、現在の `site.js` では表示に使っていない。

予備表示の現状（2026-11-30時点）: `#issueRange` `#nextOnAir` `#weekPeriod` `#week` `#weekList` `#updatesList` はJSONと同じ内容です。ただし `#updatesList` のリンクは予備表示が相対パス（`travel/castle/utsunomiya/`）、JSONが `/` から始まるパス（`/travel/castle/utsunomiya/`）で、書き方が異なります。トップページではどちらも同じURLになるため、表示上の問題はありません。

### 4. 他のページと重複している箇所

対象: `404.html`、`business/`、`profile/`、`privacy/`、`travel/`、`travel/castle/`、`travel/castle/kawagoe/` `oshi/` `utsunomiya/`、トップの計10ページ。`awr-stream-bridge/privacy/`（拡張機能のポリシー）と `index-preview.html`（移動の案内）は独自構成のため対象外。

| 重複している内容 | 出現ページ | ページごとの違い |
|---|---|---|
| ナビ `header#siteNav` | 10ページすべて | 相対パスの深さ（`` ／`../`／`../../`／`../../../`、404は `/` 始まり）。`aria-current` の位置。`business/` は「お仕事のご相談」「問い合わせ」が自ページの `#contact` を指す |
| 文字サイズ切替 `.fontsize-bar` | 10ページすべて | なし |
| フッター（クレジット・プライバシーポリシー・著作権） | 10ページすべて | トップだけリンク一覧（`.foot-top`）付きの完全版。他の9ページは短縮版。相対パスの深さが異なる |
| スマホ固定ボタン `.sticky-cta` | トップ、`business/` | ボタンの中身が異なる（トップ: 放送を見る／お仕事のご相談、business: お問い合わせ／トップへ） |
| GA4タグ、Googleフォント、favicon、OGPの書式 | 全ページの `<head>` | OGP画像・title・description・canonical はページごと |
| 旅行記の連載状況（最新話・公開済みの話数・次回予告） | トップ `#doors`「最新話：宇都宮城」、トップ `#radio` のおすすめ「城攻め見聞録 #3」、`travel/`「第3話 宇都宮城まで公開」、`travel/castle/`の記事カード3件と「これから」（第4話 前橋城） | 新しい回を出すたびに最低4か所を手で直す必要がある |
| 実績の数字（登録者1,000+、男女比、同時接続46） | トップの企業向け帯、`business/` の「数字で見る」と「これまでの実績」 | `business/` の方が項目が多い（出演者数15、対応モデルなど）。注記の文言も少し違う |
| 構造化データ（JSON-LD） | 各ページの `<head>` | ページごとに内容が異なる |

## 対象範囲

### 対象

月に1回以上変わる、または新しい回を出すたびに変わる中身をJSONに分け、フォームで編集できるようにします。

| 候補 | 変更頻度（推定） | 現状 | 判断 |
|---|---|---|---|
| 番組表 | 毎週 | `data/schedule.json` 済み | 対象（スキーマはそのまま。フォームを付ける） |
| サイト更新情報 | 毎週 | `data/updates.json` 済み | 対象（同上） |
| おすすめ動画（`#radio` の `.show-list`） | 月1回前後 | HTML直書き | 対象（新規JSON） |
| 3つの入口 `#doors` の説明文・最新話リンク | 旅行記の新しい回ごと | HTML直書き | 対象。ただし最新話リンクだけをデータ化し、構成（3枚・動詞・主リンク）は固定 |
| 旅行記の記事カード（`travel/` `travel/castle/`） | 新しい回ごと（全7話予定） | HTML直書き | 対象（新規JSON）。ただし SEO の検討が必要（後述） |
| 自己紹介文（トップ `#profile`） | 月1回未満（Q-04回答） | HTML直書き | 対象外 |
| 実績（数字・出演実績） | 変更あり（Q-04回答「実績だけ変える」） | HTML直書き（トップと `business/` で重複） | 対象（新規 `data/works.json`） |

### 対象外

- ナビ、文字サイズ切替、フッター、スマホ固定ボタンの構成と文言（変える頻度が低く、壊れたときの影響が大きいため）
- 自己紹介文（トップ `#profile` と `profile/`）。変更が月1回未満のため（Q-04）
- `<head>` の title、description、OGP、canonical、構造化データ
- 旅行記の記事本文（`travel/castle/<城>/index.html`）
- CSS、デザイン、ページ構成の変更
- 画像の加工・自動生成
- ビルドツールやフレームワークの導入（AGENTS.md の対象外規定。Jekyll の Liquid を使う案は後述の比較で扱い、採用は承認事項とする）
- X API・投稿埋め込み、VRoid Hub、Instagram（AGENTS.md で不採用）
- 問い合わせ者の個人情報の取り扱い

## データ構造（JSONスキーマ案）

既存の2ファイルは、互換性のために項目名を変えません。新しいファイルは `data/` に置き、`site.js` が同じ方法で読み込む想定です。

既存2ファイルについては、**パスとキーを変えず、キーを消さない**ことを必須とします。項目の追加は認めます。理由は次の2つです。

- `index.html`（`assets/site.js`）が、`data/schedule.json` と `data/updates.json` を固定のパスとキーで読んでいるため。
- Pages CMS の保存でキーが消えると、予備表示との突き合わせや、将来そのキーを使うときに支障が出るため。

例外として、`schedule.json` の `note` は必須キーから外します。Pages CMS は空の値を保存しないため、空の `note` は保存のたびに消えます。`note` を `fields` に足す方法（T7a）でも、`content.merge: true`（T7b）でも残せませんでした。`note` はサイトのどこからも読まれていないので、外しても表示に影響はありません（責任者の決定、2026-11-30）。

### `data/schedule.json`（既存。`note` は任意）

```json
{
  "period": "2026年12月1週",
  "range": "2026.11.30 — 12.06",
  "days": [
    { "date": "30", "dow": "MON", "time": "21:00", "title": "AlternativeRadio #38", "genre": "ラジオ番組", "kind": "radio", "url": "https://..." },
    { "date": "2", "dow": "WED", "off": "おやすみ" }
  ]
}
```

| 項目 | 型 | 必須 | 制約 |
|---|---|---|---|
| `range` | 文字列 | 必須 | `^\d{4}\.\d{2}\.\d{2} — \d{2}\.\d{2}$`。先頭日は月曜 |
| `period` | 文字列 | 必須（キーを残す） | サイトの表示には未使用。将来使うときのため消さない |
| `note` | 文字列 | 任意（必須から外した） | サイトの表示には未使用。Pages CMS は空の値を保存しないため、空の `note` は残らない。自動チェックの対象外 |
| `days` | 配列 | 必須 | ちょうど7件、月曜から日曜の順 |
| `days[].date` | 文字列 | 必須 | `^\d{1,2}$` |
| `days[].dow` | 選択 | 必須 | `MON`〜`SUN`。並び順と一致 |
| `days[].off` | 文字列 | 放送なしの日だけ | 「おやすみ」「未定」など。書いた日は下の項目を書かない |
| `days[].time` | 文字列 | 放送日は必須 | `^\d{1,2}:\d{2}$` |
| `days[].title` | 文字列 | 放送日は必須 | — |
| `days[].genre` | 文字列 | 任意 | — |
| `days[].kind` | 選択 | 放送日は必須 | `radio` `sing` `act` `game` `vlog` `sp` |
| `days[].url` | 文字列 | 任意 | `^https://` |

フォームでは `date` `dow` を、`range` の先頭日から自動で埋める案を検討します（Pages CMS では自動計算ができないため、自作アプリの場合のみ）。

### `data/updates.json`（既存・変更なし）

```json
{ "items": [ { "date": "2026-11-29", "displayDate": "2026.11.29", "text": "12月1週の配信スケジュールを公開", "href": "#programme" } ] }
```

| 項目 | 型 | 必須 | 制約 |
|---|---|---|---|
| `items` | 配列 | 必須 | 最大5件、新しい順 |
| `items[].date` | 日付 | 必須 | `yyyy-MM-dd` |
| `items[].displayDate` | 文字列 | 必須 | `yyyy.MM.dd`。`date` と同じ日 |
| `items[].text` | 文字列 | 必須 | 閲覧者に関係する更新だけ |
| `items[].href` | 文字列 | 任意 | `#` か `/` で始まる（AGENTS.md・現行の運用） |

運用ルール（スケジュール公開の行は最新1件だけ）はフォームの説明文に書きます。`displayDate` は `date` から作れるので、将来は `site.js` 側で生成して項目を減らす案もあります（範囲外。要承認）。

### `data/recommend.json`（新規・おすすめ動画）

> **改訂（2026-11-30、追加要件B。承認済み）:** 入力を「YouTube の URL を貼るだけ」にするため、`youtubeId` と `event` をやめ、`url` を必須、`href` を任意に変えた。詳しくは「追加要件B」。

```json
{
  "items": [
    {
      "label": "Music",
      "title": "LITTLE BUSTERS",
      "text": "懐メロと邦ロックの歌枠から。“Vバスターズ”の皆さんと歌ったthe pillowsのカバー。",
      "url": "https://youtu.be/zljBCXmJz9M"
    },
    {
      "label": "Vlog",
      "title": "城攻め見聞録 #3 宇都宮城",
      "text": "歴代将軍が泊まった名城と、神社と路面電車。",
      "url": "https://youtu.be/EUsGtOLwHx0",
      "href": "/travel/castle/utsunomiya/"
    }
  ]
}
```

| 項目 | 型 | 必須 | 制約 |
|---|---|---|---|
| `items` | 配列 | 必須 | ちょうど3件（Q-05回答「常に3件」）。フォームでは `list: { min: 3, max: 3 }` |
| `label` | 文字列 | 必須 | 英語の小見出し。フォームでは選択式（要確認 Q-B2） |
| `title` | 文字列 | 必須 | — |
| `text` | 文字列 | 必須 | 1〜2文 |
| `url` | 文字列 | 必須 | YouTube の動画のURL（`https://youtu.be/<ID>`、`https://www.youtube.com/watch?v=<ID>`、`https://www.youtube.com/live/<ID>`、`https://www.youtube.com/shorts/<ID>`。`m.` 付きや、後ろに `?si=` などが付いたものも可）。`site.js` が動画ID（11文字）を取り出し、サムネイル `https://i.ytimg.com/vi/<ID>/hqdefault.jpg` を組み立てる |
| `href` | 文字列 | 任意 | リンク先を動画以外にしたいときだけ書く。`/` か `https://` で始まる。旅行記の回は、サイト内の記事（例: `/travel/castle/utsunomiya/`）へ向ける（残すべき要素 #3）。書かなければ `url` へリンクする |

### 追加要件B: おすすめ動画のデータ化（段階4a）

- 状態: **Approved**（責任者 藍・W・楽歌、2026-11-30。要確認 Q-B1〜B3 はすべて提案どおり）
- 追記日: 2026-11-30
- ブランチ: `feat/recommend-json`（このあと実装も同じブランチ、1つのプルリクエスト）。`travel.json`（段階4b）は今回行わない

#### 要件

| ID | 要件 | 優先度 | 受入条件 | 検証方法 |
|---|---|---|---|---|
| REQ-022 | YouTube の URL を貼るだけで、おすすめ動画を差し替えられる | 必須 | Pages CMS の「おすすめ動画」で、見出し・番組名・説明・URL を入れて保存すると、`#radio` のカードとサムネイルが変わる。動画IDの入力は要らない | テスト用ブランチで保存し、ローカル表示で確認 |
| REQ-023 | リンク先を記事にしたい回だけ、別に入力できる | 必須 | 「リンク先」を入れた回は、カードのリンクがその先になり、サムネイルは `url` の動画のもの。入れない回は動画へリンクする | 宇都宮城の回で確認（残すべき要素 #3） |
| REQ-024 | ちょうど3件に制限する | 必須 | `.pages.yml` で `list: { min: 3, max: 3 }`。2件や4件では保存できない | テスト用ブランチで確認 |
| REQ-025 | 読み込めないとき・データが不正なときは、今の3件を出す | 必須 | `index.html` の予備表示（今の3件）はそのまま残す（古くなることは承知のうえ）。`recommend.json` が読めない、3件でない、URL から動画IDが取れない、のどれかなら、予備表示を書き換えない | JSON を外した状態・壊した状態で確認 |
| REQ-026 | 保存後の検査に `recommend.json` を足す | 必須 | `items` がちょうど3件、各件に `label` `title` `text` `url` があり、`url` から動画IDが取れる、`href` があれば `/` か `https://` で始まる。違反は日本語で場所を出して失敗する。ワークフローの起動条件に `data/recommend.json` を足す | 正しいデータで成功、壊したデータで失敗することを確認 |
| REQ-027 | `#radio` の構成を壊さない | 必須 | 差し替えるのは `.show-list` の中身（3件のカード）だけ。セクションの位置・見出し・AlternativeRadio の紹介・「このほか、声劇・朗読も…」の一文は変えない（残すべき要素 #8） | 差分と表示で確認 |

#### 表示の作り（`site.js`）

- `data/recommend.json` を、番組表と同じ方法（`fetch`、キャッシュなし）で読む。`#recommendList`（`index.html` の `.show-list` に id を付けるだけ）があるページだけで読む
- 3件すべてが正しいときだけ、予備表示を消してカードを作り直す。作りは今の HTML と同じ（`a.card-link.show` > `.thumb` > `img`、`.en`、`h3`、`.body`）。文字は `textContent` だけで入れる
- 動画IDの取り出し: `youtu.be/<ID>`、`youtube.com/watch?v=<ID>`、`youtube.com/live/<ID>`、`youtube.com/shorts/<ID>`（`www.` `m.` あり・なし）から、英数字と `-` `_` の11文字を取り出す。それ以外の URL は不正とみなす
- リンク: `href` があればそれ、無ければ `url`。`https://` のリンクは今と同じく新しいタブ（`target="_blank" rel="noopener"`）、`/` で始まるサイト内のリンクは同じタブで開く
- サムネイル: `width="480" height="360" loading="lazy" decoding="async" alt=""`（今と同じ）
- GA4: カードに付けるイベント名は `recommend_click` に統一する案（要確認 Q-B1）。どの動画かは、送信される `link_url` で見分けられる

#### Pages CMS（`.pages.yml`）

- 「おすすめ動画」を `type: file`、`path: data/recommend.json` で追加
- `items` は `type: object`、`list: { min: 3, max: 3 }`
- 「見出し」（`label`）は選択式、「番組名」「説明」は必須、「YouTube の URL」は必須で `pattern` で形を確かめる、「リンク先（記事にしたいときだけ）」は任意で `pattern`（`/` か `https://`）
- テスト用ブランチ（`cms-test-3`）で、3件の制限・URL の形・リンク先の有無を試してから `main` に入れる。`main` で試さない

#### リスク

| ID | リスク | 対策 |
|---|---|---|
| R-B1 | GA4 のイベント名が変わり、これまでの3つの名前（`recommend_littlebusters_click` など）と数字がつながらない | Q-B1 で決める。統一しない場合は、任意の `event` 項目を残す |
| R-B2 | 予備表示（今の3件）と JSON の中身が食い違っていく | 承知のうえで残す（責任者の決定）。読み込めたときは JSON が優先される |
| R-B3 | YouTube のサムネイルの URL が変わる、または動画が非公開になる | サムネイルが出なくてもカードの文字とリンクは残る。保存後の検査は URL の形だけを見る |

#### 要確認（追加要件B）

| ID | 確認したいこと | 提案 |
|---|---|---|
| Q-B1 | GA4 のイベント名 | `recommend_click` に統一する（フォームの入力項目を増やさないため） |
| Q-B2 | 「見出し」（`label`）の選び方 | 選択式で `Music` `Game` `Vlog` `Radio` `Drama` `Special` の6つ |
| Q-B3 | `recommend.json` の最初の中身 | 今の3件をそのまま入れる（LITTLE BUSTERS、JSP3作品クリア耐久、城攻め見聞録 #3 宇都宮城。宇都宮城はリンク先を記事にする） |

#### 確認の結果（2026-11-30）

- 表示: JSON から3件が描かれ、宇都宮城の回は記事へのリンク（同じタブ）になった（残すべき要素 #3）。`#radio` の見出し・紹介・「このほか…」の一文は変わらない（#8）。1件でも不正なら予備表示の3件が残る。幅390pxで崩れない
- 保存後の検査: 正しいデータで成功し、件数違い・動画IDの取れない URL・空の番組名・`//` で始まるリンク先で失敗した
- Pages CMS（テスト用ブランチ `cms-test-3`、`9079b8e`）: 1件目の URL を `https://www.youtube.com/watch?v=zljBCXmJz9M` に変えて保存できた（保存後の検査にも通った）。URL `https://example.com/` と、リンク先 `travel/` は、保存前に知らせが出て止まった（責任者のスクリーンショットで確認）。件数を増減したときの動きは記録なし

### `data/travel.json`（新規・旅行記の連載と記事カード）

旅行記の「最新話」「公開済みの話数」「次回予告」を1か所にまとめ、トップの `#doors`、`travel/`、`travel/castle/` から参照します。

```json
{
  "series": [
    {
      "id": "castle",
      "title": "楽歌の城攻め見聞録",
      "path": "/travel/castle/",
      "total": 7,
      "next": "第4話は群馬県前橋市の前橋城。…",
      "episodes": [
        {
          "no": 3,
          "place": "栃木県 宇都宮市",
          "castle": "宇都宮城",
          "title": "宇都宮城 — 戦うためではなく、将軍を泊めるための城",
          "path": "/travel/castle/utsunomiya/",
          "image": "/images/castle/utsunomiya/20-seimeidai.webp",
          "text": "天守も石垣もない城が、なぜ関東七名城なのか。…",
          "meta": "記事 約6,000字 ／ 動画 15分26秒",
          "published": "2026-10-05"
        }
      ]
    }
  ]
}
```

| 項目 | 型 | 必須 | 制約 |
|---|---|---|---|
| `series[].id` | 文字列 | 必須 | 英小文字 |
| `series[].total` | 数値 | 任意 | 予定話数 |
| `series[].next` | 文字列 | 任意 | 次回予告 |
| `episodes[].no` | 数値 | 必須 | 1以上 |
| `episodes[].path` | 文字列 | 必須 | `/travel/` で始まり `/` で終わる。実在するページ |
| `episodes[].image` | 文字列 | 必須 | 実在する画像。大文字・小文字まで一致 |
| `episodes[].published` | 日付 | 必須 | `yyyy-MM-dd`。最新話は最大の `no` で判定 |

記事本文のページは手で作るため、`travel.json` に回を足すのは記事ページを公開した後です（順序を誤るとリンク切れになる）。

### `data/works.json`（新規・実績の数字）

トップの企業向け帯（3項目）と `business/` の「数字で見る」（5項目）の重複をなくします。自己紹介文はデータ化しません（Q-04）。

```json
{
  "asOf": "2026年8月時点",
  "stats": [
    { "id": "subscribers", "value": "1,000", "suffix": "+", "label": "YouTube登録者", "top": true },
    { "id": "gender", "value": "ほぼ半々", "jp": true, "label": "視聴者の男女比", "detail": "男性 51.6% ／ 女性 48.4%", "top": true },
    { "id": "ccu", "value": "46", "label": "主催イベント最大同時接続", "top": true },
    { "id": "cast", "value": "15", "label": "主催イベント出演者数", "top": false },
    { "id": "models", "value": "3D / Live2D", "jp": true, "label": "対応モデル", "top": false }
  ],
  "noteTop": "登録者数は2026年5月に1,000人を達成。…",
  "noteBusiness": "登録者数は2026年5月に1,000人を達成。…"
}
```

| 項目 | 型 | 必須 | 制約 |
|---|---|---|---|
| `stats` | 配列 | 必須 | 3〜6件 |
| `stats[].value` | 文字列 | 必須 | 表示する値。数字以外も可 |
| `stats[].suffix` | 文字列 | 任意 | 小さく表示する単位（`+` など） |
| `stats[].jp` | 真偽値 | 任意 | 日本語の値（文字の大きさを変える） |
| `stats[].top` | 真偽値 | 必須 | トップの帯にも出すか。`true` はちょうど3件 |
| `noteTop` `noteBusiness` | 文字列 | 必須 | 数字の出典と基準日 |

`business/` の「これまでの実績」（出演実績のカード3件）もデータ化できますが、カードごとに項目の数が違う（数字の個数、出典リンク）ため、第4段階で改めて設計します。

## 表示方式の比較

| 観点 | (a) JSを `fetch` して描画＋予備表示（現行方式の拡張） | (b) Jekyll の `_data/` と Liquid でビルド時に埋め込み |
|---|---|---|
| SEO | Google はJSを実行して読むが、反映が遅れることがある。予備表示を最新に保てば、HTMLにも同じ文字が入る | 完成したHTMLに文字が入るので最も確実 |
| OGP | `<head>` はデータ化しないので影響なし（SNSのクローラはJSを実行しない） | 同じく影響なし。将来 `<head>` もデータから作れる |
| 予備表示の二重管理 | 残る。CMSで編集してもHTMLの予備表示は更新されない。ずれると、読み込み失敗時や検索結果に古い内容が出る | 無くなる（データが唯一の情報源） |
| 既存JSONのパス（`data/*.json`） | パスと項目を変えないので、`site.js` の読み込みはそのまま | `_data/` はサイトに公開されないため、`site.js` が読む `data/*.json` を別に残すか、Liquid で出力し直す必要がある。設定を誤ると既存のURLが消える（**要検証**） |
| 改修の規模 | `site.js` に新規JSONの描画処理を追加、該当HTMLにidを付ける程度。小さい | 対象ページに front matter を付け、該当箇所を Liquid に置き換える。`_config.yml` 追加。ローカル確認に Ruby と Jekyll が必要になる。中〜大 |
| 静的構成の維持（AGENTS.md） | 維持できる | GitHub Pages が既にJekyllを実行しているので新しいツールは増えないが、「ビルド工程のない静的サイト」の前提は変わる。**承認が必要（Q-03）** |
| Pages CMS との相性 | JSONファイルを `type: file` で直接編集できる。ただし予備表示は手作業のまま | `_data/*.json` を同じく編集できる。保存のたびにPagesが再ビルドし、HTMLまで更新される |
| 失敗時の挙動 | JSONが壊れても予備表示が出る（ページは壊れない） | データ不備でビルドが失敗すると、直前の公開版が残る。Liquid の書き間違いはページ全体に影響する |
| 先祖返りの危険 | 編集はJSONだけで済むが、予備表示を直すときに `index.html` を触る | 編集はデータだけ。テンプレートを触るのは改修時だけ |

### 推奨

**第1段階は (a) を採用し、予備表示の扱いを変えます。**

1. 毎週変わる番組表と更新情報は、今の方式（JSON＋予備表示）を維持する。`site.js` と既存JSONの形をそのまま使え、改修が最も小さいため。
2. 予備表示は「最新に保つ」から「古くなっても誤解を生まない内容にする」へ方針を変える案がある。例: 番組表の予備表示を「番組表を読み込めませんでした。最新情報はXをご覧ください」とXへのリンクにする（SEO上、番組表の文字がHTMLから消える代償がある）。**決定（Q-06、2026-11-30）：** 番組表の予備表示（`#week` `#weekList`）は、週ごとの内容を書かず、Xへの案内に変える。NEXT ON AIR（`#nextOnAir`）は「最新の予定は X（@i_w_r_v）でお知らせしています」、期間は、`#issueRange` を日付を消して「WEEKLY SCHEDULE」だけにし、`#weekPeriod` は空欄にする（見出しの「Weekly Schedule」と重なるため。責任者の決定）。更新情報の予備表示（`#updatesList`）は現状のまま残す。ただし Pages CMS では更新されないため、`data/updates.json` を変えるたびに古くなることを承知のうえで残す（責任者の決定）。
3. 新規JSON（おすすめ動画、旅行記）は、予備表示を「現時点の内容」として一度だけ書き、以後は更新しない運用も選べる。旅行記カードは検索流入に関わるため、`travel/` `travel/castle/` の記事カードは当面HTML直書きのままにし、トップの「最新話」だけを `travel.json` から描画する案を推奨する。

(b) は予備表示の二重管理を根本から無くせますが、静的構成の前提を変えること、ローカル確認の環境が増えることから、後の段階でのみ検討する選択肢とします（Q-03回答）。

### 編集ツール: Pages CMS の適合性

公式ドキュメント（2026-11-30 時点）で確認できたこと:

- 設定はリポジトリのルートの `.pages.yml`。`type: file` と `path: data/schedule.json` で1つのJSONファイルを編集できる。形式は拡張子から判断される。
- 項目の型: string、text、number、boolean、date、select、image、file、object など。`list: true` で項目を繰り返せ、`list: { min, max }` で件数を制限できる。`required` と `pattern`（正規表現）で入力を検査できる。
- 日付は `format` で保存形式を指定できる（date-fns の書式）。
- 保存のたびにGitのコミットになる。初期設定では、フォームに定義した項目だけが書き込まれ、定義していない項目は消える。残すには `content.merge: true` が必要。
- ホスティング版（app.pagescms.org）は無料プランあり。GitHub App のインストールが必要で、リポジトリの Contents 読み書き権限を与える。MITライセンスで自前の運用もできる。

適合の判断:

| 要件 | 判断 |
|---|---|
| 既存JSONの形（`{"items":[...]}`、`{"days":[...]}`）をそのまま編集できるか | ドキュメントに直接の例が無い。`items` を `type: object` ＋ `list: true` にすれば可能と思われるが **要検証（Q-07）** |
| `days` をちょうど7件に固定 | `list: { min: 7, max: 7 }` で可能と思われる（要検証） |
| 放送日と放送なしの日で必須項目が変わる | 条件付き必須の機能はドキュメントに無い。`off` を任意項目にし、説明文で案内するしかない（検査は弱くなる） |
| `range` から日付・曜日を自動計算 | 機能が無い。手入力になる |
| 予備表示（`index.html`）の同時更新 | できない（JSONしか書かない） |
| JSONの整形（インデント、項目の並び） | ドキュメントに記載なし。保存後に差分が大きくなる可能性がある（要検証） |
| 保存先のブランチ | 直接 `main` へ保存すると即公開になる。保存先ブランチの指定方法はドキュメント上で未確認（要検証） |

Pages CMS で足りない場合（特に、条件付き必須・日付の自動計算・予備表示の同時更新が必要な場合）は、自作のローカル編集アプリ（ブラウザで開くHTMLフォーム。保存したJSONを手元で確認してからcommitする）を選びます。ただし編集はスマホからも行う（Q-08）ため、ローカル編集アプリはスマホでの編集を満たせません。この点でも Pages CMS が有利です。

### Pages CMS の現在の設定（`main` の `.pages.yml`、`cbeddeb` 時点）

責任者が Pages CMS から `main` に `.pages.yml` を作成済みです（コミットの名義は `AWR0916 <301671018+AWR0916@users.noreply.github.com>`。活動名義でありルールどおり、Q-11）。この文書では `.pages.yml` を変更していません。内容と、気になる点は次のとおりです。

| 対象 | 設定 | 気になる点 |
|---|---|---|
| `data/schedule.json` | `type: file`、`format: json`、`fields` で `period` `range` `days`（`date` `dow` `time` `title` `genre` `kind` `url` `off`）を定義 | ① **`note` が定義されていない。** ドキュメントでは、定義していないキーは保存時に書き込まれない（`content.merge: true` で残せる）。このまま保存すると `note` が消え、「キーを消さない」に反する可能性が高い。T1〜T3 で確かめる（Q-12）。**結果：** 消えた。T7a・T7b でも残せなかったため、`note` を必須キーから外した |
| 同上 | `days` に `list: true` のみ | ② 件数の制限（`min: 7, max: 7`）が無い。6日や8日でも保存できる |
| 同上 | 放送日と放送なしの日で同じ項目を使う | ③ 空欄の項目が `"time": ""` や `"off": ""` として保存される可能性がある（要検証）。`site.js` は空文字を「無し」と同じに扱うので表示は変わらない（確認済み、Q-10）。ただし `kind` の選択が空のとき、サイトは `radio`（紫）で表示する |
| 同上 | `required` と `pattern` が無い | ④ 時刻の書式違い（`21時` など）や `url` の `http://` を保存できる。`url` は `site.js` が無効化するが、時刻の書式違いは NEXT ON AIR が計算されなくなる |
| `data/updates.json` | `fields` なし（コード編集） | ⑤ JSONをそのまま書き換えるので、書式ミスがあるとサイトで読み込みに失敗する（予備表示が出る） |
| 保存先 | `main` | ⑥ 保存すると数十秒で公開される。予備表示（`index.html`）は更新されない |

①は、次に Pages CMS から番組表を保存した時点で起きる可能性があるため、**テスト用ブランチでの確認が済むまで、`main` で番組表を保存しないこと**をおすすめします。

直すのはテストの後です（Q-12）。`cms-test` ブランチでは今の `.pages.yml` のまま保存し、設定に無い `note` が消えるかを T1〜T3 で確かめます。直し方（「`note` を `fields` に足す」か「`settings` に `content: { merge: true }` を足す」か）は T7 の結果で決めます。

**T7 の結果（2026-11-30）：** どちらの方法でも空の `note` は残りませんでした。そこで、`merge` は使わず、`note` を必須キーから外しました。`main` の `.pages.yml` は変えず、`schedule.json` の `note` も戻しません。T7c で、`merge` を設定していても放送の日をおやすみに変えると `time` `title` `kind` が消えることも確認しました（`genre` は残った。空欄にして保存したため、空欄を保存しない仕様に `merge` が古い値を戻したと推定。`merge` を採用しない判断で確定）。テストの手順は [Pages CMS テスト手順](cms-test-procedure.md) にまとめました。

## 要件

| ID | 要件 | 優先度 | 受入条件 | 検証方法 |
|---|---|---|---|---|
| REQ-001 | 番組表をフォームで編集できる | 必須 | 7日ぶんの時刻・番組名・種類・放送なしを入力し保存すると、`data/schedule.json` が現行スキーマのまま更新される | 保存後のJSONを `python -m json.tool` で検査し、ローカル表示で `#week` `#weekList` `#nextOnAir` を確認 |
| REQ-002 | 更新情報をフォームで編集できる | 必須 | 最大5件を超えて保存できない。`date` が `yyyy-MM-dd` で保存される | 6件目を追加しようとして拒否されること。※ `updates.json` をフォーム化する段階で満たす。現在はコード編集のため対象外 |
| REQ-003 | 入力ミスで表示が壊れない | 必須 | 時刻の書式違い、`kind` の範囲外、`https://` 以外のURLを保存できない、または保存しても表示側で無効化される | 誤入力を試し、保存可否と表示を確認 |
| REQ-004 | おすすめ動画3件をフォームで差し替えられる | 高 | YouTubeのURLと説明文を入れると（詳しくは追加要件B）、`#radio` のカードとサムネイルが変わる | ローカル表示と390px表示 |
| REQ-005 | 旅行記の最新話をデータ1か所で更新できる | 高 | `travel.json` に回を足すと、トップ `#doors` の「最新話」リンクが変わる | ローカル表示、リンク先の実在確認 |
| REQ-006 | データ化した後も「残すべき要素」が消えない | 必須 | 下の「残すべき要素」の表がすべて残っている | 改修前後の `index.html` を比較し、表の各要素を目視とセレクタで確認 |
| REQ-007 | 既存のJSONのパスと項目名を変えない | 必須 | `data/schedule.json` `data/updates.json` のURLと項目が同じ | 改修前後のJSONの項目を比較 |
| REQ-008 | 編集者がHTMLとGitの知識を必要としない | 必須 | 編集手順書が「フォームを開く→入力→保存→確認」の4段階以内 | 責任者が手順書だけで1週分を更新できること |
| REQ-009 | フォームで保存しても既存のキーが消えない | 必須 | `schedule.json` の `period` `range` `days`、`updates.json` の `items` と各項目のキーが、保存前後で残っている（`note` は必須から外したため対象外） | テスト用ブランチで保存し、[テスト手順](cms-test-procedure.md) の確認1で差分を確認 |
| REQ-010 | スマホから編集できる | 高 | 幅390px前後のスマホのブラウザで、番組表の1日分を入力して保存できる | テスト用ブランチで、責任者のスマホで試す |
| REQ-011 | 実績の数字を1か所で更新できる | 中 | `works.json` を直すと、トップの帯と `business/` の両方が変わる | ローカル表示 |

## 残すべき要素（データ化後も壊さない）

### 正式な表（責任者の資料より。リポジトリ外で管理）

`index.html` を変更・データ化しても消してはいけないものです。2026-09-20に古い `index.html` で上書きし、別の作業で追加した導線を消してしまったことから作られました。

| # | 日付 | 箇所 | 内容 | 現状（`802d527`） | データ化後の維持方法 |
|---|---|---|---|---|---|
| 1 | 2026-09-17 | ナビ | `travel/`「旅行記」、`profile/`「藍・W・楽歌について」 | あり（`index.html:101-102`） | データ化の対象外。HTMLに固定 |
| 2 | 2026-09-17 | 自己紹介の下 | 「プロフィールを詳しく見る」→ `profile/` | あり（`index.html:323`） | 自己紹介は対象外（Q-04）。HTMLに固定 |
| 3 | 2026-10-05 | おすすめ動画・宇都宮城 | リンク先は記事 `travel/castle/utsunomiya/`（YouTube直リンクではない） | あり（`index.html:282`。サムネイルだけYouTubeの画像） | `recommend.json` で `href`（リンク先）と `youtubeId`（サムネイル）を別の項目にする。旅行記の回は記事へ向けることをフォームの説明文に書く |
| 4 | 2026-10-07〜08 | 表紙 | 「YouTubeでチャンネル登録」ボタン（`?sub_confirmation=1`） | あり（`index.html:143`） | 対象外。HTMLに固定 |
| 5 | 2026-10-07〜08 | フッター | 「プライバシーポリシー」「Travel」「Profile」 | あり（`index.html:371-372, 379`） | 対象外。HTMLに固定 |
| 6 | 2026-10-07〜08 | スマホ固定ボタン | 「今週の放送を見る」→ `https://www.youtube.com/@i_w_r_v/streams` | あり（`index.html:386`） | 対象外。HTMLに固定 |
| 7 | 2026-10-11 | 表紙の下 | 3つの入口 `#doors`（見る／読む／応援する） | あり（`index.html:160-190`） | 「読む」の最新話リンクだけを `travel.json` から差し替える。3枚の構成・動詞・主リンクはHTMLに固定。JSONが読めないときは現行のHTMLが残る |
| 8 | 2026-10-11 | 番組表の次 | 「ラジオ番組とおすすめ動画」`#radio` | あり（`index.html:243-295`。番組表 `#programme` の直後） | おすすめ3件だけを `recommend.json` から差し替える。セクションの位置・見出し・AlternativeRadio の紹介はHTMLに固定 |

8項目すべてが現在の `index.html` に残っていること、データ化の方針と矛盾しないことを確認しました。

### 暫定版（初版）との食い違い

初版では正式な表が見つからず、暫定版を作っていました。正式な表と比べた結果は次のとおりです。

| 区分 | 内容 |
|---|---|
| 暫定版に**無かった**もの | #2「プロフィールを詳しく見る」、#3「宇都宮城のおすすめは記事へのリンク」。どちらも初版の設計で消える作りではなかったが、残すべき要素として明記していなかった |
| 暫定版と**粒度が違った**もの | #5 フッター（暫定版はリンク一覧の全体、正式版は3項目）、#6 固定ボタン（暫定版はリンク先URLを明記していなかった） |
| 暫定版に**だけ**あったもの | 番組表 `#programme` と凡例、GA4のイベント名、旅行記の記事カード（`travel/` `travel/castle/`）、固定ボタンを表紙が見えている間は隠す動き（`data-hide-sticky`）。正式な表には無いが、データ化の作業で壊さないための追加の確認項目として残す（下表） |

### 追加の確認項目（正式な表には含まれない）

| 要素 | 理由 |
|---|---|
| GA4のイベント名（`data-analytics-event`。トップに30か所） | JSONから作るリンクにも付けないと、計測が途切れる |
| 表紙の `data-hide-sticky` | 外すと固定ボタンが表紙のボタンと重なる |
| 旅行記の記事カード（`travel/` `travel/castle/`） | 推奨案ではHTML直書きのまま。検索流入に関わる |

## 非機能要件

| 区分 | 要件 |
|---|---|
| 性能 | JSONの追加は1ページあたり2ファイル以内。各ファイルは10KB以下を目安とする。表紙の画像やLCPに関わる要素はデータ化しない |
| 可用性 | JSONの読み込みに失敗しても、ページが空白にならず、予備表示か案内文が出る |
| セキュリティ | 外部データは `textContent` だけで描画し、`innerHTML` を使わない（現行方針）。リンクは許可した形だけ通す。CMSに与える権限はこのリポジトリだけに限る |
| プライバシー | JSONには公開してよい情報だけを書く。問い合わせ者の情報は扱わない |
| アクセシビリティ | 現行の見出し構造、`aria-*`、`alt`、文字サイズ切替を維持する。装飾画像は `alt=""` |
| スマホ表示 | 幅390pxで崩れ、重なり、横方向のはみ出しが無い。長い番組名でも折り返す |
| 運用性 | 保存はGitのコミットとして残り、元に戻せる。編集手順書を用意する |
| 編集環境 | PCとスマホの両方のブラウザで編集できる（Q-08）。Pages CMS のホスティング版を前提にする |
| ファイル形式 | 保存後のJSONは UTF-8（BOMなし）、改行はLF、最後に改行1つ（現在のファイルと同じ）。インデントや項目の並びが変わる場合は、最初の1回で整形を揃え、以後は差分が該当箇所だけになること |

## データとAI利用

- データ分類: すべて公開情報（番組名、日時、記事の題名と要約、公開済みのURLと画像）。
- 保存期間と削除: GitHubのリポジトリに保存し、Gitの履歴に残る。消したい情報はJSONから削除してコミットする。履歴からは消えない点を編集者に周知する。
- AIの役割: 下書き、JSONへの変換、検査の補助。公開の判断は責任者が行う。
- 人の確認: `main` への反映前に、責任者がローカル表示か差分で確認する。
- 禁止出力: 推測した日時・番組名、実在しないURLや画像パス、依頼外のファイルの変更。
- 停止条件: 想定外の差分（依頼外の行の削除・変更）を見つけたら書き戻さず報告する（AGENTS.md「先祖返り防止」）。

## 制約・依存関係・リスク

| ID | リスク | 影響 | 対策 |
|---|---|---|---|
| R-01 | CMSで編集したJSONと、`index.html` の予備表示がずれる | 読み込み失敗時や検索結果に古い内容が出る | 推奨案2（予備表示の方針変更）、または編集手順に予備表示の確認を残す |
| R-02 | Pages CMS が、定義していない項目と、空の値の項目を保存時に消す | 「キーを消さない」に反し、予備表示との突き合わせや将来の利用に支障が出る | T7 で確認した結果、`note` を必須キーから外した。必須キー（`period` `range` `days` と各日の項目、`items` の各項目）は `.pages.yml` に定義し、空にしない。消えた場合は保存後の自動チェック（段階2b）で検知する |
| R-03 | Pages CMS の保存がJSONの整形を変える | 差分が読みにくくなり、先祖返りの見落としにつながる | テスト用ブランチで確認。必要なら整形を揃える |
| R-04 | CMSから `main` へ直接保存すると、確認前に公開される | 誤入力がそのまま公開される | 保存先は `main` のままとし、**保存後の自動チェックで検知する**（移行計画 2b）。検査に失敗すると GitHub 標準の失敗メールが届くので、内容を直して保存し直す。公開そのものは止まらない（GitHub Pages の公開と検査は別に動く） |
| R-05 | 他のAI・利用者の作業と同時に編集し、上書きが起きる | 先祖返り | CMSはGitHub上のファイルを直接編集するため、手元コピーを土台にする事故は起きにくいと思われる。同時編集の挙動は要検証 |
| R-09 | Pages CMS のコミットは `AWR0916`、手作業のコミットは `AWR_sub` の名前で記録される | 履歴に2つの名前が並ぶが、どちらも活動名義で、メールアドレスはGitHubのnoreplyなのでルールどおり（Q-11）。問題なし | 対策は不要。名義を変えたくなった場合は `commit.identity`（`app`／`user`）で変えられる |
| R-07 | GitHub App に Contents 書き込み権限を与える | 第三者サービスがリポジトリに書き込める | このリポジトリだけにインストール。不要になったら外す |
| R-08 | JSで描画する内容が増える | 検索エンジンでの読み取りが遅れる | 検索流入に関わる旅行記カードはHTMLのまま（推奨案3） |
| R-10 | Pages CMS 経由の保存では、検査の失敗メールが誰にも届かない可能性がある（GitHub はワークフローを動かした人に送るが、Pages CMS の保存で誰が動かした扱いになるかは未確認） | 不備に気づかないまま公開が続く | 手動実行で AWR0916 にメールが届くことを確認済み。Pages CMS 経由の保存での実行者は、次回の main 保存時に確認する。案A（Issue の自動作成）は入れない（責任者の決定、2026-11-30） |

制約: ビルドツール・フレームワークを導入しない（AGENTS.md）。X API、VRoid Hub、Instagram を使わない。GitHub Pages の従来方式のまま公開する。保存後の自動チェック（段階2b）はデータを検査するだけで、HTMLを作らないため、ビルド工程には当たらない。

### 失敗通知の代替案（不採用）

R-10 の備えとして検討した案です。2026-11-30、`check-test` ブランチでの手動実行で失敗メールが AWR0916 に届くことを確かめたため、責任者の決定により案Aは入れません。記録として残します。

| 案 | 内容 | 長所 | 短所 |
|---|---|---|---|
| A（不採用） | 検査が失敗したら、ワークフローが Issue を作る。同じ題名の Issue が開いていれば、新しく作らずコメントを足す | Issue はリポジトリを見ている人（所有者は初期設定で対象）に通知されるので、誰が push したかに左右されにくい。実行環境に最初から入っている `gh` を使い、ツールも外部サービスも増えない | ワークフローに Issue の書き込み権限（`issues: write`）が要る。直したあと Issue を手で閉じる必要がある |
| B | GitHub の通知設定で、Actions の失敗をメールで受け取る設定を確かめる | 変更が要らない | 自分が動かした実行にしか届かない、という制約は変わらない |
| C | 週次更新の手順に「保存後に Actions の画面で緑の印を見る」を入れる | 何も増えない | 見落としやすい |

（参考）将来、案Aを導入することになった場合は、`.github/workflows/check-site-data.yml` の `jobs:` に次のジョブを足します。Issue の本文には、実行のURLとコミットだけを入れ、JSONの中身は入れません。

```yaml
  notify-failure:
    needs: check
    if: failure()
    runs-on: ubuntu-latest
    timeout-minutes: 5
    permissions:
      issues: write
    steps:
      - name: Open or update an issue
        env:
          GH_TOKEN: ${{ github.token }}
          GH_REPO: ${{ github.repository }}
          RUN_URL: ${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}
          SHA: ${{ github.sha }}
        run: |
          title="サイトのデータ検査に失敗しました"
          body=$(printf 'data/schedule.json か data/updates.json の検査に失敗しました。\n\nコミット: %s\nログ: %s\n\n直して保存し、検査が通ったらこの Issue を閉じてください。' "$SHA" "$RUN_URL")
          num=$(gh issue list --state open --search "\"$title\" in:title" --json number --jq '.[0].number // empty')
          if [ -n "$num" ]; then
            gh issue comment "$num" --body "$body"
          else
            gh issue create --title "$title" --body "$body"
          fi
```

## 要確認の一覧

### 回答済み（2026-11-30）

| ID | 確認したこと | 回答 | 反映先 |
|---|---|---|---|
| Q-01 | サイネージは `data/*.json` を固定のパスで読んでいるか | サイネージは本サイトのJSONを読まない。対象外 | 対象外のため反映なし（初版の回答を訂正） |
| Q-02 | 「残すべき変更の表」の所在 | 責任者の資料（リポジトリ外）にある。正式なものとして載せる | 残すべき要素 |
| Q-03 | Jekyll の Liquid（方式b）を将来の選択肢とするか | 後の段階でのみ検討する | 推奨 |
| Q-04 | 自己紹介文と実績の変更頻度 | 実績だけ変える | 対象範囲、`works.json` |
| Q-05 | おすすめ動画の件数 | 常に3件 | `recommend.json` |
| Q-06 | 番組表の予備表示を案内文に変えるか | (b) に決定。番組表の予備表示（`#week` `#weekList` `#nextOnAir` `#issueRange` `#weekPeriod`）は日付を含まない X への案内に変える。AGENTS.md と CLAUDE.md の「予備表示を JSON と揃える」規則も同じプルリクエストで直す。更新情報の予備表示は現状のまま残すが、Pages CMS では更新されず古くなることを承知のうえで残す | 推奨2、段階2 |
| Q-07 | Pages CMS のテスト | すでに導入済み（GitHub App を AWR0916 に導入、`main` に `.pages.yml` を設定中）。テストは専用ブランチで行う | Pages CMS の現在の設定、[テスト手順](cms-test-procedure.md) |
| Q-08 | 編集する端末 | スマホからも | 非機能要件、REQ-010 |
| Q-09 | `period` `note` を今後使うか | 使うかどうかに関わらず、キーは消さない（`site.js` が読む既存ファイルの形を保つため）。ただし `note` は T7 の結果により必須から外した | スキーマ案 |
| Q-10 | 空の文字列（`"time": ""`、`"off": ""` など）や、キーの無い日を正しく扱えるか | サイネージは対象外。`index.html` の `site.js` は空文字を「無し」と同じに扱うことを確認済み | Pages CMS の現在の設定③ |
| Q-11 | Pages CMS のコミット名義が `AWR0916` になるのは許容か | 問題なし。`AWR0916` と `AWR_sub` はどちらも活動名義で、メールアドレスはnoreplyなのでルールどおり | R-09 |
| Q-12 | `main` の `.pages.yml` の `note` 未定義を、いつ・どう直すか | テスト後に直す。`cms-test` では今の `.pages.yml` のまま保存し、設定に無い `note` が消えるかを T1〜T3 で確かめる。直し方（`note` を足すか `content.merge: true` か）は T7 の結果で決める。**T7 の結果：** どちらでも残らなかったため、`merge` は使わず、`note` を必須キーから外す | Pages CMS の現在の設定①、R-02、[テスト手順](cms-test-procedure.md) |

### 未回答

現在、未回答の質問はありません。

## 段階的な移行計画

| 段階 | 内容 | 変更するファイル | 完了条件 |
|---|---|---|---|
| 0 | この要件定義書の承認 | `docs/site-editor/requirements.md` | 状態を Approved にする |
| 1 | Pages CMS の検証。テスト用ブランチ `cms-test` で既存の `schedule.json` `updates.json` を保存して差分を確認する（`main` には入れない）。[テスト手順](cms-test-procedure.md) に従う | `cms-test` ブランチだけ | テスト手順の記録表がすべて埋まり、`.pages.yml` の直し方（`note` の追加か `merge` か、件数制限、入力検査）が決まる |
| 2 | 既存2ファイルのフォーム編集を本番運用にする。Pages CMS 版の週次更新手順書を作り、`SCHEDULE_UPDATE_v2.md` から案内する。`.pages.yml` に必須・件数制限・`pattern` を入れる（テスト用ブランチ `cms-test-2` で試してから）。予備表示の扱い（Q-06、旧段階3）も同じプルリクエストで行う | `.pages.yml`、`docs/site-editor/weekly-update.md`、`SCHEDULE_UPDATE_v2.md`、`index.html` の `#week` `#weekList` `#nextOnAir` `#issueRange` `#weekPeriod`、`AGENTS.md` `CLAUDE.md` の予備表示の規則、`.github/scripts/check_site_data.py`（半角数字だけを許す修正） | 責任者が手順書だけで1週分を更新できる（REQ-008）。`cms-test-2` で、入力ミスが保存前に止まり、正しい入力が保存できる（テスト手順 8 で確認済み。空の1日は保存前に止まらず、保存後の検査で検知） |
| 2b | 保存後の自動チェックを入れる。Pages CMS の保存先は `main` のままとし、`main` への push で `data/schedule.json` か `data/updates.json` が変わったとき（手動実行も可）、GitHub Actions でこの文書のスキーマに合っているかを検査する。Python の標準ライブラリだけで書き、新しいツールや外部サービスは増やさない。失敗は GitHub 標準の失敗メールで知らせる。段階1の結果（`note` を必須キーから外す）を反映した要件定義書と同じプルリクエストに入れる | `.github/workflows/check-site-data.yml` `.github/scripts/check_site_data.py` | 正しいデータ（`note` が無いものを含む）で成功し、`period` `range` `days` の欠落・`days` の件数違い・曜日の順番違い・放送の日の `time`（HH:MM）`title` `kind` の不備・`https://` 以外の `url`・`items` の6件以上・`date`（yyyy-MM-dd）`displayDate` `text` の不備で失敗し、場所と内容が日本語でログに出る |
| 3 | （段階2に統合。Q-06 は (b) に決定） | — | — |
| 4a | `recommend.json` を追加し、トップの `#radio` のおすすめ3件に適用（追加要件B） | `data/recommend.json` `assets/site.js` `index.html`（idの付与のみ）`.pages.yml` `.github/scripts/check_site_data.py` `.github/workflows/check-site-data.yml` | REQ-004、REQ-022〜027。残すべき要素 #3・#8 の確認、390px表示、GA4イベント名の確認 |
| 4b | `travel.json` を追加し、トップの `#doors` の最新話に適用 | `data/travel.json` `assets/site.js` `index.html`（idの付与） | REQ-005〜006。今回は行わない |
| 5 | `works.json` を追加し、トップの企業向け帯と `business/` の数字に適用 | `data/works.json` `assets/site.js` `index.html` `business/index.html` | REQ-011 |
| 6 | 必要に応じて方式(b)を再検討 | 未定 | Q-03（後の段階でのみ検討） |
| 7 | AGENTS.md に「残すべき要素」の正式な表を追加し、この要件定義書の「リポジトリ外で管理」の記述を AGENTS.md 参照に変える。**全段階の最後に行う** | `AGENTS.md` `docs/site-editor/requirements.md` | AGENTS.md に正式な表の8項目があり、要件定義書が AGENTS.md を参照している |

各段階は別のブランチとプルリクエストに分け、AGENTS.md の Required checks を行ってから `main` に反映します。

## 承認

| 役割 | 氏名 | 判定 | 日付 |
|---|---|---|---|
| 責任者 | 藍・W・楽歌 | 承認 | 2026-11-30 |
