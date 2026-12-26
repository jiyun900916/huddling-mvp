"use client";
/** 🙋 만든 사람의 기기 표시 (D333). 화면 어디에도 링크가 없고, 주소 /me로만 들어와요 */
import { useState, useSyncExternalStore } from "react";
import { isMaker, onRecordChange, recordChoice, setMaker } from "@/lib/record";
import { BTN_MAIN, BTN_SUB } from "./ui";

export default function MakerSetting() {
  const on = useSyncExternalStore(onRecordChange, isMaker, () => false);
  const off = useSyncExternalStore(onRecordChange, recordChoice, () => null) === "no";
  const [failed, setFailed] = useState(false);
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-6 px-5 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold text-primary">내 이용 따로 세기</h1>
        <p className="text-base text-secondary break-keep">
          리픽을 만든 사람의 기기에서만 켜요. 켜면 버튼 횟수를 사용자와 나눠서 세고, 방문자 수에서는 빼요.
        </p>
      </div>
      <p role="status" className="text-base font-semibold text-primary break-keep">
        {on ? "이 브라우저는 만든 사람으로 따로 세고 있어요." : "이 브라우저는 사용자로 세고 있어요."}
      </p>
      {off && <p className="text-sm text-secondary break-keep">이용 기록을 꺼 두어서 지금은 아무것도 세지 않아요. 도움말의 자주 묻는 질문에서 다시 켤 수 있어요.</p>}
      {failed && <p role="alert" className="text-sm text-error break-keep">이 브라우저에 저장하지 못했어요. 시크릿 창이 아닌 일반 창에서 다시 눌러 주세요.</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setFailed(!setMaker(!on))} className={on ? BTN_SUB : BTN_MAIN}>
          {on ? "따로 세기 끄기" : "이 기기 따로 세기"}
        </button>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- 새로 열어야 바뀐 설정으로 세요 */}
        <a href="/" className={BTN_SUB}>홈으로</a>
      </div>
      <p className="text-sm text-tertiary break-keep">PC와 폰, 브라우저마다 한 번씩 켜 주세요. 브라우저 데이터를 지우면 다시 켜야 해요.</p>
    </main>
  );
}
