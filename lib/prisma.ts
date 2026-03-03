import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

/**
 * Prisma 7 は "client" エンジン型を使用するため、
 * ドライバーアダプタを必ず渡す必要がある（アダプタなしでは起動時エラー）。
 * @prisma/adapter-pg + DATABASE_URL で Supabase の接続プーラー経由で接続する。
 *
 * Next.js の開発時はホットリロードのたびにモジュールが再評価されるため、
 * globalThis にキャッシュして 1 インスタンスに抑える。
 */
const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error('[prisma] DATABASE_URL is not set')
  }
  const adapter = new PrismaPg({ connectionString })
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  })
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}
