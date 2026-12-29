import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import FieldError from "@/components/FieldError";
import LenHint from "@/components/LenHint";
import { NewProjectDialog } from "@/components/NewProject";
import { FIELD, INPUT, TEXTAREA } from "@/components/ui";

const meta: Meta = { title: "부품/입력칸", parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const Row = ({ name, cls = "", ...rest }: { name: string; cls?: string } & React.InputHTMLAttributes<HTMLInputElement>) => (
  <label style={{ display: "grid", gridTemplateColumns: "80px 200px", alignItems: "center", gap: 16, fontSize: 14 }}>
    {name}
    <input {...rest} className={`${FIELD} ${cls}`} />
  </label>
);
const Big = ({ name, id, hint, ...rest }: { name: string; id: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) => (
  <div>
    <label htmlFor={id} style={{ display: "block", marginBottom: 8, fontSize: 14, fontWeight: 500 }}>{name}</label>
    <input id={id} aria-describedby={hint ? `${id}-h` : undefined} {...rest} className={`${INPUT} ${rest.className ?? ""}`} />
    {hint && <p id={`${id}-h`} className={rest["aria-invalid"] ? "text-error" : "text-secondary"} style={{ marginTop: 4, fontSize: 13 }}>{hint}</p>}
  </div>
);
/** 화면과 창에서 쓰는 기본 입력칸 (ui.ts의 INPUT · TEXTAREA) */
export const 기본_입력칸: Story = {
  parameters: { pseudo: { focusVisible: ".s-focus", focus: ".s-focus" } },
  render: () => (
    <div style={{ display: "grid", gap: 24, maxWidth: 400 }}>
      <Big id="i1" name="빈 칸" placeholder="예: 브랜드 리뉴얼" />
      <Big id="i2" name="초점" defaultValue="모루 커피" className="s-focus" />
      <Big id="i3" name="오류" defaultValue="모루 커피" aria-invalid hint="같은 이름의 프로젝트가 있어요. 다른 이름을 적어 주세요." />
      <Big id="i4" name="읽기만" defaultValue="바닷빛 문화축제" readOnly hint="예시는 이름을 바꿀 수 없어요" />
      <Big id="i5" name="비활성" defaultValue="모루 커피" disabled />
      <div>
        <label htmlFor="i6" style={{ display: "block", marginBottom: 8, fontSize: 14, fontWeight: 500 }}>긴 글</label>
        <textarea id="i6" rows={3} className={TEXTAREA} placeholder="나중에 찾을 때 기억날 말을 적어 두세요" />
      </div>
    </div>
  ),
};

/** 도구 막대와 떠 있는 칸 안의 작은 입력칸 (ui.ts의 FIELD) */
export const 작은_입력칸: Story = {
  parameters: { pseudo: { focusVisible: ".s-focus", focus: ".s-focus" } },
  render: () => (
    <div style={{ display: "grid", gap: 16 }}>
      <Row name="빈 칸" placeholder="색 이름" />
      <Row name="쓴 뒤" defaultValue="딥그린" />
      <Row name="초점" defaultValue="딥그린" cls="s-focus" />
      <Row name="읽기만" defaultValue="딥그린" readOnly />
      <Row name="비활성" defaultValue="딥그린" disabled />
    </div>
  ),
};

function Len() {
  const [v, setV] = useState("모루 커피 로스터리 브랜드 리뉴얼 제안서 최종 정리본과 견적");
  return (
    <div style={{ maxWidth: 360 }}>
      <label htmlFor="len" style={{ display: "block", marginBottom: 8, fontSize: 14 }}>프로젝트 이름</label>
      <input id="len" value={v} maxLength={40} onChange={(e) => setV(e.target.value)} className={`${FIELD} w-full`} />
      <LenHint value={v} kind="title" />
    </div>
  );
}
export const 글자수_안내: Story = { render: () => <Len /> };

/** 앱의 실제 [새 프로젝트 만들기] 창. 여기서 만들면 스토리북 주소에만 저장되고, 리픽 자료는 건드리지 않아요 */
export const 실제_창: Story = { parameters: { layout: "fullscreen", docs: { story: { inline: false, height: "560px" } } }, render: () => <NewProjectDialog onClose={() => {}} /> };
/** 칸 아래 오류 한 줄 (D384): 무엇이 잘못됐는지 바로 아래에 */
export const 칸_오류: Story = { render: () => <FieldError id="e1" text="종료일은 시작일과 같거나 뒤여야 해요" /> };
