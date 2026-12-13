import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Video } from '../../shared/types.ts'
import { formatDate, formatScore, formatSeconds } from '../format.ts'
import { animateScroll } from '../scroll.ts'
import type { Answer, Game } from '../game/game.ts'
import {
  initialReveal,
  nextTitle,
  revealPenalty,
  splitTitle,
  TITLE_STEPS,
} from '../game/reveal.ts'
import { missRatio, scoreOf } from '../game/score.ts'
import { Page } from './Page.tsx'
import { LargeThumbnail, Player } from './Player.tsx'

type Props = {
  game: Game
  onHome: () => void
  onQuit: () => void
  onFinish: (answers: Answer[]) => void
}

/** 出題の前に、あえて読み込み中を見せる時間 */
const LOADING_MS = 1000

export function GameScreen({ game, onHome, onQuit, onFinish }: Props) {
  const { list, questions, maxScores } = game
  const [answers, setAnswers] = useState<Answer[]>([])
  const [index, setIndex] = useState(0)
  const [startedAt, setStartedAt] = useState(() => performance.now())
  const [loading, setLoading] = useState(true)
  /** 確認ダイアログで確認中の動画 */
  const [pending, setPending] = useState<Video | null>(null)
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [oldestFirst, setOldestFirst] = useState(false)
  const [reveal, setReveal] = useState(() => initialReveal(splitTitle(questions[0].title).length))
  const listRef = useRef<HTMLOListElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const stopScrollRef = useRef(() => {})

  const scrollList = (top: number) => {
    stopScrollRef.current()
    if (listRef.current) stopScrollRef.current = animateScroll(listRef.current, top)
  }
  useEffect(() => () => stopScrollRef.current(), [])

  // 読み込み中の表示が終わってから、出題とタイムの計測を始める
  useEffect(() => {
    const id = setTimeout(() => {
      setStartedAt(performance.now())
      setLoading(false)
    }, LOADING_MS)
    return () => clearTimeout(id)
  }, [index])

  const question = questions[index]
  const maxScore = maxScores[index]
  const answer: Answer | undefined = answers[index]
  const isLast = index === questions.length - 1
  const sorted = useMemo(() => (oldestFirst ? list.toReversed() : list), [list, oldestFirst])
  const titleChars = useMemo(() => splitTitle(question.title), [question.title])
  const penalty = revealPenalty(reveal, titleChars.length)

  const select = useCallback((video: Video) => setPending(video), [])

  const confirm = (video: Video) => {
    const seconds = (performance.now() - startedAt) / 1000
    const answerIndex = list.indexOf(question)
    const pickedIndex = list.indexOf(video)
    const miss = missRatio(answerIndex, pickedIndex, list.length)
    setPending(null)
    setPickedId(video.id)
    setAnswers([
      ...answers,
      {
        seconds,
        score: scoreOf(maxScore, seconds, list.length, miss, penalty),
        distance: Math.abs(pickedIndex - answerIndex),
        penalty,
      },
    ])
  }

  const next = () => {
    if (isLast) {
      onFinish(answers)
      return
    }
    setIndex(index + 1)
    setPickedId(null)
    setReveal(initialReveal(splitTitle(questions[index + 1].title).length))
    setLoading(true)
    scrollList(0)
  }

  // 答えが出たら、正解の動画がリストの一番上に来るまでスクロールする
  const answered = answer !== undefined
  useEffect(() => {
    if (!answered) return
    const row = listRef.current?.querySelector<HTMLElement>('[data-state="answer"]')
    if (row) scrollList(row.offsetTop)
    nextRef.current?.focus({ preventScroll: true })
  }, [answered])

  const changeOrder = (value: boolean) => {
    stopScrollRef.current()
    setOldestFirst(value)
    listRef.current?.scrollTo(0, 0)
  }

  const headerEnd = (
    <>
      <span className="progress">
        第{index + 1}問<small> / {questions.length}</small>
      </span>
      <button type="button" className="quiet" onClick={onQuit}>
        やめる
      </button>
    </>
  )

  return (
    <Page game onLogo={onHome} headerEnd={headerEnd}>
      <div className="game">
        <section className="question" aria-label="出題動画">
          {/* 答えた後は、すべての情報を見せる */}
          {loading ? (
            <div className="player loading" role="status" aria-label="読み込み中">
              <div className="spinner" />
            </div>
          ) : answered || reveal.media === 2 ? (
            <Player key={question.id} videoId={question.id} />
          ) : (
            <div className="player">
              {reveal.media === 1 ? (
                <LargeThumbnail key={question.id} videoId={question.id} />
              ) : (
                <img src="/hidden-thumbnail.svg" alt="" />
              )}
              <button
                type="button"
                className="reveal-media"
                onClick={() => setReveal({ ...reveal, media: reveal.media === 0 ? 1 : 2 })}
              >
                {reveal.media === 0 ? 'サムネイルを見る' : '動画を見る'}
                <small>−10%</small>
              </button>
            </div>
          )}
          <div className="question-text" style={loading ? { visibility: 'hidden' } : undefined}>
            <QuestionTitle
              chars={titleChars}
              shown={answered ? titleChars.length : reveal.title}
              onReveal={(step) =>
                setReveal({ ...reveal, title: nextTitle(reveal.title, titleChars.length, step) })
              }
            />
            {answer ? (
              <Stats
                time={formatSeconds(answer.seconds)}
                score={answer.score}
                maxScore={maxScore}
              />
            ) : (
              <LiveStats
                key={index}
                startedAt={startedAt}
                maxScore={maxScore}
                listLength={list.length}
                penalty={penalty}
              />
            )}
          </div>

          <div className="answer" aria-live="polite">
            {answer && (
              <>
                <p>
                  {answer.distance === 0 ? (
                    <strong>正解！</strong>
                  ) : (
                    <>
                      <strong>ざんねん</strong> 正解まで{answer.distance}本
                    </>
                  )}
                </p>
                <button type="button" className="primary" ref={nextRef} onClick={next}>
                  {isLast ? '結果を見る' : '次の問題'}
                </button>
              </>
            )}
          </div>
        </section>

        <section className="list" aria-label="投稿された動画">
          <div className="list-bar">
            <span className="list-count">{list.length}本</span>
            <div className="order" role="group" aria-label="並び順">
              <button type="button" aria-pressed={!oldestFirst} onClick={() => changeOrder(false)}>
                新しい順
              </button>
              <button type="button" aria-pressed={oldestFirst} onClick={() => changeOrder(true)}>
                古い順
              </button>
            </div>
          </div>
          <ol ref={listRef}>
            {sorted.map((video) => (
              <Row
                key={video.id}
                video={video}
                state={
                  !answered
                    ? undefined
                    : video.id === question.id
                      ? 'answer'
                      : video.id === pickedId
                        ? 'miss'
                        : undefined
                }
                disabled={answered || loading}
                onSelect={select}
              />
            ))}
          </ol>
        </section>
      </div>
      {pending && (
        <ConfirmDialog
          video={pending}
          onConfirm={() => confirm(pending)}
          onCancel={() => setPending(null)}
        />
      )}
    </Page>
  )
}

