# つべげっさー

YouTube動画の投稿時期を当てるゲーム。仕様は [docs/spec.md](docs/spec.md) を参照。

## 開発

APIキーは `.dev.vars` に書く（Gitには含めない）。

```
YOUTUBE_API_KEY=<YouTube Data API v3 のキー>
```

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

## 公開

Cloudflare Pages で公開し、GitHub の `main` へのプッシュで自動的にデプロイする。KVと環境変数は [wrangler.jsonc](wrangler.jsonc) で管理する。

### 初回の準備

1. Cloudflare にログインする。

   ```powershell
   npx wrangler login
   ```

2. KVを作り、表示された `id` を [wrangler.jsonc](wrangler.jsonc) の `REPLACE_WITH_KV_NAMESPACE_ID` と置き換えて、コミット・プッシュする。

   ```powershell
   npx wrangler kv namespace create CACHE
   ```

3. Cloudflare のダッシュボードで「Workers & Pages」→「作成」→「Pages」→「Git に接続」を選び、このリポジトリを接続する。
   - プロジェクト名: `tube-guesser`
   - 本番ブランチ: `main`
   - ビルドコマンド: `npm run build`
   - ビルド出力ディレクトリ: `dist`
   - Node.js のバージョンは `.node-version` から読み込まれる。
4. APIキーをシークレットとして登録する。

   ```powershell
   npx wrangler pages secret put YOUTUBE_API_KEY --project-name tube-guesser
   ```

5. ダッシュボードのデプロイ一覧から、最新のデプロイを「再試行」する（シークレットは次のデプロイから使われる）。
6. `https://tube-guesser.pages.dev` を開き、チャンネルを検索して遊べることを確かめる。

Google Cloud のコンソールで、APIキーの使えるAPIを「YouTube Data API v3」だけに制限しておく。

### 更新

`main` にプッシュすると、自動でビルド・デプロイされる。

## チャンネルの除外

1. 依頼されたチャンネルの概要欄に「TubeGuesser削除依頼申請中」とあることを確認する。
2. チャンネルIDを [wrangler.jsonc](wrangler.jsonc) の `BLOCKED_CHANNELS`（カンマ区切り）に追加し、`main` にプッシュする。
3. 保存データを削除する。

   ```powershell
   npx wrangler kv key delete --binding CACHE --remote "channel:<チャンネルID>"
   npx wrangler kv key delete --binding CACHE --remote "handle:<小文字にした@ハンドル>"
   ```

各拠点にキャッシュされた応答は、最長1時間で消える。
