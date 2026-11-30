# Pages CMS テスト手順（テスト用ブランチ `cms-test`）

- 状態: Draft
- 最終更新日: 2026-11-30
- 関連資料: [要件定義書](requirements.md)（REQ-009、REQ-010、R-02〜R-05、R-09）

## 目的

Pages CMS で `data/schedule.json` と `data/updates.json` を保存したとき、ファイルがどう変わるかを、公開に影響しないブランチで確かめます。確認するのは次の4点です。

1. キーの欠落（特に `note`）
2. 空の項目の追加（`"time": ""` など）
3. 改行コードと整形（LF、最後の改行、BOM、インデント、項目の並び）
4. コミット名義

GitHub Pages は `main` ブランチだけを公開します。`cms-test` で保存しても `https://iwrv.net/` には影響しません。

## 注意

- **`main` には絶対にマージしない。** テストが終わったらブランチを削除します。
- 保存する前に、Pages CMS の画面で選択中のブランチが `cms-test` であることを必ず確認します。`main` のまま保存すると、そのまま公開されます。
- テストが済むまで、`main` で番組表（今週の番組表）を保存しないでください。いまの `.pages.yml` には `note` の定義が無く、保存すると `note` が消える可能性があります（要件定義書 R-02）。

## 1. テスト用ブランチを作る

どちらか一方で作ります。

### 方法A: GitHub の画面で作る（おすすめ）

1. `https://github.com/AWR0916/iwrv.net` を開く。
2. 左上のブランチ表示（`main`）を押す。
3. 入力欄に `cms-test` と入れ、「Create branch cms-test from main」を押す。

`.pages.yml` は `main` にあるので、`cms-test` にもそのまま引き継がれます。

### 方法B: PowerShell で作る

サイトのフォルダで、1行ずつ実行します。未コミットの変更が無いことを先に確かめてください。

```powershell
git status
```

```powershell
git switch main
```

```powershell
git pull --ff-only origin main
```

```powershell
git switch -c cms-test
```

```powershell
git push -u origin cms-test
```

```powershell
git switch main
```

## 2. 保存前の状態を控える

比べる基準は `main` の最新です。サイトのフォルダで実行します。

```powershell
git fetch origin
```

2026-11-30時点の `main` は、2ファイルとも UTF-8（BOMなし）、改行LF、最後に改行1つです。確かめ方は「確認3」「確認4」と同じで、`origin/cms-test` を `origin/main` に置き換えて実行します。

## 3. Pages CMS でブランチを切り替える

1. `https://app.pagescms.org/` を開き、`iwrv.net` を選ぶ。
2. 画面のブランチの選択欄で `cms-test` を選ぶ（選択欄の位置と名前は画面で確認してください。この手順書では確認できていません）。
3. 選択中のブランチが `cms-test` になっていることを確かめる。

## 4. テストを行う

1つ保存するたびに「5. 確認する」を行い、結果を「6. 記録表」に書きます。

T1〜T6 は、**今の `.pages.yml` のまま**（`note` を足さず、`merge` も設定しない）行います。設定に無い `note` が消えるかどうかを、T1〜T3 で確かめるためです（要件定義書 Q-12）。

| No. | 操作 | 主に見ること |
|---|---|---|
| T1 | 「今週の番組表」を開き、**何も変えずに**保存する（変更なしで保存できない場合は、その旨を記録して T2 へ） | 整形の変化、`note` の欠落、空の項目の追加 |
| T2 | 月曜の `genre` を1文字だけ変えて保存する | 変えた行以外が変わらないか |
| T3 | 水曜（おやすみの日）を開き、何も変えずに保存する | おやすみの日に `"time": ""` `"title": ""` `"kind": ""` などが足されないか |
| T4 | 月曜（放送の日）に `"off": ""` が足されないかを、T1〜T3 の結果で確認する | 放送の日の空の項目 |
| T5 | 「更新情報（コード表示）」を開き、先頭の項目の `text` の末尾に「（テスト）」と足して保存する | コード編集で整形や改行が変わらないか |
| T6 | スマホのブラウザで Pages CMS を開き、`cms-test` で T2 と同じ操作をする | スマホで入力・保存ができるか（REQ-010） |
| T7a | `schedule.json` を `main` と同じ内容に戻してから、`cms-test` の `.pages.yml` の `schedule` の `fields` に `note`（`type: string`）を足し、T1 をやり直す | `note` が残るか |
| T7b | `schedule.json` と `.pages.yml` を `main` と同じ内容に戻してから、`.pages.yml` に `settings: { content: { merge: true } }` を足し、T1 をやり直す | `note` が残るか。T7a とどちらがよいか |
| T7c | T7b の設定のまま、月曜を「おやすみ」に変えて保存する（`time` `title` `genre` を空欄、`kind` は外せる範囲で外し、`off` に「おやすみ」） | `merge` のせいで、月曜に古い `time` `title` `genre` `kind` が残らないか（`off` と `time` が同じ日に並ばないか） |

