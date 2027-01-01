"use client";

// 🙂 오른쪽 위 계정 자리 (D393): 로그인 전에는 [로그인](폰은 사람 아이콘), 뒤에는 내 프로필 그림. 폰은 [더 보기]에도 있어요
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { authInfo, keepBack, LOGIN_OPEN, onSigned, readSigned } from "@/lib/login";
import { getProfile, onStoreChange } from "@/lib/store";
import type { Profile } from "@/lib/types";
import Icon from "./Icon";
import ProfilePic from "./ProfilePic";
import { BTN_SUB_SM } from "./ui";

/** member가 null이면 아직 몰라요 (서버가 그린 첫 화면) */
export function useAccount() {
  const signed = useSyncExternalStore(onSigned, readSigned, () => "?");
  const member = signed === "?" ? null : signed === "1";
  return { member, href: member ? "/profile" : "/login?step=login", label: member ? "내 프로필" : "로그인", before: member ? undefined : keepBack }; // 로그인하면 보던 곳으로
}

export default function AccountLink() {
  const { member, href, label, before } = useAccount();
  const [me, setMe] = useState<Profile | null>(null);
  // 로그인하지 않은 걸 알면 서버에 다시 묻지 않아요
  useEffect(() => {
    if (LOGIN_OPEN && readSigned() !== "0") void authInfo().catch(() => {});
  }, []);
  useEffect(() => {
    if (!member) return;
    let alive = true;
    const load = () => void getProfile().then((p) => alive && setMe(p)).catch(() => {});
    load();
    const off = onStoreChange(load);
    return () => { alive = false; off(); };
  }, [member]);
  if (!LOGIN_OPEN) return null;
  if (member)
    return (
      <Link data-account href={href} aria-label={label} title={label} className="grid size-8 shrink-0 place-items-center rounded-full pointer-coarse:size-[min(2.75rem,48px)]">
        <ProfilePic pic={me?.pic} size={32} />
      </Link>
    );
  // 폰은 사람 아이콘 (자리가 좁고 옆 메뉴와 어울리게 · 사용자), 태블릿 · PC는 글자
  return (
    <Link data-account href={href} onClick={before} title={label} className={`${BTN_SUB_SM} shrink-0 max-sm:size-[min(2.75rem,48px)]! max-sm:rounded-full! max-sm:border-transparent! max-sm:bg-transparent! max-sm:px-0! max-sm:active:bg-press! ${member === null ? "invisible" : ""}`}>
      <Icon name="person" className="text-[min(1.25rem,30px)] sm:hidden" />
      <span className="max-sm:sr-only">{label}</span>
    </Link>
  );
}
