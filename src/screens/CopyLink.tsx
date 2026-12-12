import { useState } from 'react'

export function CopyLink({ url }: { url: string }) {
  const [label, setLabel] = useState('リンクをコピー')
  const copy = () =>
    navigator.clipboard.writeText(url).then(
      () => setLabel('コピーしました'),
      () => setLabel('コピーできませんでした'),
    )
  return (
    <button type="button" onClick={copy} aria-live="polite">
      {label}
    </button>
  )
}
