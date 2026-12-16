# 運用

## チャンネルの除外

1. 依頼されたチャンネルの概要欄に「TubeGuesser削除依頼申請中」とあることを確認する。
2. チャンネルIDを環境変数 `BLOCKED_CHANNELS`（カンマ区切り）に追加して再デプロイする。
3. 保存データを削除する。

   ```powershell
   npx wrangler kv key delete --binding CACHE --remote "channel:<チャンネルID>"
   npx wrangler kv key delete --binding CACHE --remote "handle:<小文字にした@ハンドル>"
   ```

各拠点にキャッシュされた応答は、最長1時間で消える。
