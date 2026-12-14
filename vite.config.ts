import react from '@vitejs/plugin-react'
import { marked } from 'marked'
import { defineConfig, type Plugin } from 'vite'

/** content/*.md を { title, html } として読み込む。題名は最初の「# 見出し」 */
function markdownPages(): Plugin {
  return {
    name: 'markdown-pages',
    transform(code, id) {
      if (!id.endsWith('.md')) return
      const title = /^# (.+)$/m.exec(code)?.[1].trim() ?? ''
      const html = marked
        .parse(code, { async: false })
        // リンクはすべて新しいタブで開く
        .replaceAll('<a href=', '<a target="_blank" rel="noreferrer" href=')
      return { code: `export default ${JSON.stringify({ title, html })}`, map: null }
    },
  }
}

export default defineConfig({
  plugins: [markdownPages(), react()],
  server: {
    proxy: { '/api': 'http://127.0.0.1:8788' },
  },
})
