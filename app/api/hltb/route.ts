import { NextRequest, NextResponse } from 'next/server'
import { searchHltb, type HltbEntry } from '@/lib/hltb-client'
import type { HltbApiResponse, HltbGameData } from '@/types/index'

/** Hours → Minutes 変換 */
const hoursToMinutes = (hours: number): number => Math.round(hours * 60)

/**
 * 複数の検索結果から最適な1件を選ぶ。
 * - タイトルが完全一致するものを優先。
 * - 同率の場合は similarity（類似度）最大のものを採用。
 */
function pickBestMatch(entries: HltbEntry[], query: string): HltbEntry {
  const normalized = query.toLowerCase().trim()

  const exactMatch = entries.find((e) => e.name.toLowerCase().trim() === normalized)
  if (exactMatch) return exactMatch

  return entries.reduce((best, current) =>
    current.similarity > best.similarity ? current : best
  )
}

export async function GET(request: NextRequest): Promise<NextResponse<HltbApiResponse>> {
  const { searchParams } = request.nextUrl
  const title = searchParams.get('title')

  console.log('[/api/hltb] GET called, title:', title)

  // ── 400: title 未指定 ──────────────────────────────────
  if (!title || title.trim() === '') {
    console.warn('[/api/hltb] title query parameter is missing or empty')
    return NextResponse.json(
      { success: false, error: 'Query parameter "title" is required.' },
      { status: 400 }
    )
  }

  // ── HLTB 検索 ──────────────────────────────────────────
  let entries: HltbEntry[]
  try {
    entries = await searchHltb(title.trim())
    console.log(`[/api/hltb] search returned ${entries.length} result(s) for "${title}"`)
  } catch (err) {
    console.error('[/api/hltb] searchHltb threw an error:', err)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch data from HowLongToBeat.' },
      { status: 500 }
    )
  }

  // ── 結果 0 件 ─────────────────────────────────────────
  if (entries.length === 0) {
    console.warn(`[/api/hltb] No results found for "${title}"`)
    return NextResponse.json(
      { success: false, error: `No results found for "${title}".` },
      { status: 404 }
    )
  }

  // ── 最良候補を選択して整形 ───────────────────────────
  const best = pickBestMatch(entries, title.trim())
  console.log(
    `[/api/hltb] Best match: "${best.name}" (id=${best.id}, similarity=${best.similarity})`,
    {
      gameplayMain: best.gameplayMain,
      gameplayMainExtra: best.gameplayMainExtra,
      gameplayCompletionist: best.gameplayCompletionist,
    }
  )

  const data: HltbGameData = {
    title: best.name,
    hltbId: best.id,
    imageUrl: best.imageUrl,
    mainMinutes: hoursToMinutes(best.gameplayMain),
    mainExtraMinutes: hoursToMinutes(best.gameplayMainExtra),
    completionistMinutes: hoursToMinutes(best.gameplayCompletionist),
  }

  return NextResponse.json({ success: true, data })
}
