// 🔑 가입 · 로그인 · 비밀번호 찾기 화면 (D350) — 서버를 연결하기 전이라 개발 중에만 열려요. 실제 사이트에서는 404
import { Suspense } from "react";
import { notFound } from "next/navigation";
import Login from "./Login";

export const metadata = { title: "리픽 로그인", robots: { index: false } };

export default function LoginPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return (
    <>
      <style>{"@media(min-width:1024px){html,body{background:var(--background-color-muted)!important}}[data-guestbar],[data-remote]{display:none!important}"}</style>
      <Suspense fallback={null}>
        <Login />
      </Suspense>
    </>
  );
}
