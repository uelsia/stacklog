import { NextRequest, NextResponse, after } from 'next/server'
import type { SteamGame, SteamGamesApiResponse } from '@/types/index'
import { syncUserGames } from '@/lib/services/steamSync'

const STEAM_API_BASE = 'https://api.steampowered.com'
const ICON_BASE = 'https://media.steampowered.com/steamcommunity/public/images/apps'

/** Steam API の GetOwnedGames レスポンスの生データ型 */
type SteamRawGame = {
  appid: number
  name: string
  playtime_forever: number  // 分（Steam は最初から分単位で返す）
  img_icon_url: string      // アイコンファイル名（拡張子なし）
}

type SteamApiResponse = {
  response: {
    game_count?: number
    games?: SteamRawGame[]
  }
}

function buildIconUrl(appId: number, imgIconUrl: string): string {
  return `${ICON_BASE}/${appId}/${imgIconUrl}.jpg`
}

function normalizeGame(raw: SteamRawGame): SteamGame {
  return {
    appId: raw.appid,
    name: raw.name,
    playtimeMinutes: raw.playtime_forever,
    iconUrl: buildIconUrl(raw.appid, raw.img_icon_url),
  }
}

export async function GET(
  request: NextRequest
): Promise<NextResponse<SteamGamesApiResponse>> {
  const { searchParams } = request.nextUrl
  const steamId = searchParams.get('steamId')

  console.log('[/api/steam/games] GET called, steamId:', steamId)

  // ── 400: steamId 未指定 ────────────────────────────────
  if (!steamId || steamId.trim() === '') {
    console.warn('[/api/steam/games] steamId query parameter is missing or empty')
    return NextResponse.json(
      { success: false, error: 'Query parameter "steamId" is required.' },
      { status: 400 }
    )
  }

  // ── 400: Steam ID の簡易バリデーション ─────────────────
  // Steam ID (SteamID64) は17桁の数字
  if (!/^\d{17}$/.test(steamId.trim())) {
    console.warn('[/api/steam/games] steamId format is invalid:', steamId)
    return NextResponse.json(
      {
        success: false,
        error: 'Invalid steamId format. SteamID64 must be a 17-digit number.',
      },
      { status: 400 }
    )
  }

  // ── API キー確認 ───────────────────────────────────────
  const apiKey = process.env.STEAM_API_KEY
  if (!apiKey) {
    console.error('[/api/steam/games] STEAM_API_KEY is not set')
    return NextResponse.json(
      { success: false, error: 'Server configuration error: STEAM_API_KEY is missing.' },
      { status: 500 }
    )
  }

  // ── Steam API 呼び出し ─────────────────────────────────
  const url = new URL(`${STEAM_API_BASE}/IPlayerService/GetOwnedGames/v1/`)
  url.searchParams.set('key', apiKey)
  url.searchParams.set('steamid', steamId.trim())
  url.searchParams.set('include_appinfo', 'true')  // ゲーム名・アイコンを含める
  url.searchParams.set('format', 'json')

  console.log('[/api/steam/games] Calling Steam API for steamId:', steamId)

  let steamData: SteamApiResponse
  try {
    const res = await fetch(url.toString())
    console.log('[/api/steam/games] Steam API response status:', res.status)

    if (!res.ok) {
      if (res.status === 401) {
        return NextResponse.json(
          { success: false, error: 'Invalid STEAM_API_KEY.' },
          { status: 500 }
        )
      }
      throw new Error(`Steam API returned ${res.status}`)
    }

    steamData = await res.json()
  } catch (err) {
    console.error('[/api/steam/games] Steam API call failed:', err)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch data from Steam API.' },
      { status: 500 }
    )
  }

  // ── プロフィール非公開チェック ─────────────────────────
  // 非公開の場合、Steam は 200 を返すが games フィールドが存在しない
  if (!steamData.response.games) {
    console.warn(
      '[/api/steam/games] No games in response. Profile may be private for steamId:',
      steamId
    )
    return NextResponse.json(
      {
        success: false,
        error:
          'Could not retrieve games. The Steam profile may be set to private, ' +
          'or the steamId does not exist.',
      },
      { status: 404 }
    )
  }

  // ── 正規化 ─────────────────────────────────────────────
  const games: SteamGame[] = steamData.response.games.map(normalizeGame)

  console.log(
    `[/api/steam/games] Fetched ${games.length} games ` +
    `(Steam total: ${steamData.response.game_count ?? 'unknown'}) ` +
    `for steamId: ${steamId}`
  )

  // ── DB 同期（after() でレスポンス送信後に実行）─────────────────
  // after() はレスポンスが返った後も処理の完了まで関数の生存を保証する。
  // Vercel 等のサーバーレス環境でも確実に実行される（素の fire-and-forget と異なる）。
  // 同期失敗は API レスポンスに影響しない。
  after(async () => {
    try {
      const { synced, errors } = await syncUserGames(steamId.trim(), games)
      console.log(
        `[/api/steam/games] DB sync complete: synced=${synced}, errors=${errors}`
      )
    } catch (err) {
      console.error('[/api/steam/games] DB sync failed unexpectedly:', err)
    }
  })

  return NextResponse.json({ success: true, games })
}