T7 の `.pages.yml` の変更は `cms-test` だけで行います。`main` の `.pages.yml` は変えません。直し方（`note` を足すか `content.merge: true` か）は、T7a と T7b の結果で決めます（結果：どちらでも残らなかったため、`note` を必須キーから外した。記録表の「T7 の結論」を参照）。

T1〜T3 で `note` が消えていた場合、そのままでは T7 で残るかを確かめられません。T7a・T7b の前に、`cms-test` の `schedule.json`（T7b では `.pages.yml` も）を `main` と同じ内容に戻します。PowerShell では次のとおりです（`cms-test` の中だけを戻します）。

```powershell
git switch cms-test
```

```powershell
git pull --ff-only origin cms-test
```

```powershell
git fetch origin
```

```powershell
git restore --source=origin/main data/schedule.json
```

```powershell
git commit -m "cms-test: schedule.json を main と同じ内容に戻す" -- data/schedule.json
```

```powershell
git push origin cms-test
```

```powershell
git switch main
```

T7b で `.pages.yml` も戻すときは、`restore` と `commit` の `data/schedule.json` を `data/schedule.json .pages.yml` にします。GitHub の画面で直接ファイルを編集して戻しても構いません。

## 5. 確認する

サイトのフォルダで実行します。

```powershell
git fetch origin
```

### 確認1: 変わったファイルが対象だけか

```powershell
git diff --name-only origin/main origin/cms-test
```

`data/schedule.json`、`data/updates.json`（T7 では `.pages.yml` も）以外が出たら、記録して報告してください。

### 確認2: 差分の中身（キーの欠落・空の項目）

```powershell
git diff origin/main origin/cms-test -- data/schedule.json
```

- `-` だけの行に `"note"` や `"period"` があれば、**キーの欠落**です。
- `+` の行に `""` や `null` があれば、**空の項目の追加**です。
- 全行が `-` と `+` で入れ替わっていれば、**整形が変わった**ことを示します（インデント、項目の並び、1日1行が複数行になる、など）。

> PowerShell 5.1 では、`git show ... | python` のようにコマンド同士をパイプでつなぐと、文字コードと改行が変わってしまいます。以下のコマンドは、Python から git を直接呼ぶ形にしてあります。

### 確認3: JSONとして正しいか、キーの一覧

次の1行で、JSONとして読めるかどうかと、キーの一覧を表示します。読めなければエラーが出ます。

```powershell
python -c "import json,subprocess as s; d=json.loads(s.run(['git','show','origin/cms-test:data/schedule.json'],capture_output=True).stdout); print('JSON OK', sorted(d)); [print(i, sorted(x)) for i,x in enumerate(d['days'])]"
```

`main` 側でも実行して比べます（2026-11-30時点の `main` の結果は下のとおり）。

```powershell
python -c "import json,subprocess as s; d=json.loads(s.run(['git','show','origin/main:data/schedule.json'],capture_output=True).stdout); print('JSON OK', sorted(d)); [print(i, sorted(x)) for i,x in enumerate(d['days'])]"
```

```text
JSON OK ['days', 'note', 'period', 'range']
0 ['date', 'dow', 'genre', 'kind', 'time', 'title']
1 ['date', 'dow', 'genre', 'kind', 'time', 'title']
2 ['date', 'dow', 'off']
3 ['date', 'dow', 'off']
4 ['date', 'dow', 'kind', 'time', 'title']
5 ['date', 'dow', 'kind', 'time', 'title']
6 ['date', 'dow', 'kind', 'time', 'title']
```

