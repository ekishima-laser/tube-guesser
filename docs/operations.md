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
