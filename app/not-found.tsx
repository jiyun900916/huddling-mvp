// 🚧 없는 주소를 열었을 때 (404): 영어 기본 화면 대신 한국어로 · 홈으로 가는 버튼 하나
import Link from "next/link";
import { BTN_MAIN } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-24 text-center">
      <p className="text-sm font-medium text-neutral-500">404</p>
      <h1 className="text-xl font-semibold text-neutral-900">찾는 페이지가 없어요</h1>
      <p className="text-sm text-neutral-600">주소가 바뀌었거나 지워진 페이지예요.</p>
      <Link href="/" className={`${BTN_MAIN} mt-3`}>
        홈으로
      </Link>
    </main>
  );
}
