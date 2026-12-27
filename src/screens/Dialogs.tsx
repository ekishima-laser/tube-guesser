import { useEffect, useRef, type ReactNode } from 'react'
import type { Video } from '../../shared/types.ts'
import { formatDate } from '../format.ts'
import { thumbnailUrl } from '../thumbnail.ts'

type ModalProps = {
  className?: string
  /** 題名の要素のid。題名の要素がなければ label で渡す */
  labelledBy?: string
  label?: string
  describedBy?: string
  onCancel: () => void
  children: ReactNode
}

/**
 * 開いたらすぐ表示するダイアログ。Esc・背景・中の form[method=dialog] のボタンで閉じ、
 * onCancel を呼ぶ
 */
export function Modal({
  className = 'confirm',
  labelledBy,
  label,
  describedBy,
  onCancel,
  children,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      className={className}
      aria-labelledby={labelledBy}
      aria-label={label}
      aria-describedby={describedBy}
      onClose={onCancel}
      onClick={(event) => event.target === ref.current && ref.current.close()}
    >
      {children}
    </dialog>
  )
}

type QuitDialogProps = { onQuit: () => void; onCancel: () => void }

export function QuitDialog({ onQuit, onCancel }: QuitDialogProps) {
  return (
    <Modal labelledBy="quit-title" describedBy="quit-text" onCancel={onCancel}>
      <p id="quit-title">ゲームをやめますか？</p>
      <p id="quit-text" className="confirm-text">
        ここまでの回答は保存されません。
      </p>
      <form method="dialog" className="actions">
        <button autoFocus>続ける</button>
        <button type="button" className="primary" onClick={onQuit}>
          やめる
        </button>
      </form>
    </Modal>
  )
}

type ConfirmDialogProps = { video: Video; onConfirm: () => void; onCancel: () => void }

export function ConfirmDialog({ video, onConfirm, onCancel }: ConfirmDialogProps) {
  return (
    <Modal labelledBy="confirm-title" onCancel={onCancel}>
      <p id="confirm-title">この動画で答えますか？</p>
      <div className="confirm-video">
        <img src={thumbnailUrl(video.id)} alt="" />
        <span className="row-text">
          <span className="row-title">{video.title}</span>
          <span className="row-date">{formatDate(video.publishedAt)}</span>
        </span>
      </div>
      <form method="dialog" className="actions">
        <button>キャンセル</button>
        <button type="button" className="primary" autoFocus onClick={onConfirm}>
          答える
        </button>
      </form>
    </Modal>
  )
}
