import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { Marked, type Tokens, type TokenizerAndRendererExtension } from 'marked'
import markedFootnote from 'marked-footnote'
import { dummyApi } from './dummy/plugin.ts'

type BoxToken = Tokens.Generic & { titleTokens: Tokens.Generic[]; tokens: Tokens.Generic[] }

/** 「::: タイトル」から「:::」までを、枠で囲んだ領域にする */
const box: TokenizerAndRendererExtension = {
  name: 'box',
  level: 'block',
  start: (src) => /^:::/m.exec(src)?.index,
  tokenizer(src) {
    const match = /^:::[^\S\n]*(.*)\n([\s\S]*?)\n:::[^\S\n]*(?:\n|$)/.exec(src)
    if (!match) return
    const token: BoxToken = {
      type: 'box',
      raw: match[0],
      titleTokens: this.lexer.inlineTokens(match[1].trim()),
      tokens: [],
    }
    this.lexer.blockTokens(match[2], token.tokens)
    return token
  },
  renderer(token) {
    const { titleTokens, tokens } = token as BoxToken
    const title = titleTokens.length
      ? `<p class="box-title">${this.parser.parseInline(titleTokens)}</p>`
      : ''
    return `<div class="box">${title}${this.parser.parse(tokens)}</div>\n`
  },
}

const marked = new Marked().use(
  { extensions: [box] },
  markedFootnote({
    description: '脚注',
    headingClass: 'visually-hidden',
    backRefLabel: '本文の脚注{0}に戻る',
  }),
)

/** content/*.md を { title, html } として読み込む。題名は最初の「# 見出し」。脚注（[^1]）と枠（::: タイトル 〜 :::）が使える */
function markdownPages(): Plugin {
  return {
    name: 'markdown-pages',
    transform(code, id) {
      if (!id.endsWith('.md')) return
      const title = /^# (.+)$/m.exec(code)?.[1].trim() ?? ''
      const html = marked
        .parse(code, { async: false })
        // ページ内の脚注以外のリンクは新しいタブで開く
        .replace(/<a (?=[^>]*href="(?!#))/g, '<a target="_blank" rel="noreferrer" ')
      return { code: `export default ${JSON.stringify({ title, html })}`, map: null }
    },
  }
}

/** PLiCy版のビルドの設定。自サイトのURLが要る */
function plicyConfig(mode: string) {
  const origin = loadEnv(mode, process.cwd()).VITE_SITE_ORIGIN
  if (!URL.canParse(origin) || new URL(origin).protocol !== 'https:') {
    throw new Error('.env.plicy に VITE_SITE_ORIGIN=https://<自サイトのドメイン> を書いてください。')
  }
  return { base: './', build: { outDir: 'dist-plicy' } }
}

export default defineConfig(({ mode }) => ({
  ...(mode === 'plicy' && plicyConfig(mode)),
  plugins: [markdownPages(), react(), mode === 'dummy' && dummyApi()],
  server: {
    // ブラウザに保存した履歴や設定が通常の開発と混ざらないよう、ポートを分ける
    port: mode === 'dummy' ? 5174 : 5173,
    proxy: { '/api': 'http://127.0.0.1:8788' },
  },
}))
