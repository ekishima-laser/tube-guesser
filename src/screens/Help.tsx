import { useEffect, useRef, useState } from 'react'

type Props = {
  /** 何の説明か。読み上げに使う */
  about: string
  text: string
}

/** 「？」のアイコンと説明。マウスを重ねるか、タップするか、キーボードで選ぶと表示する */
export function Help({ about, text }: Props) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLSpanElement>(null)

  // タップで開いたときは、ほかの場所を押すと閉じる
  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  /** マウスは重ねている間ずっと表示するので、クリックでは閉じない */
  const hoveringRef = useRef(false)
  const hover = (on: boolean) => {
    hoveringRef.current = on
    setOpen(on)
  }

  return (
    <span
      className="help"
      ref={rootRef}
      onPointerEnter={(event) => event.pointerType === 'mouse' && hover(true)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && hover(false)}
    >
      <button
        type="button"
        aria-label={`${about}の説明`}
        aria-expanded={open}
        onClick={() => setOpen(hoveringRef.current || !open)}
        onFocus={(event) => event.currentTarget.matches(':focus-visible') && setOpen(true)}
        onBlur={() => setOpen(false)}
      >
        <span aria-hidden>?</span>
      </button>
      <span className="help-text" role="status">
        {open && <span>{text}</span>}
      </span>
    </span>
  )
}
