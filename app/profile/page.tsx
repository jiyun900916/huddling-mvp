// 🙂 내 프로필 (D351) — 가입을 연결하기 전이라 개발 중에만 열려요. 실제 사이트에서는 404
import { notFound } from "next/navigation";
import Profile from "./Profile";

export const metadata = { title: "리픽 내 프로필", robots: { index: false } };

export default function ProfilePage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return (
    <>
      <style>{"[data-guestbar],[data-remote]{display:none!important}"}</style>
      <Profile />
    </>
  );
}
