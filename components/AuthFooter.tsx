// 🧾 가입 · 로그인 화면 맨 아래: 약관 · 개인정보 · 문의 (D352 · D391). 적던 것이 사라지지 않게 새 창으로 열어요
import { CONTACT_FORM_URL } from "@/lib/links";

const ITEM = "inline-flex min-h-11 items-center px-2 hover:text-primary hover:underline";
const LINKS = [["/terms", "이용약관", ""], ["/privacy", "개인정보 처리방침", " font-semibold"], [CONTACT_FORM_URL, "문의하기", ""]];

export default function AuthFooter() {
  return (
    <footer className="flex flex-wrap items-center justify-center gap-x-2 px-5 pb-4 text-caption text-tertiary lg:pb-6">
      {LINKS.map(([to, name, more]) => <a key={to} href={to} target="_blank" rel="noopener noreferrer" className={ITEM + more}>{name}<span className="sr-only"> (새 창)</span></a>)}
      <span className="px-2">© 2026 Repick</span>
    </footer>
  );
}
