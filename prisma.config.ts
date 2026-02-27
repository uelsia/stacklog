// prisma.config.ts
import { defineConfig } from '@prisma/config';
import * as dotenv from 'dotenv';

dotenv.config();

export default defineConfig({
  datasource: {
    // 開発時は DATABASE_URL ではなく DIRECT_URL (5432) を使用する
    // これにより、Prisma CLI (migrate dev など) は常に Direct Connection を使う
    url: process.env.DIRECT_URL || process.env.DATABASE_URL || "",
  },
  // Prisma 7 では migrate プロパティは defineConfig 直下ではサポートされなくなりました。
  // マイグレーション時の directUrl は、datasource.url の設定、または環境変数から自動的に取得されます。
});