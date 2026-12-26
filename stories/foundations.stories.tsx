// 🎨 색 · 글자 · 여백 · 아이콘. 값을 여기 적지 않고 앱의 CSS와 아이콘 목록에서 읽어요 — 앱이 바뀌면 같이 바뀌어요
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import RepickIcon, { REPICK_PATHS, type RepickIconName } from "@/components/RepickIcon";

const meta: Meta = { title: "기초/색과 글자", parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

/** 앱 CSS에 실제로 들어 있는 변수 이름 (Tailwind는 쓰는 것만 넣어요) */
function useVars(prefix: string) {
  const [names, setNames] = useState<string[]>([]);
  useEffect(() => {
    const found = new Set<string>();
    const walk = (rules: CSSRuleList) => {
      for (const r of rules) {
        if (r instanceof CSSStyleRule && /:root|:host/.test(r.selectorText)) for (const p of r.style) if (p.startsWith(prefix) && !p.slice(prefix.length).includes("--")) found.add(p);
        if ("cssRules" in r) walk(r.cssRules as CSSRuleList);
      }
    };
    for (const s of document.styleSheets)
      try {
        walk(s.cssRules);
      } catch {} // 다른 주소의 CSS는 못 읽어요
    const id = requestAnimationFrame(() => setNames([...found]));
    return () => cancelAnimationFrame(id);
  }, [prefix]);
  return names;
}
/** 어떤 색 표기든(oklch · var · hex) 화면에 칠해지는 HEX로 */
function toHex(css: string) {
  const c = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!;
  c.fillStyle = css;
  c.fillRect(0, 0, 1, 1);
  return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3);
}
const light = (rgb: number[]) => {
  const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const grid = (min: number): CSSProperties => ({ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${min}px, 1fr))`, gap: 16, margin: 0, padding: 0, listStyle: "none" });
const Note = ({ children }: { children: ReactNode }) => <span style={{ display: "block", fontSize: 12, color: "#595959" }}>{children}</span>;

function Swatch({ name }: { name: string }) {
  const rgb = toHex(getComputedStyle(document.documentElement).getPropertyValue(name));
  const hex = "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
  const white = 1.05 / (light(rgb) + 0.05);
  return (
    <li>
      <span style={{ display: "block", height: 56, borderRadius: 8, background: `var(${name})`, boxShadow: "inset 0 0 0 1px rgb(0 0 0 / .12)" }} />
      <span style={{ display: "block", marginTop: 6, fontSize: 14, fontWeight: 500 }}>{name.replace("--color-", "")}</span>
      <Note>{hex}</Note>
      <Note>흰색과 {white.toFixed(2)} : 1 {white >= 4.5 ? "글자 가능" : white >= 3 ? "큰 글자, 경계만" : "글자 불가"}</Note>
    </li>
  );
}
function Colors() {
  const names = useVars("--color-");
  return <ul style={grid(150)}>{names.map((n) => <Swatch key={n} name={n} />)}</ul>;
}
export const 색: Story = { render: () => <Colors /> };

const SAMPLE = "모루 커피 리뉴얼, 로고 시안 13개와 A4 견적서 PDF";
function Fonts() {
  const names = useVars("--text-").filter((n) => !/color|shadow/.test(n));
  const css = typeof document === "undefined" ? null : getComputedStyle(document.documentElement);
  const px = (n: string) => parseFloat(css!.getPropertyValue(n)) * 16;
  return (
    <div>
      {names.sort((a, b) => px(b) - px(a)).map((n) => (
        <div key={n} style={{ padding: "12px 0", borderBottom: "1px solid #e5e5e5" }}>
          <Note>{n.slice(2)} · {px(n)}px</Note>
          <div style={{ fontSize: `var(${n})`, lineHeight: `var(${n}--line-height)`, overflowWrap: "anywhere" }}>{SAMPLE}</div>
        </div>
      ))}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 24, paddingTop: 16 }}>
        {[400, 500, 600, 700].map((w) => <span key={w} style={{ fontSize: 18, fontWeight: w }}>가나다 Aa 123 <Note>굵기 {w}</Note></span>)}
      </div>
    </div>
  );
}
export const 글자: Story = { render: () => <Fonts /> };

const GAPS = [4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96];
function Space() {
  const radii = useVars("--radius-");
  return (
    <div style={{ display: "grid", gap: 32 }}>
      <div>
        {GAPS.map((n) => (
          <div key={n} style={{ display: "flex", alignItems: "center", gap: 12, height: 28 }}>
            <span style={{ width: 48, fontSize: 14 }}>{n}px</span>
            <span style={{ width: n, height: 12, background: "#4B5563" }} />
          </div>
        ))}
      </div>
      <ul style={grid(120)}>
        {radii.map((n) => (
          <li key={n}>
            <span style={{ display: "block", height: 64, border: "1px solid #737373", borderRadius: `var(${n})` }} />
            <Note>{n.slice(2)} · {getComputedStyle(document.documentElement).getPropertyValue(n)}</Note>
          </li>
        ))}
      </ul>
    </div>
  );
}
export const 여백과_모서리: Story = { render: () => <Space /> };

export const 아이콘: Story = {
  argTypes: { size: { control: { type: "inline-radio" }, options: [16, 20, 24] } },
  args: { size: 20 },
  parameters: { controls: { disable: false } },
  render: ({ size }: { size?: number }) => (
    <ul style={grid(104)}>
      {(Object.keys(REPICK_PATHS) as RepickIconName[]).map((n) => (
        <li key={n} style={{ display: "grid", justifyItems: "center", gap: 6, padding: 8 }}>
          <RepickIcon name={n} size={size} />
          <Note>{n}</Note>
        </li>
      ))}
    </ul>
  ),
};
