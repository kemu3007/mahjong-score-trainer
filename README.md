# 点数道場

麻雀の点数計算を練習する、依存ライブラリなしの静的 Web アプリです。
親子・ロン/ツモ・1〜13翻・11種類の符のうち、実戦で成立する **534問** を収録しています。

## 機能

- 翻・符から点数を答える自由入力形式
  - ロン：`5200`、`5,200`、`５２００`
  - 子のツモ：`1000/2000`、`1000・2000`、`1000 2000`
  - 親のツモ：`2000オール`、`2000`
- 親/子、ロン/ツモ、翻数、苦手問題での絞り込み
- 翻・符ごとの早見表。必要なときだけ開けます。現在の問題と同じ条件の表では該当マスを強調
- 実戦で成立しない翻・符の組み合わせは除外
- 正誤判定、計算過程、正答率・連続正解・苦手問題の記録
- 534問から選べる問題一覧
- スマートフォン対応

## 計算ルール

- 本場・リーチ棒は含みません。
- 数え役満あり、切り上げ満貫なしです。
- 5翻は満貫、6〜7翻は跳満、8〜10翻は倍満、11〜12翻は三倍満、13翻以上は数え役満です。
- 100点未満は切り上げます。

## ローカルで開く

`index.html` をブラウザーで開くだけで動作します。
ローカルサーバーを使う場合：

```sh
python3 -m http.server 8080
```

`http://127.0.0.1:8080/` を開きます。

## テスト

Node.js 18以降で実行できます。

```sh
node --test tests/scoring.test.js
```

## GitHub Pages で公開

`.github/workflows/deploy-pages.yml` を同梱しています。`main` または Issue 番号を使った作業ブランチへの push、または手動実行で GitHub Pages へデプロイされます。

### 1コマンドで公開

GitHub CLI (`gh`) でログイン済みなら、次のコマンドでリポジトリ作成・Pages 有効化・push まで実行できます。

```sh
cd mahjong-score-trainer
chmod +x publish.sh
./publish.sh
```

リポジトリ名を変える場合は `./publish.sh my-mahjong-app`、既存の Issue を使う場合は `./publish.sh my-mahjong-app 12` のように指定します。Issue 番号を省略すると、公開用の Issue を自動作成します。スクリプトは `feat/#番号` ブランチと `#番号 麻雀点数計算アプリを公開` というコミットを作ります。

### 手動で公開

Issue #1 の場合の例です。

```sh
git init
git switch -c 'feat/#1'
git add .
git commit -m '#1 麻雀点数計算アプリを公開'
gh repo create mahjong-score-trainer --public --source=. --remote=origin
gh api --method POST repos/{owner}/mahjong-score-trainer/pages -f build_type=workflow
gh api --method PUT repos/{owner}/mahjong-score-trainer/environments/github-pages -F deployment_branch_policy=null
git push -u origin 'feat/#1'
```

`{owner}` は GitHub のユーザー名または Organization 名に置き換えてください。
`feat/#1` とコミット名の `#1` は、対象 Issue の番号に合わせてください。
GitHub Actions のデプロイが終わると、次の URL で公開されます。

```text
https://{owner}.github.io/mahjong-score-trainer/
```

既存リポジトリに置く場合は、GitHub の **Settings → Pages → Build and deployment → Source** で **GitHub Actions** を選び、ブランチを push してください。

## ファイル構成

```text
index.html                  画面
styles.css                  スタイル
app.js                      出題・採点・表・学習記録
scoring.js                  点数計算と回答の解釈
tests/scoring.test.js       計算ロジックのテスト
publish.sh                  GitHub Pages 公開スクリプト
.github/workflows/          GitHub Pages デプロイ設定
```
