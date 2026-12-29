// 🙂 내 프로필 (D351) — 개발 중에만 열려요. 실제 사이트는 LOGIN_OPEN을 켤 때까지 404 (D375)
import { notFound } from "next/navigation";
import { LOGIN_OPEN } from "@/lib/login";
import Profile from "./Profile";

export const metadata = { title: "리픽 내 프로필", robots: { index: false } };

export default function ProfilePage() {
  if (!LOGIN_OPEN) notFound();
  return (
    <>
      <style>{"[data-guestbar],[data-remote]{display:none!important}"}</style>
      <Profile />
    </>
  );
}
