/** PLiCy版のゲームが配信されるドメイン */
const PLICY_ORIGIN = 'https://html5.plicy.net'

/** PLiCy版からAPIを呼べるようにする。許可先は1つなので、応答は呼び出し元によらず同じになる */
export const onRequest: PagesFunction = async ({ next }) => {
  const response = await next()
  const headers = new Headers(response.headers)
  headers.set('Access-Control-Allow-Origin', PLICY_ORIGIN)
  return new Response(response.body, { status: response.status, headers })
}
