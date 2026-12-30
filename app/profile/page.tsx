// 🙂 내 프로필 (D351) — LOGIN_OPEN을 끄면 404 (D392)
import { notFound } from "next/navigation";
import { LOGIN_OPEN } from "@/lib/login";
import PageStyle from "@/components/PageStyle";
import Profile from "./Profile";

export const metadata = { title: "리픽 내 프로필", robots: { index: false } };

export default function ProfilePage() {
  if (!LOGIN_OPEN) notFound();
  return (
    <>
      <PageStyle css="[data-guestbar],[data-remote]{display:none!important}" />
      <Profile />
    </>
  );
}
