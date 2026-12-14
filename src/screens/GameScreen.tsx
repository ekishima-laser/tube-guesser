import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react'
import type { Video } from '../../shared/types.ts'
import { formatDate, formatScore, formatSeconds } from '../format.ts'
import { animateScroll } from '../scroll.ts'
import type { Answer, Game } from '../game/game.ts'
import {
  initialReveal,
  MEDIA_LOSS,
  mediaLoss,
  nextTitle,
  splitTitle,
  TITLE_STEPS,
  titleLoss,
} from '../game/reveal.ts'
import { gapOf, MAX_SCORE, missLoss, missRatio, scoreBreakdown, timeLoss } from '../game/score.ts'
import { Page } from './Page.tsx'
import { ScoreTable } from './ScoreTable.tsx'
import { LargeThumbnail, Player } from './Player.tsx'
import { useCountUp } from './useCountUp.ts'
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
  const { list, questions } = game
  const [answers, setAnswers] = useState<Answer[]>([])
  const [index, setIndex] = useState(0)
  const [startedAt, setStartedAt] = useState(() => performance.now())
  const [loading, setLoading] = useState(true)
  /** 確認ダイアログで確認中の動画 */
  const [pending, setPending] = useState<Video | null>(null)
  /** やめる確認中なら、やめたときの移動先 */
  const [quitTo, setQuitTo] = useState<(() => void) | null>(null)
  const askQuit = (leave: () => void) => {
    setPending(null)
    setQuitTo(() => leave)
  }
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [reveal, setReveal] = useState(() => initialReveal(splitTitle(questions[0].title).length))
  const listRef = useRef<HTMLOListElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const detailsRef = useRef<HTMLDetailsElement>(null)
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
  const answer: Answer | undefined = answers[index]
  const isLast = index === questions.length - 1
  const titleChars = useMemo(() => splitTitle(question.title), [question.title])
  const revealLoss = {
    mediaLoss: mediaLoss(reveal),
    titleLoss: titleLoss(reveal.title, titleChars.length),
  }

  const select = useCallback((video: Video) => setPending(video), [])

  const confirm = (video: Video) => {
    const seconds = (performance.now() - startedAt) / 1000
    setPending(null)
    setPickedId(video.id)
    setAnswers([
      ...answers,
      {
        seconds,
        gap: gapOf(question, video),
        breakdown: scoreBreakdown({
          timeLoss: timeLoss(seconds, list.length),
          missLoss: missLoss(missRatio(question, video, Date.now())),
          ...revealLoss,
        }),
        reveal,
        titleLength: titleChars.length,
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

  // 答えが出たら、出題動画がリストの一番上に来るまでスクロールする
  const answered = answer !== undefined
  useEffect(() => {
    if (!answered) return
    const row = listRef.current?.querySelector<HTMLElement>('[data-state="answer"]')
    if (row) scrollList(row.offsetTop)
    nextRef.current?.focus({ preventScroll: true })
  }, [answered])

  // ブラウザの「戻る」でも、やめる前に確認する。同じURLの履歴を1つ足し、戻られたら足し直す
  const onQuitRef = useRef(onQuit)
  useEffect(() => {
    onQuitRef.current = onQuit
  }, [onQuit])
  useEffect(() => {
    history.pushState({ gameGuard: true }, '')
    const onPopState = () => {
      history.pushState({ gameGuard: true }, '')
      askQuit(() => onQuitRef.current())
    }
    // 再読み込みやタブを閉じるときは、ブラウザの確認を出す
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault()
    addEventListener('popstate', onPopState)
    addEventListener('beforeunload', onBeforeUnload)
    return () => {
      removeEventListener('popstate', onPopState)
      removeEventListener('beforeunload', onBeforeUnload)
    }
  }, [])

  const headerEnd = (
    <>
      <span className="progress">
        第{index + 1}問<small> / {questions.length}</small>
      </span>
      <button type="button" className="quiet" onClick={() => askQuit(onQuit)}>
        やめる
      </button>
    </>
  )

  return (
    <Page game onLogo={() => askQuit(onHome)} headerEnd={headerEnd}>
      <div className="game">
        <section className="question" aria-label="出題動画">
          {loading ? (
            <div className="player loading" role="status" aria-label="読み込み中">
              <div className="spinner" />
            </div>
          ) : answer ? (
            <ResultPanel
              videoId={question.id}
              score={answer.breakdown.score}
              onDetails={() => {
                const details = detailsRef.current
                if (!details) return
                details.open = true
                requestAnimationFrame(() =>
                  details.scrollIntoView({ behavior: 'smooth', block: 'nearest' }),
                )
              }}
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
                <small>−{MEDIA_LOSS}点</small>
              </button>
            </div>
          )}
          {loading ? (
            <QuestionSkeleton />
          ) : (
            // 答えた後は、タイトルをすべて見せる
            <div className="question-text">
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
                  score={answer.breakdown.score}
                />
              ) : (
                <LiveStats
                  key={index}
                  startedAt={startedAt}
                  listLength={list.length}
                  revealLoss={revealLoss}
                />
              )}
            </div>
          )}
          {answer && (
            <details className="score-details" ref={detailsRef}>
              <summary>得点の詳細</summary>
              <ScoreTable
                answer={answer}
                className="plain"
              />
            </details>
          )}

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
      {quitTo && <QuitDialog onQuit={quitTo} onCancel={() => setQuitTo(null)} />}
    </Page>
  )
}

type ResultPanelProps = {
  videoId: string
  score: number
  onDetails: () => void
  /** 次の問題の動画。最後の問題ではなし */
  nextId?: string
  nextRef: RefObject<HTMLButtonElement | null>
  onNext: () => void
}

/** 回答後、映像の位置に出す結果 */
function ResultPanel(props: ResultPanelProps) {
  const { videoId, score, onDetails, nextId, nextRef, onNext } = props
  const shownScore = useCountUp(score)
  const panelRef = useRef<HTMLDivElement>(null)
  const scoreRef = useRef<HTMLParagraphElement>(null)

  // 点数は最初、表示領域の中央に出してから定位置へ上げる。中央までの距離を測っておく
  useLayoutEffect(() => {
    const panel = panelRef.current
    const scoreEl = scoreRef.current
    const body = scoreEl?.offsetParent as HTMLElement | null
    if (!panel || !scoreEl || !body) return
    const center = body.offsetTop + scoreEl.offsetTop + scoreEl.offsetHeight / 2
    scoreEl.style.setProperty('--from-y', `${panel.clientHeight / 2 - center}px`)
  }, [])

  return (
    <div className="player result" aria-live="polite" ref={panelRef}>
      <LargeThumbnail videoId={videoId} />
      <div className="result-body">
        <p className="result-score" ref={scoreRef}>
          <small>獲得点数</small>
          <span aria-hidden="true">{formatScore(shownScore)}</span>
          <span className="visually-hidden">{formatScore(score)}点</span>
        </p>
        <button type="button" className="result-details" onClick={onDetails}>
          詳細を見る
        </button>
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

/** 読み込み中に、タイトル・ボタン・経過秒数と得点の場所に出す仮の形 */
function QuestionSkeleton() {
  return (
    <div className="question-text skeleton" aria-hidden="true">
      <div className="skeleton-line" />
      <div className="title-reveal">
        <div className="skeleton-button" />
        <div className="skeleton-button" />
      </div>
      <div className="stats">
        <div className="skeleton-line stat" />
        <div className="skeleton-line stat" />
      </div>
    </div>
  )
}

type QuestionTitleProps = { chars: string[]; shown: number; onReveal: (step: number) => void }

function QuestionTitle({ chars, shown, onReveal }: QuestionTitleProps) {
  const hidden = chars.length - shown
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
            const cost = titleLoss(next, chars.length) - titleLoss(shown, chars.length)
            return (
              <button key={step} type="button" onClick={() => onReveal(step)}>
                {next - shown}文字見る<small>−{cost}点</small>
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
  listLength: number
  revealLoss: { mediaLoss: number; titleLoss: number }
}

/** 経過秒数と、今ずれなしで答えた場合の得点 */
function LiveStats({ startedAt, listLength, revealLoss }: LiveStatsProps) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setSeconds((performance.now() - startedAt) / 1000), 100)
    return () => clearInterval(id)
  }, [startedAt])
  const { score } = scoreBreakdown({
    ...revealLoss,
    timeLoss: timeLoss(seconds, listLength),
    missLoss: 0,
  })
  return <Stats time={`${Math.floor(seconds)}秒`} score={score} />
}

type StatsProps = { time: string; score: number }

function Stats({ time, score }: StatsProps) {
  return (
    <p className="stats">
      <span>{time}</span>
      <span>
        得点 {formatScore(score)}
        <small> / {formatScore(MAX_SCORE)}</small>
      </span>
    </p>
  )
}

type QuitDialogProps = { onQuit: () => void; onCancel: () => void }

function QuitDialog({ onQuit, onCancel }: QuitDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      className="confirm"
      aria-labelledby="quit-title"
      aria-describedby="quit-text"
      onClose={onCancel}
      onClick={(event) => event.target === ref.current && ref.current.close()}
    >
      <p id="quit-title">ゲームをやめますか？</p>
      <p id="quit-text" className="confirm-text">
        ここまでの回答は保存されません。
      </p>
      <div className="actions">
        <button type="button" autoFocus onClick={() => ref.current?.close()}>
          続ける
        </button>
        <button type="button" className="primary" onClick={onQuit}>
          やめる
        </button>
      </div>
    </dialog>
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
