import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

/**
 * Steam ゲーム画像プロキシ
 *
 * 用途:
 *   CDN の旧形式 URL（cdn.akamai.steamstatic.com/steam/apps/{appId}/header.jpg）が
 *   404 になるゲームに対し、Steam Store API (appdetails) から正確な画像 URL を取得して
 *   画像データをプロキシ返却する。
 *
 *   対象ゲームは新形式 CDN（shared.akamai.steamstatic.com/store_item_assets/...）を
 *   使っており、URL 内にランダムハッシュが含まれるため appId だけでは推測不可能。
 *   Store API に 1 件ずつリクエストすることで確実に正しい URL を取得できる。
 *
 * キャッシュ:
 *   Store API 呼び出しと画像取得はそれぞれ 24 時間キャッシュ（Next.js revalidate）。
 *   取得に成功した画像 URL は DB の Game.imageUrl を自動更新するため、
 *   次回からはダッシュボード描画時に直接 CDN URL が使われプロキシを経由しなくなる。
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ appId: string }> }
) {
  const { appId: appIdStr } = await params
  const appId = parseInt(appIdStr, 10)

  if (isNaN(appId) || appId <= 0) {
    return new NextResponse(null, { status: 400 })
  }

  try {
    // ── 1. Steam Store API から正確な画像 URL を取得 ──────────────────
    // 複数 appId の一括リクエストは 400 になるケースがあるため 1 件ずつ呼ぶ
    const storeRes = await fetch(
      `https://store.steampowered.com/api/appdetails?appids=${appId}&filters=basic`,
      {
        headers: { "Accept-Language": "en" },
        next: { revalidate: 86400 }, // 24 時間キャッシュ
      }
    )

    if (!storeRes.ok) {
      console.warn(`[steam/image] Store API returned ${storeRes.status} for appId=${appId}`)
      return new NextResponse(null, { status: 404 })
    }

    const storeData = (await storeRes.json()) as Record<
      string,
      { success: boolean; data?: { header_image?: string } }
    >
    const entry = storeData[String(appId)]

    if (!entry?.success || !entry.data?.header_image) {
      return new NextResponse(null, { status: 404 })
    }

    const correctImageUrl: string = entry.data.header_image

    // ── 2. DB を自動更新（次回以降はプロキシを経由しなくなる）──────────
    prisma.game
      .update({ where: { appId }, data: { imageUrl: correctImageUrl } })
      .catch((err) =>
        console.warn(`[steam/image] DB update failed for appId=${appId}:`, err)
      )

    // ── 3. 画像データを取得してプロキシ返却 ──────────────────────────────
    const imgRes = await fetch(correctImageUrl, {
      next: { revalidate: 86400 },
    })

    if (!imgRes.ok) {
      console.warn(`[steam/image] Image fetch failed (${imgRes.status}) for appId=${appId}`)
      return new NextResponse(null, { status: 404 })
    }

    const imageBuffer = await imgRes.arrayBuffer()
    const contentType = imgRes.headers.get("content-type") ?? "image/jpeg"

    return new NextResponse(imageBuffer, {
      headers: {
        "Content-Type": contentType,
        // ブラウザ & Next.js 最適化サーバーがキャッシュするよう設定
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    })
  } catch (err) {
    console.error(`[steam/image] Unexpected error for appId=${appId}:`, err)
    return new NextResponse(null, { status: 500 })
  }
}