`cms-test` 側で1行目から `note` が消えていれば、キーの欠落です。2・3行目（おやすみの日）に `time` `title` などが増えていれば、空の項目の追加です。

`updates.json` は次で確かめます。

```powershell
python -c "import json,subprocess as s; d=json.loads(s.run(['git','show','origin/cms-test:data/updates.json'],capture_output=True).stdout); print('JSON OK', sorted(d)); [print(i, sorted(x)) for i,x in enumerate(d['items'])]"
```

### 確認4: 改行コード・最後の改行・BOM

```powershell
python -c "import subprocess as s; b=s.run(['git','show','origin/cms-test:data/schedule.json'],capture_output=True).stdout; print('BOM' if b[:3]==b'\xef\xbb\xbf' else 'BOMなし', 'CRLFあり' if b'\r\n' in b else 'LFのみ', '最後に改行あり' if b.endswith(b'\n') else '最後に改行なし')"
```

2026-11-30時点の `main` では「BOMなし LFのみ 最後に改行あり」です。`updates.json` も、コマンドの `schedule.json` を `updates.json` に置き換えて同じように確かめます。差分の最後に `\ No newline at end of file` と出た場合も「最後に改行なし」です。

手元の `git ls-files --eol` の `w/crlf` は、Windowsの設定（`core.autocrlf=true`）で手元のファイルだけがCRLFになっているという意味です。リポジトリの中身は `i/lf` で判断します。

### 確認5: コミット名義

```powershell
git log origin/main..origin/cms-test --format="%h | 作成者 %an <%ae> | コミッター %cn <%ce> | %s"
```

`AWR0916 <301671018+AWR0916@users.noreply.github.com>` か、`AWR_sub` か、Pages CMS の名前かを記録します。`AWR0916` と `AWR_sub` はどちらも活動名義で、メールアドレスがGitHubのnoreplyならルールどおりです（要件定義書 Q-11、R-09）。それ以外の名前やメールアドレスが出た場合だけ報告してください。

### 確認6: 表示（任意）

`cms-test` は公開されないので、手元で表示を確かめます。

```powershell
git switch cms-test
```

```powershell
git pull --ff-only origin cms-test
```

```powershell
python -m http.server 8000
```

`http://localhost:8000/` を開き、番組表（PCとスマホ幅390px）、NEXT ON AIR、更新情報を確認します。確認後は Ctrl+C でサーバーを止め、`main` に戻ります。

```powershell
git switch main
```

## 6. 記録表

| No. | 保存できたか | キーの欠落 | 空の項目の追加 | 整形の変化 | 改行・BOM | コミット名義 | メモ |
|---|---|---|---|---|---|---|---|
| T1 | **保存できない仕様**。変更が無いと Save ボタンが押せない（責任者の確認） | —（保存できないため、変更なしの保存で `note` が消えることは無い。最初に何かを変えて保存したとき、T2 のように消える） | — | — | — | — | — |
| T2 | できた（`4f963b5`、月曜 `genre` を「ラジオ番組テスト」に変更） | **あり：`note` が消えた**（`"note": ""` の行が削除）。`period` `range` `days` と各日のキーは残った | **なし**（放送の日・おやすみの日とも、元に無かったキーは増えていない） | **あり**：1日1行の書き方が、キーごとに1行（インデント2文字）に変わった。キーの並び順は同じ。変えた `genre` 以外の値は同じ | LFのみ・BOMなしは同じ。**最後の改行が無くなった**（`\ No newline at end of file`） | `AWR0916 <301671018+AWR0916@users.noreply.github.com>`（作成者・コミッターとも） | 差分は48行追加・9行削除。値の変更は1か所だけ |
| T3 | **保存できない仕様**。変更が無いと Save ボタンが押せない（責任者の確認） | — | おやすみの日（水・木）は `date` `dow` `off` だけで、`time` `title` `kind` などは**増えていない**（T2 と T6 で別の日を保存した後のファイルで確認） | — | — | — | 空欄の項目は保存されない |
| T4 | （T1〜T3 の結果で判定） | — | 放送の日（月・火・金・土・日）に `"off": ""` は**増えていない**。`url` も増えていない | — | — | — | — |
| T5 | できた（`9b88fc2`、`updates.json` 先頭の `text` の末尾に「テスト」） | なし（`items` と各項目の `date` `displayDate` `href` `text` が残った） | なし | **なし**（変えた1行だけの差分。インデントも元のまま） | 変化なし（LFのみ・BOMなし・最後に改行あり） | `AWR0916 <301671018+AWR0916@users.noreply.github.com>` | コード編集では整形が変わらない |
| T6 | できた（`2e696b0`、月曜 `genre` を「ラジオ番組テストン」に変更）。**スマホのブラウザから保存**（責任者の確認）。REQ-010 を満たす | 新たな欠落なし（`note` は T2 で消えたまま） | なし | なし（T2 で整形が変わった後なので、変えた1行だけの差分） | 最後の改行なしのまま。LFのみ・BOMなし | `AWR0916 <301671018+AWR0916@users.noreply.github.com>` | 2回目以降の保存では差分が該当箇所だけになる |

