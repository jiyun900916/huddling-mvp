import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import GuestBar from "@/components/GuestBar";
import PickMenuProvider from "@/components/PickMenu";
import Remote from "@/components/Remote";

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
        <PickMenuProvider>
          <GuestBar />
          {children}
          <Remote />
        </PickMenuProvider>
      </body>
    </html>
  );
}
