import {
  memo,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react'
import type { Video } from '../../shared/types.ts'
import { formatDate, formatViews } from '../format.ts'
import { thumbnailUrl } from '../thumbnail.ts'
import { groupByMonth, monthTarget, yearTarget, type MonthGroup } from '../game/months.ts'

type Props = {
  /** 新しい順に並べた動画 */
  videos: Video[]
  listRef: RefObject<HTMLOListElement | null>
  answerId?: string
  pickedId?: string | null
  disabled: boolean
  /** 年月で移動するボタンを出す */
  showNav: boolean
  onSelect: (video: Video) => void
  /** 指定の位置までスクロールする */
  onJump: (top: number) => void
}

export function VideoList(props: Props) {
  const { videos, listRef, answerId, pickedId } = props
  const { disabled, showNav, onSelect, onJump } = props
  const groups = useMemo(() => groupByMonth(videos), [videos])
  const [current, setCurrent] = useState(0)
  /** 一番上に見えている動画の位置（0から） */
  const [position, setPosition] = useState(0)
  const rowHeightRef = useRef(1)
  /** 末尾までスクロールしていれば、それ以上は進めない */
  const [atEnd, setAtEnd] = useState(false)
  const offsetsRef = useRef<number[]>([])
  const frameRef = useRef(0)

  // 各月の最初の行の位置を控えておき、スクロールのたびに今いる月を求める
  useLayoutEffect(() => {
    const firsts = listRef.current?.querySelectorAll<HTMLElement>('[data-month-start]') ?? []
    offsetsRef.current = Array.from(firsts, (row) => row.offsetTop)
    rowHeightRef.current = firsts[0]?.offsetHeight || 1
  }, [groups, listRef])

  const onScroll = () => {
    cancelAnimationFrame(frameRef.current)
    frameRef.current = requestAnimationFrame(() => {
      const list = listRef.current
      if (!list) return
      const top = list.scrollTop + 1
      setAtEnd(list.scrollTop >= list.scrollHeight - list.clientHeight - 1)
      setPosition(Math.min(videos.length - 1, Math.floor(top / rowHeightRef.current)))
      const offsets = offsetsRef.current
      let low = 0
      let high = offsets.length - 1
      while (low < high) {
        const mid = Math.ceil((low + high) / 2)
        if (offsets[mid] <= top) low = mid
        else high = mid - 1
      }
      setCurrent(low)
    })
  }

  const jump = (target: number | null) => {
    if (target !== null) onJump(offsetsRef.current[target])
  }

  const navButtons = (direction: -1 | 1) => {
    if (!groups[current]) return []
    const arrow = direction < 0 ? '↑' : '↓'
    const word = direction < 0 ? '翌' : '前'
    const blocked = direction > 0 && atEnd
    const year = blocked ? null : yearTarget(groups, current, direction)
    const month = blocked ? null : monthTarget(groups, current, direction)
    return (
      <>
        <button type="button" disabled={month === null} onClick={() => jump(month)}>
          {arrow} {word}月
        </button>
        <button type="button" disabled={year === null} onClick={() => jump(year)}>
          {arrow} {word}年
        </button>
      </>
    )
  }

  const currentGroup = groups[current]
  return (
    <>
      <div className="list-bar">
        {currentGroup && (
          <span className="list-month">
            {currentGroup.year}年{currentGroup.month}月
          </span>
        )}
        <span className="list-count">
          {position + 1}本目<small> / {videos.length}本</small>
        </span>
      </div>
      <div className="list-body">
        <ol ref={listRef} onScroll={onScroll}>
          {groups.map((group) => (
            <Month
              key={`${group.year}-${group.month}`}
              group={group}
              answerId={answerId}
              pickedId={pickedId}
              disabled={disabled}
              onSelect={onSelect}
            />
          ))}
        </ol>
        {showNav && (
          <>
            <nav className="month-nav top" aria-label="新しい時期へ">
              {navButtons(-1)}
            </nav>
            <nav className="month-nav bottom" aria-label="古い時期へ">
              {navButtons(1)}
            </nav>
          </>
        )}
      </div>
    </>
  )
}

type MonthProps = {
  group: MonthGroup
  answerId?: string
  pickedId?: string | null
  disabled: boolean
  onSelect: (video: Video) => void
}

const Month = memo(function Month({ group, answerId, pickedId, disabled, onSelect }: MonthProps) {
  return (
    <>
      {group.videos.map((video, i) => (
        <Row
          key={video.id}
          video={video}
          monthStart={i === 0}
          state={video.id === answerId ? 'answer' : video.id === pickedId ? 'miss' : undefined}
          disabled={disabled}
          onSelect={onSelect}
        />
      ))}
    </>
  )
})

type RowProps = {
  video: Video
  monthStart: boolean
  state?: 'answer' | 'miss'
  disabled: boolean
  onSelect: (video: Video) => void
}

const Row = memo(function Row({ video, monthStart, state, disabled, onSelect }: RowProps) {
  return (
    <li className="row" data-state={state} data-month-start={monthStart || undefined}>
      <button type="button" disabled={disabled} onClick={() => onSelect(video)}>
        <img
          src={thumbnailUrl(video.id)}
          alt=""
          width="320"
          height="180"
          loading="lazy"
        />
        <span className="row-text">
          <span className="row-title">{video.title}</span>
          <span className="row-date">
            {formatDate(video.publishedAt)}
            {video.details && (
              <span className="row-views">{formatViews(video.details.viewCount)}</span>
            )}
            {state && <b>{state === 'answer' ? '出題動画' : 'あなたの回答'}</b>}
          </span>
        </span>
      </button>
    </li>
  )
})
