/**
 * Steam Store API ユーティリティ
 *
 * Steam は 2024〜2025 年にかけて一部タイトルの CDN パスを変更した。
 *   旧形式: cdn.akamai.steamstatic.com/steam/apps/{appId}/header.jpg
 *   新形式: shared.akamai.steamstatic.com/store_item_assets/steam/apps/{appId}/{hash}/header.jpg
 * 新形式は URL にランダムハッシュが含まれるため appId のみでは推測不可能。
 * store.steampowered.com/api/appdetails が正確な URL を返す唯一の手段。
 */

const STORE_API_BATCH_SIZE = 50

export function chunkArray<T>(arr: T[], size: number): T[][] {
  const result: T[][] = []
  for (let i = 0; i < arr.length; i += size) {
    result.push(arr.slice(i, i + size))
  }
  return result
}

/**
 * Steam Store API (appdetails) を使って appId → header_image URL のマップを取得する。
 * Store ページが存在しないアプリ（削除済み DLC 等）はマップに含まれない。
 */
export async function batchFetchStoreImages(
  appIds: number[]
): Promise<Map<number, string>> {
  const imageMap = new Map<number, string>()
  if (appIds.length === 0) return imageMap

  const batches = chunkArray(appIds, STORE_API_BATCH_SIZE)

  for (const batch of batches) {
    try {
      const url =
        `https://store.steampowered.com/api/appdetails` +
        `?appids=${batch.join(',')}&filters=basic`
      const res = await fetch(url, {
        headers: { 'Accept-Language': 'en' },
        cache: 'no-store',
      })
      if (!res.ok) {
        console.warn(`[steam-store] appdetails returned ${res.status}`)
        continue
      }
      const data = (await res.json()) as Record<
        string,
        { success: boolean; data?: { header_image?: string } }
      >

      for (const appId of batch) {
        const entry = data[String(appId)]
        if (entry?.success && entry.data?.header_image) {
          imageMap.set(appId, entry.data.header_image)
        }
      }
    } catch (err) {
      console.warn(`[steam-store] appdetails batch failed:`, err)
    }
  }

  return imageMap
}

/** 保存済み URL が新形式（hash 付き）かどうかを判定 */
export function isNewFormatUrl(url: string | null | undefined): boolean {
  return !!url && url.includes('shared.akamai.steamstatic.com')
}

/** 保存済み URL が旧形式（hash なし）かどうかを判定 */
export function isOldFormatUrl(url: string | null | undefined): boolean {
  return !!url && url.includes('cdn.akamai.steamstatic.com')
}
