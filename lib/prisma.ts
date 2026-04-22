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
  const raw = process.env.DATABASE_URL
  if (!raw) {
    throw new Error('[prisma] DATABASE_URL is not set')
  }

  // `?pgbouncer=true` は旧来の Prisma エンジン向けフラグ。
  // @prisma/adapter-pg は pg ドライバを直接使うため不要であり、
  // pgBouncer に未知のスタートアップパラメータとして渡ると接続が不安定になる。
  const connectionString = raw.replace(/[?&]pgbouncer=true/i, (m) =>
    m.startsWith('?') ? '' : '?',
  ).replace(/\?$/, '')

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
