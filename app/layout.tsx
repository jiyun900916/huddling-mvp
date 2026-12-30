import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist_Mono } from "next/font/google";
import "./globals.css";
import GuestBar from "@/components/GuestBar";
import PickMenuProvider from "@/components/PickMenu";
import { DocViewerHost } from "@/components/DocFile";
import { PhotoLoading } from "@/components/Loading";
import Remote from "@/components/Remote";
import AppNav from "@/components/AppNav";
import SelectingProvider from "@/components/Selecting";
import DoneAskHost from "@/components/DoneAsk";
import NewsPanel from "@/components/NewsPanel";
import Record from "@/components/Record";
import UndoHost from "@/components/Undo";
import BackupProgress from "@/components/BackupProgress";
import UploadProgress from "@/components/UploadProgress";
import SeeRunner from "@/components/SeeRunner";
import KeyFocus from "@/components/KeyFocus";
import { PRETENDARD_CSS } from "@/lib/pretendard";

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// 링크를 카톡 · 디스코드 등에 붙이면 보이는 제목 · 설명 · 그림 (3주차 랜딩 체크 5번 "링크 미리보기가 뜬다")
const SITE_DESC = "레퍼런스를 프로젝트별로 담고, 기억나는 말로 다시 찾는 디자이너의 보관함. 가입 없이 바로 써요.";
export const metadata: Metadata = {
  metadataBase: new URL("https://huddling-mvp-jet.vercel.app"),
  title: "리픽",
  description: SITE_DESC,
  openGraph: {
    title: "리픽 — 흩어진 자료를 모아, 필요할 때 다시.",
    description: SITE_DESC,
    url: "/",
    siteName: "리픽 Repick",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "리픽 — 흩어진 자료를 모아, 필요할 때 다시." }],
    locale: "ko_KR",
    type: "website",
  },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      className={`${geistMono.variable} h-full antialiased`}
    >
      <head>
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="" />
        <link rel="stylesheet" href={PRETENDARD_CSS} precedence="default" />
      </head>
      <body data-clarity-mask="true" className="min-h-full flex flex-col">
        <SelectingProvider>
        <PickMenuProvider>
          <header>
            <GuestBar />
          </header>
          {children}
          {/* 📑 서류 보기 창 (PDF 쪽 넘기기 · 미리보기 장 고르기) — 앱 어디서든 (D61) */}
          <DocViewerHost />
          {/* 리모컨은 지금 주소(usePathname)를 읽어서 Suspense로 감싸요 — 안 감싸면 배포 빌드가 멈춰요 (Next.js 16) */}
          <Suspense fallback={null}>
            <Remote />
          </Suspense>
          {/* 🧭 왼쪽 메뉴 · 아래 탭 (2026-12-25) — 주소를 읽어서 Suspense로 감싸요 */}
          <Suspense fallback={null}>
            <AppNav />
          </Suspense>
          {/* 📊 방문자 수 · 버튼 횟수 · 허용한 사람만 화면 기록 (D333) — 주소를 읽어서 Suspense로 감싸요 */}
          <Suspense fallback={null}>
            <Record />
          </Suspense>
          {/* 📣 메뉴의 [새 소식]을 누르면 열리는 목록 (D362) */}
          <NewsPanel />
          <UndoHost />
          <UploadProgress />
          <BackupProgress />
          <DoneAskHost />
          <PhotoLoading />
          <SeeRunner />
          <KeyFocus />
        </PickMenuProvider>
        </SelectingProvider>
      </body>
    </html>
  );
}
