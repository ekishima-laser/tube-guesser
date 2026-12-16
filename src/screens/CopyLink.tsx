import { useState, type ReactNode } from 'react'

type Props = { url: string; className?: string; icon?: ReactNode }

export function CopyLink({ url, className, icon }: Props) {
  const [label, setLabel] = useState('つべげっさーのリンクをコピー')
  const copy = () =>
    navigator.clipboard.writeText(url).then(
      () => setLabel('コピーしました'),
      () => setLabel('コピーできませんでした'),
    )
  return (
    <button type="button" className={className} onClick={copy} aria-live="polite">
      {icon}
      {label}
    </button>
  )
}
