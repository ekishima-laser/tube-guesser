/** PLiCy版のビルドか。`vite build --mode plicy` で作る */
export const PLICY = import.meta.env.MODE === 'plicy'

/** 自サイトのURL。APIの呼び出し先と、共有リンクや規約ページのリンク先に使う */
export const siteUrl = (path: string) =>
  (PLICY ? new URL(import.meta.env.VITE_SITE_ORIGIN).origin : location.origin) + path

/** public/ のファイルのパス。PLiCyではゲームの置き場所がルートではないため、相対パスになる */
export const assetUrl = (path: string) => import.meta.env.BASE_URL + path

/** ブラウザに保存するときの名前。PLiCyではほかのゲームと保存領域を共有するため、ゲーム名を付ける */
export const storageKey = (name: string) => (PLICY ? `tube-guesser:${name}` : name)

/** ページのURLの検索パラメーター。PLiCyではゲームのものではないため読まない */
export const pageParams = () => new URLSearchParams(PLICY ? '' : location.search)

/** 履歴を1つ足して移動する。PLiCyではゲームの置き場所のURLを変えない */
export const pushPath = (path: string) => history.pushState(null, '', PLICY ? undefined : path)
