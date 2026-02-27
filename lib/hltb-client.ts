/**
 * HowLongToBeat 非公式 API クライアント
 *
 * 現行仕様 (2026年2月 HLTB ソース確認済み):
 *   1. GET  /api/finder/init?t={timestamp}  → { token: string }
 *   2. POST /api/finder  with x-auth-token: {token}  → { count, data }
 *   3. 403 が返ったらトークンを再取得してリトライ
 *
 * 旧 npm パッケージ (howlongtobeat v1.8.0) は廃止エンドポイント
 * /api/search を使っており動作しないため、このファイルで置き換える。
 */

const HLTB_BASE = 'https://howlongtobeat.com'
const FINDER_URL = `${HLTB_BASE}/api/finder`
const FINDER_INIT_URL = `${HLTB_BASE}/api/finder/init`
const IMAGE_BASE = `${HLTB_BASE}/games/`

const BASE_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'Accept': '*/*',
  'Origin': HLTB_BASE,
  'Referer': `${HLTB_BASE}/`,
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
    '(KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
}

/** トークンはプロセス単位でキャッシュし、403 のときだけ更新する */
let cachedToken: string | null = null

/**
 * /api/finder/init からトークンを取得してキャッシュに保存する。
 * HLTB の実際の JS: fetch(`/api/finder/init?t=${Date.now()}`) → { token }
 */
async function fetchToken(): Promise<string> {
  const url = `${FINDER_INIT_URL}?t=${Date.now()}`
  console.log(`[hltb-client] Fetching token from ${url}`)

  const res = await fetch(url, { headers: BASE_HEADERS })
  if (!res.ok) {
    throw new Error(`[hltb-client] /api/finder/init failed with status ${res.status}`)
  }

  const json = await res.json()
  const token: string = json?.token
  if (!token) {
    throw new Error('[hltb-client] /api/finder/init returned no token')
  }

  cachedToken = token
  console.log(`[hltb-client] Token acquired: ${token.slice(0, 8)}...`)
  return token
}

/**
 * ペイロードを構築する。
 * HLTB の実際の JS (d1c596c55f4519a0.js) から確認した全フィールドを含む。
 * 不足フィールドがあると 404 になる。
 */
function buildPayload(query: string) {
  return {
    searchType: 'games',
    searchTerms: query.trim().split(' '),
    searchPage: 1,
    size: 20,
    searchOptions: {
      games: {
        userId: 0,
        platform: '',
        sortCategory: 'popular',
        rangeCategory: 'main',
        rangeTime: { min: 0, max: 0 },
        gameplay: {
          perspective: '',
          flow: '',
          genre: '',
          difficulty: '',   // HLTB JSソースで確認: 旧実装では欠落しており 404 の原因
        },
        rangeYear: { min: '', max: '' }, // HLTB JSソースで確認: 旧実装では欠落
        modifier: '',
      },
      users: { sortCategory: 'postcount' },
      lists: { sortCategory: 'follows' }, // HLTB JSソースで確認: 旧実装では欠落
      filter: '',
      sort: 0,
      randomizer: 0,
    },
    useCache: true, // HLTB JSソースで確認: 旧実装では欠落
  }
}

// ─── 公開型定義 ───────────────────────────────────────────

export type HltbEntry = {
  id: string
  name: string
  imageUrl: string
  gameplayMain: number           // Hours (整数)
  gameplayMainExtra: number      // Hours (整数)
  gameplayCompletionist: number  // Hours (整数)
  similarity: number             // 0〜1
}

type HltbRawEntry = {
  game_id: number
  game_name: string
  game_image: string
  comp_main: number   // 秒
  comp_plus: number   // 秒
  comp_100: number    // 秒
}

function calcSimilarity(text: string, query: string): number {
  const a = text.toLowerCase().trim()
  const b = query.toLowerCase().trim()
  if (a === b) return 1.0
  const longer = a.length >= b.length ? a : b
  const shorter = a.length < b.length ? a : b
  if (longer.length === 0) return 1.0
  let matches = 0
  for (const char of shorter) {
    if (longer.includes(char)) matches++
  }
  return Math.round((matches / longer.length) * 100) / 100
}

function normalizeEntry(raw: HltbRawEntry, query: string): HltbEntry {
  return {
    id: String(raw.game_id),
    name: raw.game_name,
    imageUrl: IMAGE_BASE + raw.game_image,
    gameplayMain: Math.round(raw.comp_main / 3600),
    gameplayMainExtra: Math.round(raw.comp_plus / 3600),
    gameplayCompletionist: Math.round(raw.comp_100 / 3600),
    similarity: calcSimilarity(raw.game_name, query),
  }
}

// ─── メイン検索関数 ────────────────────────────────────────

/**
 * HLTB でゲームを検索して HltbEntry の配列を返す。
 *
 * アルゴリズム:
 *  1. cachedToken がなければ /api/finder/init でトークンを取得
 *  2. POST /api/finder (x-auth-token: {token}) で検索
 *  3. 403 が返った場合はトークン期限切れとみなし、再取得して1回だけリトライ
 *  4. 200 以外はエラーをスロー
 */
export async function searchHltb(query: string): Promise<HltbEntry[]> {
  console.log(`[hltb-client] Searching for: "${query}"`)

  // トークンが未取得なら先に取得する
  if (!cachedToken) {
    await fetchToken()
  }

  const payload = buildPayload(query)

  // 1回目: キャッシュ済みトークンで POST
  let res = await fetch(FINDER_URL, {
    method: 'POST',
    headers: { ...BASE_HEADERS, 'x-auth-token': cachedToken! },
    body: JSON.stringify(payload),
  })
  console.log(`[hltb-client] POST /api/finder → ${res.status}`)

  // 403: トークン期限切れ → 再取得してリトライ
  if (res.status === 403) {
    console.log('[hltb-client] Token expired (403), refreshing...')
    await fetchToken()

    res = await fetch(FINDER_URL, {
      method: 'POST',
      headers: { ...BASE_HEADERS, 'x-auth-token': cachedToken! },
      body: JSON.stringify(payload),
    })
    console.log(`[hltb-client] Retry POST /api/finder → ${res.status}`)
  }

  if (!res.ok) {
    throw new Error(`[hltb-client] /api/finder returned ${res.status}`)
  }

  const json = await res.json()
  const rawData: HltbRawEntry[] = json?.data ?? []
  console.log(`[hltb-client] Got ${rawData.length} result(s)`)

  return rawData.map((entry) => normalizeEntry(entry, query))
}
