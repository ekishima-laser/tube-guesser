import type { ReactNode } from 'react'
import { Page } from './Page.tsx'

/** 問い合わせ先（url は mailto: も可）。空のあいだは項目ごと表示しない */
const CONTACT = { label: 'お問い合わせフォーム（Googleフォーム）', url: 'https://forms.gle/tJwTZhfYpFdXs7Xa9' }

const Link = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer">
    {children}
  </a>
)

const YouTubeTerms = () => (
  <Link href="https://www.youtube.com/t/terms">YouTubeの利用規約</Link>
)

const GooglePrivacy = () => (
  <Link href="https://www.google.com/policies/privacy">Googleのプライバシーポリシー</Link>
)

function Contact() {
  if (!CONTACT.url) return null
  return (
    <>
      <h2>お問い合わせ</h2>
      <p>
        <Link href={CONTACT.url}>{CONTACT.label}</Link>
      </p>
    </>
  )
}

export function Terms() {
  return (
    <Page>
      <article className="legal">
        <h1>利用規約</h1>
        <p>つべげっさー（以下「当サイト」）を利用すると、この規約に同意したものとみなします。</p>

        <h2>YouTubeの利用規約</h2>
        <p>
          当サイトはYouTube API Servicesを使用しています。当サイトを利用すると、
          <YouTubeTerms />
          にも同意したものとみなします。
        </p>

        <h2>コンテンツの権利</h2>
        <p>
          当サイトに表示される動画のタイトル、サムネイル、チャンネル名、アイコンの権利は、それぞれの権利者に帰属します。
        </p>

        <h2>禁止事項</h2>
        <ul>
          <li>自動化したアクセスなど、当サイトやYouTubeに過度な負荷をかける行為</li>
          <li>法令、またはYouTubeの利用規約に違反する行為</li>
          <li>ほかの利用者や権利者に迷惑をかける行為</li>
        </ul>

        <h2>免責</h2>
        <p>
          当サイトは無料で提供しており、表示内容の正確さや継続した提供を保証しません。予告なく内容を変更したり、公開を終了したりすることがあります。当サイトの利用によって生じた損害について、運営者に故意または重大な過失がある場合を除き、責任を負いません。
        </p>

        <h2>規約の変更</h2>
        <p>この規約は変更することがあります。変更後の規約は、このページに掲載した時点から適用します。</p>

        <Contact />
        <p className="date">2026年12月13日 制定</p>
      </article>
    </Page>
  )
}

export function Privacy() {
  return (
    <Page>
      <article className="legal">
        <h1>プライバシーポリシー</h1>
        <p>
          つべげっさー（以下「当サイト」）が扱う情報について説明します。会員登録はなく、ゲームを遊ぶために氏名やメールアドレスなどの入力は求めません。
        </p>

        <h2>YouTube API Servicesの使用</h2>
        <p>
          当サイトは、動画とチャンネルの情報を取得するためにYouTube API Servicesを使用しています。Googleによる情報の扱いは、
          <GooglePrivacy />
          をご覧ください。
        </p>

        <h2>扱う情報と目的</h2>
        <ul>
          <li>
            <strong>入力されたチャンネルや動画の指定</strong>
            ：チャンネルを探すために当サイトのサーバーへ送り、YouTube API Servicesに問い合わせます。誰が入力したかは記録しません。
          </li>
          <li>
            <strong>チャンネルと動画の公開情報</strong>
            ：チャンネル名、アイコン、動画のタイトル、投稿日などをサーバーに最長30日間保存し、ゲームの表示に使います。
          </li>
          <li>
            <strong>接続情報</strong>
            ：当サイトはCloudflareのサービスで配信しています。配信や不正アクセス対策のため、IPアドレスなどがCloudflareで処理されます。詳しくは
            <Link href="https://www.cloudflare.com/privacypolicy/">
              Cloudflareのプライバシーポリシー
            </Link>
            をご覧ください。
          </li>
          <li>
            <strong>お問い合わせの内容</strong>
            ：Googleフォームで受け付けます。メールアドレスなどの内容は、返信と対応のためだけに使います。
          </li>
        </ul>
        <p>ゲームの得点やタイムは、サーバーに送信も保存もしません。</p>

        <h2>お使いの端末に保存する情報</h2>
        <p>
          最近遊んだチャンネルを次回すぐに選べるよう、ブラウザの保存領域（localStorage）に最長30日間保存します。また、出題の設定を次回も使えるよう、同じ保存領域に保存します。これらの情報はサーバーに送りません。最近遊んだチャンネルはトップの一覧の「×」で1件ずつ消せます。ブラウザの設定でサイトデータを削除すると、すべて消去できます。
        </p>

        <h2>外部から読み込むコンテンツ</h2>
        <p>
          サムネイルとアイコンはGoogleのサーバーから直接読み込みます。ゲーム画面では、出題動画をYouTubeの埋め込みプレーヤー（プライバシー強化モード）で表示します。その際、IPアドレスなどの接続情報がGoogleに送られ、動画を再生するとGoogleがCookieなどを使うことがあります。
        </p>

        <h2>第三者への提供と広告</h2>
        <p>
          上記のほかに、利用者の情報を第三者へ提供することはありません。広告やアクセス解析は使用していません。
        </p>

        <h2>変更</h2>
        <p>内容を変更するときは、このページに掲載します。</p>

        <Contact />
        <p className="date">2026年12月13日 制定</p>
      </article>
    </Page>
  )
}
