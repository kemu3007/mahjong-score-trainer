# 点数道場

麻雀の点数計算を練習する、依存ライブラリなしの静的 Web アプリです。
麻雀牌の牌姿 **1,359問** と、翻・符の **534問** を収録しています。
すべての学習機能を、スクロール不要の1画面ゲームUIにまとめています。

## 機能

- **牌姿で点数計算**
  - 麻雀王国の牌画像34種類を使用
  - 麻雀牌・鳴き牌・槓子・ドラ表示牌・場風/自風を表示
  - チー・ポン・明槓・暗槓を含む牌姿を出題
  - ロンとツモの両方を出題
  - 同じ牌姿でロン/ツモの点数が変わる比較問題を150組収録
  - 0〜2本場をランダムに付与
  - 役・翻・符・支払い点を自由入力で回答
  - 答え合わせで役の内訳、符の内訳、計算過程を表示
- **役を覚える**
  - 55役の条件と翻数を検索・絞り込み
  - 牌姿例つき。役ごとの牌姿練習へ移動可能
- **翻・符で点数計算**
  - 実戦で成立する534通りを練習
- 親/子、ロン/ツモ、翻数、役、苦手問題、和了比較での絞り込み
- 翻・符ごとの早見表
- 符の数え方の早見表（面子・雀頭・待ち・例外）
- 正誤判定、計算過程、正答率・連続正解・苦手問題の記録
- スマートフォン対応（手牌は画面幅に合わせて縮小し、14枚を1行で表示）
- PWA 対応（ホーム画面に追加でき、一度開けばオフラインでも起動）

## PWA の更新

`sw.js` はアプリのファイルをキャッシュします。アプリのファイルを更新したら、`sw.js` の `CACHE_VERSION` を上げてください。

## 計算ルール

- 本場は0〜2本場をランダムに付与します。
- 1本場につき、ロンは300点、ツモは各支払い100点を加算します。
- リーチ棒は含みません。
- 数え役満あり、切り上げ満貫なしです。
- 5翻は満貫、6〜7翻は跳満、8〜10翻は倍満、11〜12翻は三倍満、13翻以上は役満です。
- 二倍・三倍などの複合役満にも対応しています。
- 100点未満は切り上げます。

## 入力形式

- ロン：`5200`、`5,200`、`５２００`
- 子のツモ：`1000/2000`、`1000・2000`、`1000 2000`
- 親のツモ：`2000オール`、`2000`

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
node --test tests/scoring.test.js tests/hands.test.js tests/tiles.test.js
```

## 牌姿データの再生成

`hands.js` は Python ライブラリ `mahjong` で生成しています。

```sh
python3 -m pip install mahjong
python3 tools/generate_hands.py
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
app.js                      出題・採点・牌姿表示・役図鑑
scoring.js                  点数計算と回答の解釈
tile-renderer.js            麻雀牌画像の表示
assets/tiles/               麻雀王国の牌画像と出典
hands.js                    牌姿問題データ（1,359問）
yaku-data.js                役図鑑データ（55役）
tests/scoring.test.js       点数計算のテスト
tests/hands.test.js         牌姿データと役名のテスト
tools/generate_hands.py     牌姿データの生成
publish.sh                  GitHub Pages 公開スクリプト
.github/workflows/          GitHub Pages デプロイ設定
```
