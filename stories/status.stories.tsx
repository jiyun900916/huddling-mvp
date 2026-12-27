import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import DoneAskHost, { askUser } from "@/components/DoneAsk";
import Icon from "@/components/Icon";
import NoteText from "@/components/NoteText";
import UndoHost, { showUndo } from "@/components/Undo";
import { StateBadge, StateMenu, stateName } from "@/components/WorkState";
import { BTN_MAIN, BTN_SUB, NOTICE, chip } from "@/components/ui";
import { WORK_STATES, type WorkState } from "@/lib/types";

const meta: Meta = { title: "부품/상태와 알림", parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const list: React.CSSProperties = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, margin: 0, padding: 0, listStyle: "none" };
/** 색만으로 구분하지 않게 아이콘과 이름을 함께 써요. '제외'는 앱에 아직 없는 상태라 모양만 정해 두었어요 */
export const 상태_배지: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 24 }}>
      <ul style={list}>
        {WORK_STATES.map(([k]) => <li key={k}><StateBadge state={k} /></li>)}
        <li><StateBadge state="urgent" /></li>
        <li><StateBadge state="closed" label="제외" /></li>
        <li><StateBadge state="none" /></li>
      </ul>
      <ul style={list}>{(["sm", "md", "lg"] as const).map((z) => <li key={z}><StateBadge state="done" size={z} /></li>)}</ul>
    </div>
  ),
};
function Chips() {
  const [on, setOn] = useState("전체");
  return <div role="group" aria-label="자료 종류" style={list}>{["전체", "레퍼런스", "시안", "최종본"].map((n) => <button key={n} type="button" aria-pressed={on === n} onClick={() => setOn(n)} className={chip(on === n)}>{n}</button>)}</div>;
}
export const 고르는_칩: Story = { render: () => <Chips /> };
export const 안내_칸: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 8, maxWidth: 560 }}>
      <p className={NOTICE.info}>자료는 이 브라우저에만 저장돼요.</p>
      <p className={NOTICE.warn}>저장 공간이 거의 찼어요. 쓰지 않는 자료를 지우면 계속 담을 수 있어요.</p>
      <p className={NOTICE.error}>파일을 저장하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.</p>
      <p className={NOTICE.done}>백업을 불러왔어요.</p>
    </div>
  ),
};

function Menu() {
  const [s, setS] = useState<WorkState | null>("doing");
  return (
    <StateMenu state={s} label={`진행 상태: ${s ? stateName(s) : "없음"}`} onPick={setS} onNone={() => setS(null)} className={BTN_SUB}>
      <Icon name="next" className="rotate-90" />
    </StateMenu>
  );
}
export const 상태_메뉴: Story = { render: () => <Menu /> };

export const 묻는_창: Story = {
  render: () => (
    <>
      <button type="button" className={BTN_MAIN} onClick={() => void askUser({ title: "자료 1개를 휴지통으로 옮길까요?", more: "휴지통에서 되돌릴 수 있어요.", no: "취소", yes: "옮기기", danger: true })}>
        창 열기
      </button>
      <DoneAskHost />
    </>
  ),
};
export const 결과_알림: Story = {
  render: () => (
    <>
      <button type="button" className={BTN_SUB} onClick={() => showUndo("자료 3개를 복사했어요", () => {})}>
        알림 띄우기
      </button>
      <UndoHost />
    </>
  ),
};
export const 메모_목록: Story = { render: () => <div style={{ maxWidth: 280, fontSize: 14 }}><NoteText text={"로고는 딥그린만\n- 라벨 2종, 원두 봉투\n- 메뉴판은 종이 질감으로"} /></div> };