確認日: 2026-11-30。比べる基準は `cms-test` を作った時点の `main`（`ea4e25e`）です。`origin/main` は、この確認の前に Pages CMS の保存で変わっていました（下の「`main` で起きていたこと」）。

確認1（変わったファイル）: `data/schedule.json` と `data/updates.json` だけ。`.pages.yml` やほかのファイルは変わっていない。
確認3（JSONとして正しいか）: `cms-test` の2ファイルとも JSON として読める。

### `main` で起きていたこと（2026-11-30 12:03〜12:05）

`cms-test` での保存（12:05〜12:07）より前に、`main` にも Pages CMS の保存が4回入っていました。責任者がブランチを切り替える前に `main` で試したもので、値は元に戻しています（責任者の確認）。

| コミット | ファイル | 内容 |
|---|---|---|
| `9a2b005` | `schedule.json` | 月曜 `genre` を「ラジオ番組テスト」に変更。**`note` が消え、整形が変わり、最後の改行が無くなった** |
| `01dc7fd` | `updates.json` | 先頭の `text` に「テスト」を追加 |
| `ee008e5` | `updates.json` | 「テスト」を削除（元に戻った） |
| `c6e16e6` | `schedule.json` | 月曜 `genre` を「ラジオ番組」に戻した。**`note` の欠落、整形の変化、最後の改行なしは残ったまま** |

`main` の値（番組名・日時など）は元と同じで、`site.js` は `note` を使わないため、サイトの表示は変わりません。ただし `main` の `schedule.json` から `note` のキーが消えており、「キーを消さない」（要件定義書 REQ-009）に反した状態です。
| T7a | できた（`2a430d6`、月曜 `genre` を「ラジオ番組T7a」に変更。準備は `7829a25` `c631385` で `schedule.json` を `ea4e25e` に戻し、`.pages.yml` に `note` を追加） | **あり：`note` が消えた**。`.pages.yml` に `note` を定義していても、値が空（`""`）だと保存時に書き込まれない | なし | あり（T2 と同じ。キーごとに1行、インデント2文字、キーの並び順は同じ） | LFのみ・BOMなし。最後の改行が無くなった | `AWR0916 <301671018+AWR0916@users.noreply.github.com>` | **`note` を足す方法では、空の `note` を残せない**。T3 の「空欄の項目は保存されない」と同じ動き |
| T7b | できた（`7886b34`、月曜 `genre` を「ラジオ番組T7b」に変更。準備は `6332f1b` で `schedule.json` と `.pages.yml` を `ea4e25e` に戻し、`settings.content.merge: true` を追加） | **あり：`note` が消えた**。`merge: true` を設定しても、フォームに無い `note` は残らなかった | なし | あり（T2 と同じ） | LFのみ・BOMなし。最後の改行が無くなった | `AWR0916 <301671018+AWR0916@users.noreply.github.com>` | **`merge` の方法でも `note` を残せない**。設定の書き方が違うのか、JSONでは効かないのかは不明 |
| T7c | できた（`b0aaa59`、月曜を「おやすみ」に変更） | なし（`note` は T7b で消えたまま） | なし | なし（変えた日だけの差分） | T7b と同じ | `AWR0916 <301671018+AWR0916@users.noreply.github.com>` | 月曜は `date` `dow` `genre` `off` になった。**`time` `title` `kind` は消え、`off` と `time` は同じ日に並んでいない**。ただし **`genre`（「ラジオ番組T7b」）が残った**。責任者は `genre` の欄を空にして保存した（記憶の範囲で）。**推定：空欄の項目は保存されないため、`merge` が古い値を戻した**（責任者の推定）。なお T7b では、同じ `merge` の設定でも `note` は消えており、仕組みは完全には説明できていない。サイトは `off` がある日の `genre` を表示しないので、表示には影響しない |

