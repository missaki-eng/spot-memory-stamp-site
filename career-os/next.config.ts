import type { NextConfig } from "next";

// 個人用アプリでは画面の大半がクライアントでデータを取得するため、
// Cache Components / PPR は使わずシンプルな構成にしている。
const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: { position: "bottom-right" },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
