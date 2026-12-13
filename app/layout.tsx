import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import GuestBar from "@/components/GuestBar";
import PickMenuProvider from "@/components/PickMenu";
import { DocViewerHost } from "@/components/DocFile";
import Remote from "@/components/Remote";
import SelectingProvider from "@/components/Selecting";
import UndoHost from "@/components/Undo";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "리픽",
  description: "모아 둔 레퍼런스를 바로 찾아 꺼내 쓰는 디자이너의 레퍼런스 서랍",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <SelectingProvider>
        <PickMenuProvider>
          <GuestBar />
          {children}
          {/* 📑 서류 보기 창 (PDF 쪽 넘기기 · 미리보기 장 고르기) — 앱 어디서든 (D61) */}
          <DocViewerHost />
          {/* 리모컨은 지금 주소(usePathname)를 읽어서 Suspense로 감싸요 — 안 감싸면 배포 빌드가 멈춰요 (Next.js 16) */}
          <Suspense fallback={null}>
            <Remote />
          </Suspense>
          <UndoHost />
        </PickMenuProvider>
        </SelectingProvider>
      </body>
    </html>
  );
}
