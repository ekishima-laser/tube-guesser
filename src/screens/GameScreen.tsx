import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Video } from '../../shared/types.ts'
import { formatSeconds, formatViews } from '../format.ts'
import { answerOf, type Answer, type Game } from '../game/game.ts'
import {
  initialReveal,
  LAST_MEDIA,
  nextMediaLoss,
  openedCount,
  PLAYER,
  revealAt,
  revealLosses,
  revealNext,
  splitTitle,
  THUMBNAIL,
  type Media,
} from '../game/reveal.ts'
import { assetUrl, PLICY } from '../platform.ts'
import { animateScroll } from '../scroll.ts'
import { ConfirmDialog, QuitDialog } from './Dialogs.tsx'
import { Duration } from './Duration.tsx'
import { Page } from './Page.tsx'
import { LargeThumbnail, MosaicThumbnail, Player } from './Player.tsx'
import { LiveStats, QuestionSkeleton, QuestionTitle, Stats } from './QuestionText.tsx'
import { ResultPanel } from './ResultPanel.tsx'
import { ScoreTable } from './ScoreTable.tsx'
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
  const [reveal, setReveal] = useState(() =>
    initialReveal(splitTitle(questions[0].title), game.showBrackets),
  )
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
  const views = question.details ? formatViews(question.details.viewCount) : undefined
  const revealLoss = revealLosses(reveal)

  const select = useCallback((video: Video) => setPending(video), [])

  const confirm = (picked: Video) => {
    setPending(null)
    setPickedId(picked.id)
    const answer = answerOf({
      question,
      picked,
      seconds: (performance.now() - startedAt) / 1000,
      reveal,
      titleLength: titleChars.length,
      listLength: list.length,
      now: Date.now(),
    })
    setAnswers([...answers, answer])
  }

  const next = () => {
    if (isLast) {
      onFinish(answers)
      return
    }
    setIndex(index + 1)
    setPickedId(null)
    setReveal(initialReveal(splitTitle(questions[index + 1].title), game.showBrackets))
    setLoading(true)
    // 投稿順に出題するときは、次の動画を続きから探せるように位置を保つ
    if (!game.ordered) scrollList(0)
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
    <Page game faceSpace={game.faceSpace} onLogo={() => askQuit(onHome)} headerEnd={headerEnd}>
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
          ) : !PLICY && reveal.media === PLAYER ? (
            <Player key={question.id} videoId={question.id} />
          ) : (
            <div className="player">
              {reveal.media === THUMBNAIL ? (
                <LargeThumbnail key={question.id} videoId={question.id} />
              ) : reveal.media > 0 ? (
                <MosaicThumbnail key={question.id} videoId={question.id} />
              ) : (
                <img src={assetUrl('hidden-thumbnail.svg')} alt="" />
              )}
              <Duration video={question} />
              {reveal.media < LAST_MEDIA && (
                <button
                  type="button"
                  className="reveal-media"
                  onClick={() => setReveal({ ...reveal, media: (reveal.media + 1) as Media })}
                >
                  {reveal.media === 0
                    ? 'サムネイルを見る'
                    : reveal.media < THUMBNAIL
                      ? 'モザイクを外す'
                      : '動画を見る'}
                  <small>−{nextMediaLoss(reveal.media)}点</small>
                </button>
              )}
            </div>
          )}
          {loading ? (
            <QuestionSkeleton />
          ) : (
            // 答えた後は、タイトルをすべて見せる
            <div className="question-text">
              <QuestionTitle
                chars={titleChars}
                shown={answered ? titleChars.map(() => true) : reveal.title}
                opened={openedCount(reveal)}
                onRevealNext={(step) => setReveal({ ...reveal, title: revealNext(reveal.title, step) })}
                onRevealAt={(i) => setReveal({ ...reveal, title: revealAt(reveal.title, i) })}
              />
              {answer ? (
                <Stats
                  views={views}
                  time={formatSeconds(answer.seconds)}
                  score={answer.breakdown.score}
                />
              ) : (
                <LiveStats
                  key={index}
                  views={views}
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
              <ScoreTable answer={answer} />
            </details>
          )}
        </section>

        <section className="list" aria-label="投稿された動画">
          {/* 配信ソフトでコメントを重ねるための空きスペース */}
          {game.commentSpace && <div className="comment-space" aria-hidden="true" />}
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
