import { useEffect, useState } from 'react'
import type { Channel, Video } from '../shared/types.ts'
import { createGame, type Answer, type Game } from './game/game.ts'
import { DEFAULT_SETTINGS } from './game/settings.ts'
import { saveRecent } from './recent.ts'
import { GameScreen } from './screens/GameScreen.tsx'
import { Home } from './screens/Home.tsx'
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

function App() {
  const [screen, setScreen] = useState<Screen>(homeFromUrl)
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)

  useEffect(() => {
    const onPopState = () => setScreen(homeFromUrl())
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
        onQuit={() => setScreen({ name: 'setup', channel })}
        onFinish={(answers) => setScreen({ name: 'result', channel, videos, game, answers })}
      />
    )
  }

  return (
    <div className="page">
      <header className="site-header">
        <button type="button" className="logo" onClick={goHome}>
          つべげっさー
        </button>
      </header>
      <main>
        {screen.name === 'home' && (
          <Home key={screen.query} initialQuery={screen.query} onChoose={choose} />
        )}
        {screen.name === 'setup' && (
          <Setup
            channel={screen.channel}
            settings={settings}
            onChange={setSettings}
            onStart={(videos) => start(screen.channel, videos)}
          />
        )}
        {screen.name === 'result' && (
          <Result
            channel={screen.channel}
            game={screen.game}
            answers={screen.answers}
            onRetry={() => start(screen.channel, screen.videos)}
            onSettings={() => setScreen({ name: 'setup', channel: screen.channel })}
            onHome={goHome}
          />
        )}
      </main>
      <footer className="site-footer">
        動画の情報は{' '}
        <a href="https://www.youtube.com/" target="_blank" rel="noreferrer">
          YouTube
        </a>{' '}
        から取得しています。当サイトはYouTubeの公式サービスではありません。
      </footer>
    </div>
  )
}

export default App
