import { useState, type ReactNode } from 'react'

type Props = { url: string; className?: string; icon?: ReactNode; text?: string }

/** Clipboard APIが禁止されている埋め込み先では、選択範囲のコピーで代える */
async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    // ダイアログを開いている間は、その外を選択できない
    const dialog = [...document.querySelectorAll('dialog[open]')].at(-1)
    ;(dialog ?? document.body).append(area)
    const focused = document.activeElement as HTMLElement | null
    area.select()
    const copied = document.execCommand('copy')
    area.remove()
    focused?.focus()
    if (!copied) throw new Error('copy')
  }
}

export function CopyLink({
  url,
  className,
  icon,
  text = 'つべげっさーのリンクをコピー',
}: Props) {
  const [label, setLabel] = useState(text)
  const copy = () =>
    copyText(url).then(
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
