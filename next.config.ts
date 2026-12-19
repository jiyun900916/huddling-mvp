import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // 📱 같은 와이파이의 폰에서 개발 서버(http://내부주소:3000)를 열 수 있게 (개발 때만 써요)
  allowedDevOrigins: ["192.168.*.*"],
  // 리픽 소개 페이지: public/about/index.html (브랜드 사이트 v8)
  async rewrites() {
    return [{ source: "/about", destination: "/about/index.html" }];
  },
  partialPrefetching: true,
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
