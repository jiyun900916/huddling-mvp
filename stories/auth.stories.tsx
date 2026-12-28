import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { AgreeList, EmailField, NO_AGREE, PasswordField, WayButtons } from "@/components/AuthParts";
import ProfilePic, { FACES, PIC_ICONS, TONES } from "@/components/ProfilePic";
import type { ProfileTone } from "@/lib/types";

const meta: Meta = { title: "부품/가입 · 로그인", parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const Email = ({ start = "", error }: { start?: string; error?: string }) => {
  const [v, setV] = useState(start), [kept, setKept] = useState("");
  return <EmailField value={v} onChange={setV} kept={kept} onKeep={setKept} error={error} />;
};
const Pass = ({ start = "", error, ok }: { start?: string; error?: string; ok?: string }) => {
  const [v, setV] = useState(start);
  return <PasswordField value={v} onChange={setV} error={error} ok={ok} hint="10자 이상, 영문과 숫자를 함께 써요." isNew />;
};
const Agreeing = ({ error }: { error?: string }) => {
  const [v, setV] = useState(NO_AGREE);
  return <AgreeList value={v} onChange={setV} error={error} />;
};

/** 가입 · 로그인 방법 셋. "지난번에 쓴 방법"은 로그인에서만 */
export const 방법_버튼: Story = { render: () => <div style={{ display: "grid", gap: 40, maxWidth: 360 }}><WayButtons verb="계속하기" onPick={() => {}} /><WayButtons verb="로그인" last="google" onPick={() => {}} /></div> };
/** 이메일: 기본 · 흔한 오타 묻기 · 오류 / 비밀번호: 기본 · 됨 · 오류 */
export const 적는_칸: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 24, maxWidth: 360 }}>
      <Email /><Email start="minji@gmial.com" /><Email start="minji@" error="주소를 끝까지 적었는지 확인해 주세요. 예: name@example.com" />
      <Pass /><Pass start="moru2026coffee" ok="쓸 수 있는 비밀번호예요." /><Pass start="moru" error="10자 이상, 영문과 숫자를 함께 써 주세요." />
    </div>
  ),
};
export const 동의_목록: Story = { render: () => <div style={{ display: "grid", gap: 32, maxWidth: 360 }}><Agreeing /><Agreeing error="필수 항목에 모두 동의하면 가입할 수 있어요." /></div> };
/** 프로필 그림: 직접 그린 캐릭터 8 · 아이콘 8 · 바탕색 7. 24 · 40 · 112px에서 써요 */
export const 프로필_그림: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 20 }}>
      {[112, 40, 24].map((size) => <div key={size} style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>{Object.entries(FACES).map(([id, f]) => <ProfilePic key={id} size={size} pic={{ kind: "face", id, tone: f.tone }} />)}</div>)}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>{Object.keys(PIC_ICONS).map((id, i) => <ProfilePic key={id} size={56} pic={{ kind: "icon", id, tone: (Object.keys(TONES) as ProfileTone[])[i % 7] }} />)}</div>
    </div>
  ),
};
