import { useEffect, useRef, useState } from 'react'
import type { Channel, Video } from '../shared/types.ts'
import { createGame, type Answer, type Game } from './game/game.ts'
import { loadSettings, saveSettings, settingsFromQuery, type Settings } from './game/settings.ts'
import { saveRecent } from './recent.ts'
import { GameScreen } from './screens/GameScreen.tsx'
import { Home } from './screens/Home.tsx'
import { Page } from './screens/Page.tsx'
import { Result } from './screens/Result.tsx'
import { Setup } from './screens/Setup.tsx'
import { channelPath } from './share.ts'

type Screen =
  | { name: 'home'; query: string }
  | { name: 'setup'; channel: Channel }
  | { name: 'game'; channel: Channel; videos: Video[]; game: Game }
  | { name: 'result'; channel: Channel; videos: Video[]; game: Game; answers: Answer[] }

const homeFromUrl = (): Screen => ({
  name: 'home',
  query: new URLSearchParams(location.search).get('c') ?? '',
})

/** 共有リンクに出題設定があれば、それを保存して使う */
function settingsOnLoad(): Settings {
  const shared = settingsFromQuery(new URLSearchParams(location.search))
  if (!shared) return loadSettings()
  saveSettings(shared)
  return shared
}

function App() {
  const [screen, setScreen] = useState<Screen>(homeFromUrl)
  const [settings, setSettings] = useState(settingsOnLoad)

  const changeSettings = (next: Settings) => {
    setSettings(next)
    saveSettings(next)
  }

  // ゲーム中の「戻る」はゲーム画面で扱う
  const screenRef = useRef(screen)
  useEffect(() => {
    screenRef.current = screen
  }, [screen])

  useEffect(() => {
    const onPopState = () => {
      if (screenRef.current.name === 'game') return
      // ゲーム中に足した履歴は飛ばす
      if ((history.state as { gameGuard?: boolean } | null)?.gameGuard) {
        history.back()
        return
      }
      setScreen(homeFromUrl())
    }
    addEventListener('popstate', onPopState)
    return () => removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    scrollTo(0, 0)
  }, [screen.name])

  const goHome = () => {
    history.pushState(null, '', '/')
    setScreen({ name: 'home', query: '' })
  }
  const choose = (channel: Channel) => {
    history.pushState(null, '', channelPath(channel))
    saveRecent(channel)
    setScreen({ name: 'setup', channel })
  }
  const start = (channel: Channel, videos: Video[]) => {
    const game = createGame(videos, settings)
    if (game) setScreen({ name: 'game', channel, videos, game })
  }

  if (screen.name === 'game') {
    const { channel, videos, game } = screen
    return (
      <GameScreen
        game={game}
        onHome={goHome}
        onQuit={() => setScreen({ name: 'setup', channel })}
        onFinish={(answers) => setScreen({ name: 'result', channel, videos, game, answers })}
      />
    )
  }

  return (
    <Page
      onLogo={goHome}
      wide
      faceSpace={screen.name === 'result' && screen.game.faceSpace}
      headerEnd={
        screen.name === 'home' && <h1 className="tagline">その動画、いつ投稿された？</h1>
      }
    >
      {screen.name === 'home' && (
        <Home key={screen.query} initialQuery={screen.query} onChoose={choose} />
      )}
      {screen.name === 'setup' && (
        <Setup
          channel={screen.channel}
          settings={settings}
          onChange={changeSettings}
          onStart={(videos) => start(screen.channel, videos)}
          onHome={goHome}
        />
      )}
      {screen.name === 'result' && (
        <Result
          channel={screen.channel}
          game={screen.game}
          settings={settings}
          answers={screen.answers}
          onRetry={() => start(screen.channel, screen.videos)}
          onSettings={() => setScreen({ name: 'setup', channel: screen.channel })}
          onHome={goHome}
        />
      )}
    </Page>
  )
}

export default App
