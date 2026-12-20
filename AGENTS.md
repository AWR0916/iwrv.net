# Repository Instructions

## AI開発標準

本リポジトリの開発は、AI開発標準 `v1.0.0` を基準とします。

[AI開発標準 v1.0.0](https://github.com/AWR0916/ai-development-standard/tree/v1.0.0)

プロジェクト固有規則とAI開発標準が同じ対象に適用される場合は、原則として厳しい規則を適用します。

標準からの例外には、対象規則、理由、影響、代替策、承認者、有効期限を記録します。

## Project scope

藍・W・楽歌（Ai Winston Rucker）の公式サイト <https://iwrv.net/> を管理します。ビルド工程のない静的サイトで、`main` ブランチのルートからGitHub Pagesへ自動公開されます。

目的は、YouTubeチャンネル登録、YouTubeメンバーシップ登録、企業案件・イベント出演の問い合わせ獲得です。

対象外:

- サイト表示に使わないソースコード、資格情報、問い合わせ者の個人情報
- 他リポジトリ向けの指示
- ビルドツールやフレームワークの導入（静的構成を維持します）

背景、デザイン方針、過去の実装判断は `CODEX_HANDOFF.md` に記載しています。ローカルパスなどの内部情報を含むため、このファイルは公開リポジトリでは管理せず、利用者の手元にだけ置きます（`.gitignore` で除外）。手元に無い環境では本ファイルを正とします。本ファイルと矛盾する場合は本ファイルを優先し、手元にある場合は差分を CODEX_HANDOFF.md へ反映します。

`GOOGLE_FORM_TEMPLATE.md`（問い合わせフォーム項目の控え）も同じ理由で手元にだけ置きます。

### サイト構成

- `index.html`: トップページ（今週号）
- `business/` `profile/` `privacy/` `radio/` `travel/` `travel/castle/<城>/`: 各ページ（`index.html`）
- `assets/site.css` `assets/site.js`: 全ページ共通のCSSとJavaScript
- `assets/radio.css` `assets/radio.js`: ラジオ番組ページ（`radio/`）だけで使うCSSとJavaScript
- `data/schedule.json`: 今週の番組表 ／ `data/updates.json`: サイト更新情報
- `data/radio.json`: ラジオの最新回とその前の3回（Actions「Radio latest episode」が自動で書く） ／ `data/radio-pinned.json`: ラジオの特番（Pages CMS で手で入れる）
- `sitemap.xml` `robots.txt` `CNAME`: 公開設定
- `AGENTS.md` `CLAUDE.md`: AI作業の規則（`CLAUDE.md` は本ファイルを読み込み、作業開始時の手順を補足します）

## Project-specific rules

### 先祖返り防止（最優先）

このリポジトリは複数のAI（Claude、Codexなど）と利用者が並行して編集します。他の作業を消す「先祖返り」を最も重大な事故として扱います。2026-09-20に、古い手元コピーで `index.html` を上書きし、旅行記・プロフィールへの導線と記事カードが消える事故が起きました。

- 編集の直前に、フォルダにある最新のファイルを読み直します。以前に読んだ内容や手元のコピーを土台にしません。
- 書き戻すのは依頼された箇所だけです。ファイル全体を作り直して置き換えません。
- 書き戻す前に「現在のファイル → 書き戻す内容」の差分を確認し、依頼外の行が消えたり変わったりしていないことを確かめます。想定外の差分があれば書き戻さず、利用者に報告します。
- 読み直した後に他の作業でファイルが更新されていたら、上書きせずに最新版を読み直して反映し直します。強制上書きは行いません。
- 依頼されていないファイル（CSS、JavaScript、他のページなど）は書き戻しません。
- 作業前に `git log` またはコミット履歴で直近の変更を確認し、自分以外の変更が残っていることを反映前にも確かめます。

### 残すべき要素（消さない・古い内容に戻さない）

`index.html` を変更・データ化・書き戻しするときも、次の10項目を消したり古い内容に戻したりしません（#10 はラジオ番組ページ `radio/index.html` の項目）。2026-09-20 の先祖返り事故をきっかけに作られた表です（経緯と詳細は `docs/site-editor/requirements.md`）。行番号は 2026-12-01（`7945a61`）時点の目安です。変更後は目印で探して確かめます。

| # | 追加日 | 箇所 | 残すもの | 目印（行の目安） | データ化との関係 |
| --- | --- | --- | --- | --- | --- |
| 1 | 2026-09-17 | ナビ | `travel/`「旅行記」、`profile/`「藍・W・楽歌について」 | `#navMenu` 内（101–102行） | HTML に固定 |
| 2 | 2026-09-17 | 自己紹介の下 | 「プロフィールを詳しく見る」→ `profile/` | `.profile-mini-more`（309行） | HTML に固定 |
| 3 | 2026-10-05 | おすすめ動画・宇都宮城 | リンク先は記事 `/travel/castle/utsunomiya/`（YouTube 直リンクにしない） | `#recommendList`（予備表示は267行） | `data/recommend.json` の `href` で記事へ向ける。予備表示も記事へのリンクのまま |
| 4 | 2026-10-07〜08 | 表紙 | 「YouTubeでチャンネル登録」ボタン（`?sub_confirmation=1`） | `.cover-actions`（143行） | HTML に固定 |
| 5 | 2026-10-07〜08 | フッター | 「プライバシーポリシー」「Travel」「Profile」 | `footer.foot`（357–358、365行） | HTML に固定 |
| 6 | 2026-10-07〜08 | スマホ固定ボタン | 「今週の放送を見る」→ `https://www.youtube.com/@i_w_r_v/streams` | `.sticky-cta`（372行） | HTML に固定 |
| 7 | 2026-10-11 | 表紙の下 | 3つの入口 `#doors`（見る／読む／応援する） | `#doors`（160–191行） | 「読む」の最新話リンク `#travelLatest` の文字と `href` だけを `data/travel.json` で差し替える。ほかは HTML に固定 |
| 8 | 2026-10-11 | 番組表の次 | 「ラジオ番組とおすすめ動画」`#radio` | `#radio`（227–280行） | おすすめ3件（`#recommendList` の中身）だけを `data/recommend.json` で差し替える。位置・見出し・AlternativeRadio の紹介・「このほか…」の一文は HTML に固定。「番組ページを見る」のリンク先は `radio/`（2026-12-19 に Wix から変更） |
| 9 | 2026-11-30 | 番組表まわりの予備表示 | 日付を含まない X への案内（`#nextOnAir`「最新の予定は X（@i_w_r_v）でお知らせしています」、`#issueRange`「WEEKLY SCHEDULE」、`#weekPeriod` は空欄、`#week` `#weekList` は X への案内）。**今週の番組や日付に戻さない** | `#issueRange`（130行）、`#nextOnAir`（140行）、`#weekPeriod`（198行）、`#week`（211行）、`#weekList`（216行） | 表示は `data/schedule.json` から描く。予備表示は週ごとに直さない |
| 10 | 2026-12-19 | ラジオ番組ページ `radio/` | 7つの節（表紙・番組について `#about`・コーナー紹介 `#corners`・最新回 `#latest`・バックナンバー `#episodes`・お便り `#letters`・ラジオCM募集 `#cm`）と、お便り・CM応募のフォームへのボタン。コーナー紹介は画像にせず文字で残す | `radio/index.html` の各 `section` の `id` | 次回の放送は `data/schedule.json` の `radio` の日、最新回とバックナンバーは `data/radio.json`、特番は `data/radio-pinned.json` から描く。節の並び・見出し・番組紹介・コーナーの文・フォームのリンクは HTML に固定。予備表示（最新回とバックナンバー）は週ごとに直さない |

### 旅行記の新しい回を公開するとき

1. 記事ページ（`travel/castle/<城>/index.html` と画像）を追加するプルリクエストに、`.pages.yml` の「旅行記の最新話」のリンク先の選択肢（`/travel/castle/<城>/`）の追加を必ず含めます。`travel/castle/` の記事カードと「これから」、`travel/` の連載の説明、`sitemap.xml` も同じプルリクエストで直します。`data/travel.json` はここでは変えません。
2. マージ後に、Pages CMS の「旅行記の最新話」で回の名前とリンク先を切り替え、Actions の「Site data check」が緑になることと、トップの「最新話」が新しい記事に飛ぶことを確かめます。あわせて、更新情報（`data/updates.json`）に「旅行記「◯◯を歩く」を公開」を、公開日・リンク先つきで1件足します（並び順はサイトが日付の新しい順に直します）。5件を超えたら一番古いものを消します。

詳しくは `docs/site-editor/requirements.md` の「旅行記の新しい回を公開するときの手順」に従います。

### 必須

- 変更前に現在の `index.html` を確認します。CSSは `assets/site.css`、JavaScriptは `assets/site.js` に分かれており、全ページで共有しています。
- スマホ表示を最優先します。幅390pxで表示崩れ、重なり、横方向のはみ出しが無いことを確認します。
- 画像パスは大文字・小文字を区別して記述します。GitHub Pagesでは区別されます（例: `.PNG` と `.png` は別のファイルとして扱われます）。
- 依頼された範囲以外のリファクタリングを行いません。
- 利用者が加えた変更を戻しません。`force push`、`reset --hard`、既存変更の巻き戻しを行いません。
- 週次スケジュール画像を追加する場合は同じファイル名で上書きせず、週ごとに新しいファイル名を付けます。ブラウザキャッシュで古い画像が残るのを防ぐためです（現在の番組表は画像を使いません）。
- 番組表は `data/schedule.json`、更新情報は `data/updates.json` を編集します。`index.html` 内の番組表と更新情報は読み込み失敗時の予備表示で、週ごとに直しません（2026-11-30 決定、`docs/site-editor/requirements.md` Q-06）。番組表の予備表示（`#issueRange` `#nextOnAir` `#weekPeriod` `#week` `#weekList`）は日付を含まない案内にしてあり、今週の番組や日付に書き戻しません。更新情報の予備表示（`#updatesList`）は、古くなることを承知で残しています。
- `data/radio.json` は Actions「Radio latest episode」（`.github/workflows/update-radio-latest.yml`）が再生リストから自動で書き換えます（`latest` と `recent`）。人やAIの作業では書き換えません。特番を出すときは Pages CMS の「ラジオの特番」（`data/radio-pinned.json`）を使います。Actions も `main` に直接コミットするので、作業の始めに `git pull` する決まりはそのまま守ります（判断の理由は `docs/radio/adr-001-latest-auto-update.md`）。
- `data/updates.json` には閲覧者に関係する更新だけを記載し、最大5件に保ちます。Analytics設定や内部的な文言調整は記載しません。
- X APIと投稿埋め込み、VRoid Hubのiframe、Instagramを使用しません。いずれも不採用または撤去済みです。

### 推奨

- 既存のデザイン方針と文章のトーンを維持します。黒、アイボリー、金、控えめな紫。明朝体と紙面風の構成。
- 変更内容と変更したファイルを箇条書きで報告します。
- 週次スケジュールの更新は [SCHEDULE_UPDATE_v2.md](SCHEDULE_UPDATE_v2.md) の手順に従います。[SCHEDULE_UPDATE.md](SCHEDULE_UPDATE.md) は旧手順です。

## Required checks

`main` へ反映する前に、次をすべて確認します。

- HTMLの主要タグの開始数と終了数が一致すること
- `data/` のJSON（番組表・更新情報・おすすめ動画・実績・旅行記の最新話・ラジオの最新回と特番）が `python3 -I .github/scripts/check_site_data.py .` の検査に通ること
- 追加・変更した画像パスが実在し、大文字・小文字まで一致すること
- リンク切れと、未設定の `href="#"` が残っていないこと
- 幅390pxでの表示に崩れ、重なり、横方向のはみ出しが無いこと
- `git status` で反映対象を確認したこと
- 反映対象の各ファイルについて、直前のコミットとの差分が依頼した範囲だけであること（他の作業を消していないこと）

反映後、<https://iwrv.net/> で表示を確認します。GitHub Pagesのデプロイに数十秒かかる場合があります。

## 例外

| 項目 | 内容 |
| --- | --- |
| 対象となる標準と規則 | 導入ガイド「文書検査の導入」 — `reusable-documentation-check.yml@v1.0.0` の追加 |
| 適用できない理由 | 本リポジトリは未導入。導入可否を判断していないため |
| 影響 | Markdown文書の自動検査が働かず、書式と相互リンクの逸脱を人手で確認する必要がある |
| 代替策と確認方法 | 上記「Required checks」を変更ごとに手で実施する |
| 承認者 | （未記入） |
| 有効期限と再評価日 | （未記入） |

この例外は、ワークフローを導入した時点で削除します。
