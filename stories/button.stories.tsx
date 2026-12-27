import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import Icon from "@/components/Icon";
import { BTN_DANGER, BTN_MAIN, BTN_MAIN_LG, BTN_MAIN_SM, BTN_SUB, BTN_SUB_LG, BTN_SUB_SM, BTN_TEXT, BTN_TEXT_SM, ICON_BTN } from "@/components/ui";

const KINDS = { "핵심": BTN_MAIN, "보조": BTN_SUB, "글자만": BTN_TEXT, "삭제": BTN_DANGER, "큰 핵심": BTN_MAIN_LG, "큰 보조": BTN_SUB_LG, "작은 핵심": BTN_MAIN_SM, "작은 보조": BTN_SUB_SM, "작은 글자만": BTN_TEXT_SM } as const;
type Args = { 글: string; 종류: keyof typeof KINDS; 비활성: boolean; 아이콘: boolean };

const meta: Meta<Args> = {
  title: "부품/버튼",
  args: { 글: "추가하기", 종류: "핵심", 비활성: false, 아이콘: true },
  argTypes: { 종류: { control: "select", options: Object.keys(KINDS) } },
  render: (a) => (
    <button type="button" disabled={a.비활성} className={KINDS[a.종류]}>
      {a.아이콘 && <Icon name="plus" />} {a.글}
    </button>
  ),
};
export default meta;
type Story = StoryObj<Args>;

export const 만져보기: Story = {};

const STATES = ["기본", "올림", "누름", "초점", "비활성"] as const;
/** 올림 · 누름 · 초점은 마우스 없이도 보이게 멈춰 둔 모습이에요 */
export const 상태별: Story = {
  parameters: { controls: { disable: true }, pseudo: { hover: ".s-올림", active: ".s-누름", focusVisible: ".s-초점", focus: ".s-초점" } },
  render: () => (
    <div style={{ overflowX: "auto" }} tabIndex={0} role="region" aria-label="버튼 상태표">
      <table style={{ borderCollapse: "separate", borderSpacing: "16px 12px", fontSize: 14, textAlign: "left" }}>
        <thead>
          <tr>{["종류", ...STATES].map((s) => <th key={s} scope="col" style={{ fontWeight: 500 }}>{s}</th>)}</tr>
        </thead>
        <tbody>
          {Object.entries({ ...KINDS, "아이콘만": ICON_BTN }).map(([name, cls]) => (
            <tr key={name}>
              <th scope="row" style={{ fontWeight: 500, whiteSpace: "nowrap" }}>{name}</th>
              {STATES.map((s) => (
                <td key={s}>
                  <button type="button" disabled={s === "비활성"} aria-label={cls === ICON_BTN ? `지우기 ${s}` : undefined} className={`${cls} s-${s}`}>
                    {cls === ICON_BTN ? <Icon name="trash" /> : "저장하기"}
                  </button>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ),
};
