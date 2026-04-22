import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        // Steam 新形式 CDN（2024〜: hash 付きパス）
        // 例: /store_item_assets/steam/apps/{appId}/{hash}/header.jpg
        protocol: "https",
        hostname: "shared.akamai.steamstatic.com",
        pathname: "/store_item_assets/steam/apps/**",
      },
      {
        // Steam 旧形式 CDN ヘッダー / カプセル画像
        protocol: "https",
        hostname: "cdn.akamai.steamstatic.com",
        pathname: "/steam/apps/**",
      },
      {
        // Steam ゲームアイコン（小サイズ、フォールバック用）
        protocol: "https",
        hostname: "media.steampowered.com",
        pathname: "/steamcommunity/public/images/apps/**",
      },
      {
        // HowLongToBeat ゲーム画像
        protocol: "https",
        hostname: "howlongtobeat.com",
        pathname: "/games/**",
      },
    ],
  },
};

export default nextConfig;
