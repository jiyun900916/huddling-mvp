// 🔑 가입 · 로그인 · 비밀번호 찾기 화면 (D350) — LOGIN_OPEN을 끄면 404 (D392)
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LOGIN_OPEN } from "@/lib/login";
import { openWays } from "@/lib/supabase";
import PageStyle from "@/components/PageStyle";
import Login from "./Login";

export const metadata = { title: "리픽 로그인", robots: { index: false } };

async function Ready() {
  await connection();
  // 켜 둔 방법을 미리 알려 줘서 첫 화면부터 맞는 칸이 보여요 (D393). 늦으면 기다리지 않고 화면이 직접 물어봐요
  const ways = await Promise.race([openWays().catch(() => null), new Promise<null>((r) => setTimeout(r, 1500, null))]);
  return <Login open={ways} />;
}

export default function LoginPage() {
  if (!LOGIN_OPEN) notFound();
  return (
    <>
      <PageStyle css={"@media(min-width:1024px){html,body{background:var(--background-color-muted)!important}}[data-guestbar],[data-remote]{display:none!important}"} />
      <Suspense fallback={null}>
        <Ready />
      </Suspense>
    </>
  );
}
