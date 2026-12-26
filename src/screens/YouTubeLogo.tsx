import { assetUrl } from '../platform.ts'

/** YouTube APIの規約で必要な出典表示。公式配布の画像をそのまま使う */
export function YouTubeLogo() {
  return (
    <a
      className="youtube-logo"
      href="https://www.youtube.com/"
      target="_blank"
      rel="noreferrer"
    >
      <picture>
        <source
          media="(prefers-color-scheme: dark)"
          srcSet={assetUrl('youtube/developed-with-youtube-for-dark-bg.png')}
        />
        <img
          src={assetUrl('youtube/developed-with-youtube-for-light-bg.png')}
          alt="Developed with YouTube"
        />
      </picture>
    </a>
  )
}
