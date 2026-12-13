import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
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
import { missRatio, scoreBreakdown, scoreOf } from '../game/score.ts'
import { Page } from './Page.tsx'
import { LargeThumbnail, Player } from './Player.tsx'
import { VideoList } from './VideoList.tsx'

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
  const [reveal, setReveal] = useState(() => initialReveal(splitTitle(questions[0].title).length))
  const listRef = useRef<HTMLOListElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const stopScrollRef = useRef(() => {})

  const scrollList = (top: number, duration?: number) => {
    stopScrollRef.current()
    if (listRef.current) stopScrollRef.current = animateScroll(listRef.current, top, duration)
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
        miss,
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
          {loading ? (
            <div className="player loading" role="status" aria-label="読み込み中">
              <div className="spinner" />
            </div>
          ) : answer ? (
            <ResultPanel
              videoId={question.id}
              answer={answer}
              maxScore={maxScore}
              listLength={list.length}
              nextId={questions[index + 1]?.id}
              nextRef={nextRef}
              onNext={next}
            />
          ) : reveal.media === 2 ? (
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
          {/* 答えた後は、タイトルをすべて見せる */}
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

        </section>

        <section className="list" aria-label="投稿された動画">
          <VideoList
            videos={list}
            listRef={listRef}
            answerId={answered ? question.id : undefined}
            pickedId={answered ? pickedId : undefined}
            disabled={answered || loading}
            showNav={!answered && !loading}
            onSelect={select}
            onJump={(top) => scrollList(top, 500)}
          />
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

type ResultPanelProps = {
  videoId: string
  answer: Answer
  maxScore: number
  listLength: number
  /** 次の問題の動画。最後の問題ではなし */
  nextId?: string
  nextRef: RefObject<HTMLButtonElement | null>
  onNext: () => void
}

/** 回答後、映像の位置に出す結果 */
function ResultPanel(props: ResultPanelProps) {
  const { videoId, answer, maxScore, listLength, nextId, nextRef, onNext } = props
  const { timeLoss, missLoss, revealLoss, score } = scoreBreakdown(
    maxScore,
    answer.seconds,
    listLength,
    answer.miss,
    answer.penalty,
  )
  const loss = (points: number) => (points > 0 ? `−${formatScore(points)}` : '0')
  return (
    <div className="player result" aria-live="polite">
      <LargeThumbnail videoId={videoId} />
      <div className="result-body">
        <p className="result-head">
          {answer.distance === 0 ? (
            '正解！'
          ) : (
            <>
              ざんねん<small>正解まで{answer.distance}本</small>
            </>
          )}
        </p>
        <dl className="result-rows">
          <div>
            <dt>タイム</dt>
            <dd>{formatSeconds(answer.seconds)}</dd>
          </div>
          <div>
            <dt>タイム減点</dt>
            <dd>{loss(timeLoss)}</dd>
          </div>
          <div>
            <dt>ずれ減点</dt>
            <dd>{loss(missLoss)}</dd>
          </div>
          <div>
            <dt>情報表示減点</dt>
            <dd>{loss(revealLoss)}</dd>
          </div>
          <div className="result-gain">
            <dt>獲得点数</dt>
            <dd>
              {formatScore(score)}
              <small> / {formatScore(maxScore)}</small>
            </dd>
          </div>
        </dl>
      </div>
      <LargeThumbnail videoId={videoId} className="result-thumb" />
      <button type="button" className="primary result-next" ref={nextRef} onClick={onNext}>
        {nextId && (
          <img
            className="blurred"
            src={`https://i.ytimg.com/vi/${nextId}/mqdefault.jpg`}
            alt=""
          />
        )}
        <span className="result-next-label">{nextId ? '次の問題へ' : '結果を見る'}</span>
      </button>
    </div>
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
      {hidden > 0 && (
        <div className="title-reveal">
          {steps.map((step) => {
            const next = nextTitle(shown, chars.length, step)
            const cost = ((titlePenalty(next) - titlePenalty(shown)) * 100).toFixed(1)
            return (
              <button key={step} type="button" onClick={() => onReveal(step)}>
                {next - shown}文字見る<small>−{cost}%</small>
              </button>
            )
          })}
        </div>
      )}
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
