// 🔑 가입 · 로그인 · 비밀번호 찾기 화면 (D350) — LOGIN_OPEN을 끄면 404 (D392)
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { LOGIN_OPEN } from "@/lib/login";
import Login from "./Login";

export const metadata = { title: "리픽 로그인", robots: { index: false } };

export default function LoginPage() {
  if (!LOGIN_OPEN) notFound();
  return (
    <>
      <style>{"@media(min-width:1024px){html,body{background:var(--background-color-muted)!important}}[data-guestbar],[data-remote]{display:none!important}"}</style>
      <Suspense fallback={null}>
        <Login />
      </Suspense>
    </>
  );
}
