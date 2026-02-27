// test-db.ts
import { PrismaClient } from './lib/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import * as dotenv from 'dotenv'

dotenv.config()

async function main() {
  const connectionString = process.env.DATABASE_URL ?? process.env.DIRECT_URL
  if (!connectionString) {
    throw new Error('DATABASE_URL or DIRECT_URL must be set')
  }

  const adapter = new PrismaPg({ connectionString })
  const prisma = new PrismaClient({ adapter })

  console.log('--- DB Connection Test Start ---')
  try {
    const result = await prisma.$queryRaw`SELECT NOW()`
    console.log('✅ Success:', result)
  } catch (e) {
    console.error('❌ Failed:', e)
  } finally {
    await prisma.$disconnect()
  }
}

main()