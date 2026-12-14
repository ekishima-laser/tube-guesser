/** content/*.md。vite.config.ts の markdownPages で HTML に変換する */
declare module '*.md' {
  const page: { title: string; html: string }
  export default page
}