T7 の結論: `note` を足す方法（T7a）でも、`merge` の方法（T7b）でも、空の `note` は残せなかった。`note` はサイトのどこからも読まれていないため、`note` を必須キーから外す（スキーマと自動チェックの対象から外す）。`merge` は使わない。T7c で、`merge` が空にした項目の古い値を戻すと考えられるため、この判断で確定（責任者の決定、2026-11-30）。

## 7. 後片付け

1. 記録表を埋め、結果を要件定義書に反映する（`.pages.yml` の直し方を決める）。
2. `cms-test` ブランチを削除する。GitHub の「Branches」画面からゴミ箱のボタンで削除できます。`main` には影響しません。
3. 手元にもブランチを作った場合（方法B）は、`main` に戻ってから手元のブランチも削除します。

```powershell
git branch -D cms-test
```

`-D` は、マージしていないブランチも削除します。`cms-test` は `main` にマージしないので、`-D` を使います。

（`cms-test` は 2026-11-30 に削除済み。）

## 8. 段階2：入力制限のテスト（テスト用ブランチ `cms-test-2`）

`main` から作った `cms-test-2` に、`.pages.yml` の必須（`period` `range` `date` `dow`）、`pattern`（`range` `date` `time` `url`）、件数制限（`days` を7件ちょうど）を入れて試しました（`3978336`）。確認日: 2026-11-30。

| No. | 操作 | 期待 | 結果 |
|---|---|---|---|
| T8-1 | 月曜の「開始時刻」を `21時` にして保存 | 保存できない | 保存できなかった（知らせの文言は記録なし） |
| T8-2 | 月曜の「待機所URL」に `http://example.com` を入れて保存 | 保存できない | 保存できなかった（同上） |
| T8-3 | 「7日分」を1日増やす、または1日減らして保存 | 保存できない | 保存できなかった（同上） |
| T8-4 | 月曜の「ジャンル」を1文字変えて保存 | 保存できる。おやすみの日の空欄の「開始時刻」で止まらない | **保存できた**（`24545ab`）。ただし**日曜が空の `{}` になって保存された**（下記） |
| T8-5 | 「期間」を空にして保存 | 保存できない | 保存できなかった（同上） |

**T8-4 で分かったこと：** `24545ab` では、月曜の `genre` の変更と同時に、日曜（`date` `dow` `time` `title` `kind`）が消え、中身の無い `{}` が7件目として保存されました。T8-3 で日曜を消した（または1日足して消した）あと、空の1日が残ったまま保存されたと考えられます（要確認）。`date` と `dow` を必須にしていても、**中身が空の1日は保存前に止まりませんでした**。

このデータを保存後の検査（`.github/scripts/check_site_data.py`）にかけると、「days[6]（SUNの日）: キー「date」がありません」など5件の問題で失敗しました。保存前の制限で止めきれない入力ミスも、保存後の検査で検知できることを確認しました。

**結論：** `.pages.yml` の必須・`pattern`・件数制限は、入力ミスを保存前に減らす効果があるため `main` に入れる。止めきれない場合（空の1日など）は、保存後の自動チェックで検知する。週次更新の手順書に「1日を消したり足したりしたら、7日すべての中身を確かめてから保存する」と書く。
