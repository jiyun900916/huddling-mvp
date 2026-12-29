// 🧾 이용약관 (D391) — 로그인과 함께 열려요. LOGIN_OPEN을 끄면 404
import { notFound } from "next/navigation";
import PolicyPage from "@/components/PolicyPage";
import { LOGIN_OPEN } from "@/lib/login";
import { TERMS } from "@/lib/policy";

export const metadata = { title: "리픽 이용약관" };

export default function Page() {
  if (!LOGIN_OPEN) notFound();
  return <PolicyPage policy={TERMS} />;
}
