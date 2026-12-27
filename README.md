# つべげっさー

YouTubeチャンネルの動画の投稿時期を当てるゲーム。

出題された動画を、そのチャンネルの動画を投稿順に並べたリストから探して選ぶ。選んだ動画と出題動画の投稿日時が近いほど、また早く答えるほど得点が高い。サムネイルやタイトルの文字を開くと手がかりが増えるが、得点は下がる。

## AIの使用について

コーディングにはAIを使用しています。
ただし以下の内容に関しては人が作成しています。

- ロゴのデザイン作成（SVG出力後のpngへの変換はAI）
- ゲームのプレイヤーが読む文章（ひな形やたたき台にAIの作成した文章はありましたが、必ず自分の言葉になるようにしています）
- UI（コーディングはAIですが、完全に想定通りのものになるように繰り返し直させています）
- この「AIの使用について」の文章

## 機能

- @ハンドル、チャンネルURL、動画URLでチャンネルを指定
- 出題数・動画の種類（通常動画・Shorts・ライブ配信）・出題の偏りなどの設定
- 結果のXへの投稿と、出題設定付きの共有リンク
- 配信者向けの設定（コメントや配信者を映すスペース、1問だけのお試し）

詳しい仕様は [docs/spec.md](docs/spec.md) を参照。

## 技術構成

React + TypeScript + Vite の画面と、Cloudflare Pages Functions のAPIで動く。動画の情報は YouTube Data API v3 で取得し、Cloudflare KV に、APIの使用量は Cloudflare D1 に保存する。

## 開発

Node.js のバージョンは [.node-version](.node-version) を参照。

YouTube Data API v3 のAPIキーを `.dev.vars` に書く（Gitには含めない）。

```
YOUTUBE_API_KEY=<APIキー>
```

このキーは、本番用とは別のGoogle Cloudプロジェクトで作る（クォータがプロジェクト単位のため）。

```powershell
npm install
npm run dev:api   # API（別のターミナルで起動）
npm run dev       # 画面 http://localhost:5173
```

| コマンド | 内容 |
|---|---|
| `npm run build` | 型チェックとビルド |
| `npm run lint` | 静的解析 |
| `npm test` | テスト |

### ダミーのチャンネルでの表示

見本用に、架空のチャンネルで動かせる。APIキーと `dev:api` は不要。

```powershell
npm run dev:dummy   # http://localhost:5174
```

入力欄に何を入れても、ダミーのチャンネルが見つかる。情報は [dummy/](dummy/) のファイルで設定し、ページを再読み込みすると反映される。間違いがあるとターミナルに表示される。

- `channel.json`: チャンネルの名前・ハンドル・アイコン
- `videos.csv`: 動画の一覧
  - 種類は「動画」「ショート」「ライブ」のどれか。
  - 再生回数・長さ・サムネイルは省略でき、空欄なら自動で決まる。
- `images/`: アイコンとサムネイルの画像。サムネイルは16:9で、幅は120pxより大きくする。

### PLiCy版

ゲーム投稿サイト [PLiCy](https://plicy.net/) 向けに、埋め込みプレーヤーのない版をビルドできる。APIは自サイトのものを使うため、先に自サイトを公開しておく。

1. 自サイトのURLを `.env.plicy` に書く（Gitには含めない）。

   ```
   VITE_SITE_ORIGIN=https://<自サイトのドメイン>
   ```

2. `npm run build:plicy` を実行する。
3. `dist-plicy` の中身（`index.html` が一番上の階層）をZIPにまとめ、PLiCyに投稿する。更新の手順は [docs/operations.md](docs/operations.md#plicy版の更新) を参照。

## ドキュメント

- [docs/spec.md](docs/spec.md): 仕様
- [docs/operations.md](docs/operations.md): 運用（公開・更新の手順、使用量の確認、チャンネルの除外）
- [content/](content/): 利用規約などのページの文章

## 類似サイトの作成

同じ仕組みのゲームは、許可や連絡なしに作れる。ただし「つべげっさー」の名前は使えない。詳しくは [類似ゲームの作成について](content/similar-sites.md) を参照。

## ライセンス

コードは [MITライセンス](LICENSE) で利用できる。次のものは対象外。

- つべげっさーのロゴとアイコン（`design/`、`public/` の `logo.svg`・`favicon.svg`・`apple-touch-icon.png`）
- サイトに載せる文章（`content/`）
- YouTubeのロゴ（`public/youtube/`。権利はGoogleにある）
