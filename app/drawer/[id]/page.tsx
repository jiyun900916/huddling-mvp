import { PAGE_PAD } from "@/components/ui";
// 🧱 드로어 화면 주소 /drawer/[id] (slices S6)
// 드로어는 이 브라우저(IndexedDB)에만 있어서, 내용은 화면(DrawerScreen)에서 읽어요.
// 주소의 id는 요청 때 정해져서 Suspense로 감싸요 (Next.js 16 Cache Components 규칙).

import { Suspense } from "react";
import DrawerScreen from "@/components/DrawerScreen";
import Loading from "@/components/Loading";

export default function DrawerPage({ params }: PageProps<"/drawer/[id]">) {
  return (
    <main className={`flex flex-1 flex-col items-center ${PAGE_PAD} pb-8 pt-3 sm:py-12`}>
      <Suspense fallback={<Loading shape="project" />}>{params.then(({ id }) => <DrawerScreen key={id} id={id} />)}</Suspense>
    </main>
  );
}
