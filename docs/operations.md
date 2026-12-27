# 運用

## 公開

Cloudflare Pages で公開する。KVとD1の設定は [wrangler.jsonc](../wrangler.jsonc) で管理する。

### 初回の準備

1. Cloudflare にログインする。

   ```powershell
   npx wrangler login
   ```

2. KVとD1を作り、表示されたIDを [wrangler.jsonc](../wrangler.jsonc) の `kv_namespaces` の `id` と `d1_databases` の `database_id` にそれぞれ設定して、`main` にプッシュする。D1の表は、最初に使用量を記録するときに自動で作られる。

   ```powershell
   npx wrangler kv namespace create CACHE
   npx wrangler d1 create tube-guesser
   ```

3. Cloudflare のダッシュボードの「Workers & Pages」→「Create application」で、下の方にある Pages 用のリンクから Pages のプロジェクトを作り、このリポジトリを接続する。
   - プロジェクト名: `tube-guesser`
   - 本番ブランチ: `main`
   - ビルドコマンド: `npm run build`
   - ビルド出力ディレクトリ: `dist`
   - ルートディレクトリ: 空欄
4. 本番用のAPIキーを作り、使えるAPIを「YouTube Data API v3」だけに制限して、シークレットとして登録する。

   ```powershell
   npx wrangler pages secret put YOUTUBE_API_KEY --project-name tube-guesser
   ```

5. ダッシュボードのデプロイ一覧から、最新のデプロイを再試行する（シークレットは次のデプロイから使われる）。
6. 公開されたURLを開き、チャンネルを検索して遊べることを確かめる。

### 更新

`main` にプッシュすると、自動でビルド・デプロイされる。

古いデプロイは、通常は削除しなくてよい。問題のある版を公開してしまったときだけ、修正版をデプロイしたあとに、Cloudflare のダッシュボードのデプロイ一覧から削除する。

## PLiCy版の更新

PLiCy版は自動では更新されない。ゲームや `content/` の文章を変えたら、次の手順で投稿し直す。

1. `.env.plicy` を用意する（[README](../README.md#plicy版) を参照。初回のみ）。
2. ビルドして、`dist-plicy` の中身をZIPにまとめる。

   ```powershell
   npm run build:plicy
   Push-Location dist-plicy
   tar -a -c -f ../dist-plicy.zip *
   Pop-Location
   ```

3. PLiCyのゲームのアップデートで「全てのデータをアップデート」を選び、`dist-plicy.zip` を投稿する。
4. 埋め込みモードと全画面モードの両方で、動作を確認する。

## 使用量の確認

どちらも無料の範囲で使っているため、上限を超えても料金はかからない。

| 対象 | 1日の上限 | リセット（日本時間） | 確認場所 |
|---|---|---|---|
| YouTube Data API | 10,000ユニット | 16時（米国の夏時間以外は17時） | Google Cloud のコンソール |
| APIへのアクセス（Pages Functions） | 10万回 | 9時 | Cloudflare のダッシュボード |
| KVへの書き込み | 1,000回 | 9時 | 同上 |
| D1への書き込み | 10万行 | 9時 | 同上 |

上限を超えたときの影響は次のとおり。

- YouTube Data API: 未取得のチャンネルは、リセットまで遊べない。
- APIへのアクセス: ページは開けるが、リセットまでチャンネルを検索できない。
- KVへの書き込み: 遊べるが、新しいチャンネルが保存されず、YouTube Data API の使用量が増えやすくなる。
- D1への書き込み: 遊べるが、使用量を記録できず、IPアドレスごとの制限が効かなくなる。

## チャンネルの除外

1. 依頼されたチャンネルの概要欄に「TubeGuesser削除依頼申請中」とあることを確認する。
2. チャンネルIDを `.dev.vars` の `BLOCKED_CHANNELS`（カンマ区切り）に追加する。登録済みのシークレットの値は見られないため、このファイルを控えとして使う。
3. `BLOCKED_CHANNELS` の値全体（すべてのチャンネルID）を、シークレットとして登録する。前の値は上書きされる。

   ```powershell
   npx wrangler pages secret put BLOCKED_CHANNELS --project-name tube-guesser
   ```

4. Cloudflare のダッシュボードのデプロイ一覧から、最新のデプロイを再試行する。
5. 保存データを削除する。

   ```powershell
   npx wrangler kv key delete --binding CACHE --remote "channel:<チャンネルID>"
   npx wrangler kv key delete --binding CACHE --remote "handle:<小文字にした@ハンドル>"
   ```

各拠点にキャッシュされた応答は、最長1時間で消える。