type QuestionTitleProps = { chars: string[]; shown: number; onReveal: (step: number) => void }

function QuestionTitle({ chars, shown, onReveal }: QuestionTitleProps) {
  const hidden = chars.length - shown
  const titlePenalty = (title: number) => revealPenalty({ media: 0, title }, chars.length)
  // 残りが1文字なら、ボタンは1つにする
  const steps = hidden > 1 ? TITLE_STEPS : TITLE_STEPS.slice(0, 1)
  return (
    <div className="question-title">
      <h1>
        {chars.slice(0, shown).join('')}
        {hidden > 0 && <span className="title-rest">…（あと{hidden}文字）</span>}
      </h1>
      {hidden > 0 &&
        steps.map((step) => {
          const next = nextTitle(shown, chars.length, step)
          const cost = ((titlePenalty(next) - titlePenalty(shown)) * 100).toFixed(1)
          return (
            <button key={step} type="button" onClick={() => onReveal(step)}>
              {next - shown}文字見る<small>−{cost}%</small>
            </button>
          )
        })}
    </div>
  )
}

type LiveStatsProps = {
  startedAt: number
  maxScore: number
  listLength: number
  penalty: number
}

/** 経過秒数と、今正解した場合の得点 */
function LiveStats({ startedAt, maxScore, listLength, penalty }: LiveStatsProps) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setSeconds((performance.now() - startedAt) / 1000), 100)
    return () => clearInterval(id)
  }, [startedAt])
  return (
    <Stats
      time={`${Math.floor(seconds)}秒`}
      score={scoreOf(maxScore, seconds, listLength, 0, penalty)}
      maxScore={maxScore}
    />
  )
}

type StatsProps = { time: string; score: number; maxScore: number }

function Stats({ time, score, maxScore }: StatsProps) {
  return (
    <p className="stats">
      <span>{time}</span>
      <span>
        得点 {formatScore(score)}
        <small> / {formatScore(maxScore)}</small>
      </span>
    </p>
  )
}

type RowProps = {
  video: Video
  state?: 'answer' | 'miss'
  disabled: boolean
  onSelect: (video: Video) => void
}

const Row = memo(function Row({ video, state, disabled, onSelect }: RowProps) {
  return (
    <li data-state={state}>
      <button type="button" disabled={disabled} onClick={() => onSelect(video)}>
        <img
          src={`https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`}
          alt=""
          width="320"
          height="180"
          loading="lazy"
        />
        <span className="row-text">
          <span className="row-title">{video.title}</span>
          <span className="row-date">
            {formatDate(video.publishedAt)}
            {state && <b>{state === 'answer' ? '正解' : 'あなたの回答'}</b>}
          </span>
        </span>
      </button>
    </li>
  )
})

type ConfirmDialogProps = { video: Video; onConfirm: () => void; onCancel: () => void }

function ConfirmDialog({ video, onConfirm, onCancel }: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      className="confirm"
      aria-labelledby="confirm-title"
      onClose={onCancel}
      // 背景を押したら閉じる
      onClick={(event) => event.target === ref.current && ref.current.close()}
    >
      <p id="confirm-title">この動画で答えますか？</p>
      <div className="confirm-video">
        <img src={`https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`} alt="" />
        <span className="row-text">
          <span className="row-title">{video.title}</span>
          <span className="row-date">{formatDate(video.publishedAt)}</span>
        </span>
      </div>
      <div className="actions">
        <button type="button" onClick={() => ref.current?.close()}>
          キャンセル
        </button>
        <button type="button" className="primary" autoFocus onClick={onConfirm}>
          答える
        </button>
      </div>
    </dialog>
  )
}
