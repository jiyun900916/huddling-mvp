// 🙂 프로필 그림 (D351): 캐릭터 · 아이콘 · 사진
// 캐릭터는 리픽이 직접 그린 그림이에요 (밖에서 가져온 것 없음). 아이콘은 리픽 아이콘 묶음
import type { ReactNode } from "react";
import type { ProfilePicture, ProfileTone } from "@/lib/types";
import Icon, { type IconName } from "./Icon";

/** 바탕색과 그 위 아이콘 색. 값은 app/tokens.css */
export const TONES: Record<ProfileTone, { name: string; cls: string }> = {
  sky: { name: "하늘", cls: "bg-avatar-sky text-avatar-sky-ink" },
  violet: { name: "보라", cls: "bg-avatar-violet text-avatar-violet-ink" },
  peach: { name: "살구", cls: "bg-avatar-peach text-avatar-peach-ink" },
  lemon: { name: "노랑", cls: "bg-avatar-lemon text-avatar-lemon-ink" },
  mint: { name: "민트", cls: "bg-avatar-mint text-avatar-mint-ink" },
  pink: { name: "분홍", cls: "bg-avatar-pink text-avatar-pink-ink" },
  gray: { name: "회색", cls: "bg-avatar-gray text-avatar-gray-ink" },
};

export const FACES: Record<string, { name: string; tone: ProfileTone; art: ReactNode }> = {
  note: { name: "쪽지", tone: "sky", art: <><path d="M27 26q0-4 4-4h38q4 0 4 4v34L59 76H31q-4 0-4-4z" fill="var(--color-yellow-500)"/><path d="M73 60H63q-4 0-4 4v12z" fill="var(--color-yellow-700)"/><circle cx="40" cy="46" r="2.7" fill="var(--color-navy-900)"/><circle cx="58" cy="46" r="2.7" fill="var(--color-navy-900)"/><path d="M45 51q4 4.5 8 0" fill="none" stroke="var(--color-navy-900)" strokeWidth="2.2" strokeLinecap="round"/><ellipse cx="34" cy="52" rx="3.4" ry="2.2" fill="#FF8E7A" opacity="0.55"/><ellipse cx="64" cy="52" rx="3.4" ry="2.2" fill="#FF8E7A" opacity="0.55"/></> },
  pencil: { name: "연필", tone: "violet", art: <><g transform="rotate(12 50 50)"><path d="M36 38 50 14l14 24z" fill="#F6DDBB"/><path d="M45.4 22 50 14l4.6 8q-4.6 3-9.2 0z" fill="var(--color-navy-700)"/><path d="M36 38q3.5 4 7 0 3.5 4 7 0 3.5 4 7 0 3.5 4 7 0v36H36z" fill="var(--color-blue-400)"/><path d="M36 71h28v5H36z" fill="var(--color-gray-300)"/><path d="M36 76h28v4q0 6-6 6H42q-6 0-6-6z" fill="#FF9F8A"/><circle cx="43.7" cy="52" r="2.43" fill="var(--color-navy-900)"/><circle cx="56.3" cy="52" r="2.43" fill="var(--color-navy-900)"/><path d="M46.4 56.5q3.6 4.05 7.2 0" fill="none" stroke="var(--color-navy-900)" strokeWidth="1.98" strokeLinecap="round"/><ellipse cx="38.3" cy="57.4" rx="3.06" ry="1.98" fill="#FF8E7A" opacity="0.55"/><ellipse cx="61.7" cy="57.4" rx="3.06" ry="1.98" fill="#FF8E7A" opacity="0.55"/></g></> },
  coffee: { name: "커피", tone: "peach", art: <><path d="M30 34h40l-4.5 40q-0.6 5-5.6 5H40q-5 0-5.6-5z" fill="#fff"/><path d="M32 50h36l-2 17H34z" fill="#C98A5A"/><path d="M27 27q0-3 3-3h40q3 0 3 3v7H27z" fill="var(--color-navy-700)"/><path d="M33 18h34l2 6H31z" fill="var(--color-gray-700)"/><circle cx="42.8" cy="55" r="2.43" fill="var(--color-navy-900)"/><circle cx="57.2" cy="55" r="2.43" fill="var(--color-navy-900)"/><path d="M46.4 59.5q3.6 4.05 7.2 0" fill="none" stroke="var(--color-navy-900)" strokeWidth="1.98" strokeLinecap="round"/><ellipse cx="37.4" cy="60.4" rx="3.06" ry="1.98" fill="#FF8E7A" opacity="0.55"/><ellipse cx="62.6" cy="60.4" rx="3.06" ry="1.98" fill="#FF8E7A" opacity="0.55"/></> },
  folder: { name: "폴더", tone: "lemon", art: <><path d="M22 32q0-5 5-5h14l6 7h26q5 0 5 5v32q0 5-5 5H27q-5 0-5-5z" fill="var(--color-blue-500)"/><path d="M31 31h38v16H31z" fill="#fff"/><path d="M22 44q0-4 4-4h48q4 0 4 4v27q0 5-5 5H27q-5 0-5-5z" fill="var(--color-blue-400)"/><circle cx="40" cy="55" r="2.7" fill="var(--color-navy-900)"/><circle cx="60" cy="55" r="2.7" fill="var(--color-navy-900)"/><path d="M45 60q2.5 4 5 0q2.5 4 5 0" fill="none" stroke="var(--color-navy-900)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><ellipse cx="34" cy="61" rx="3.4" ry="2.2" fill="#FF8E7A" opacity="0.55"/><ellipse cx="66" cy="61" rx="3.4" ry="2.2" fill="#FF8E7A" opacity="0.55"/></> },
  film: { name: "필름통", tone: "mint", art: <><path d="M44 16h12v8H44z" fill="var(--color-gray-700)"/><path d="M29 24q0-3 3-3h36q3 0 3 3v5H29z" fill="var(--color-navy-700)"/><path d="M32 29h36v43H32z" fill="#F57C4A"/><path d="M29 72h42v4q0 4-4 4H33q-4 0-4-4z" fill="var(--color-navy-700)"/><path d="M68 38h15v30H68z" fill="#5B4A44"/><path d="M71 41h3v3h-3zM77 41h3v3h-3zM71 62h3v3h-3zM77 62h3v3h-3z" fill="#fff"/><circle cx="42.4" cy="47" r="2.56" fill="var(--color-navy-900)"/><circle cx="57.6" cy="47" r="2.56" fill="var(--color-navy-900)"/><ellipse cx="50" cy="53.65" rx="2.28" ry="2.85" fill="var(--color-navy-900)"/><ellipse cx="36.7" cy="52.7" rx="3.23" ry="2.09" fill="#FF8E7A" opacity="0.55"/><ellipse cx="63.3" cy="52.7" rx="3.23" ry="2.09" fill="#FF8E7A" opacity="0.55"/></> },
  sprout: { name: "새싹", tone: "sky", art: <><path d="M50 48V33" stroke="#2E9E6B" strokeWidth="4" strokeLinecap="round"/><path d="M50 35Q48 19 29 20q1 17 21 15z" fill="#4CC38A"/><path d="M50 31q2-14 19-14 0 15-19 14z" fill="#2E9E6B"/><path d="M29 46h42q3 0 3 3v5H26v-5q0-3 3-3z" fill="#D9793F"/><path d="M30 54h40l-4 23q-0.6 4-4.6 4H38.6q-4 0-4.6-4z" fill="#F29A63"/><circle cx="42.8" cy="62" r="2.43" fill="var(--color-navy-900)"/><circle cx="57.2" cy="62" r="2.43" fill="var(--color-navy-900)"/><path d="M46.4 66.5q3.6 4.05 7.2 0" fill="none" stroke="var(--color-navy-900)" strokeWidth="1.98" strokeLinecap="round"/><ellipse cx="37.4" cy="67.4" rx="3.06" ry="1.98" fill="#FF8E7A" opacity="0.55"/><ellipse cx="62.6" cy="67.4" rx="3.06" ry="1.98" fill="#FF8E7A" opacity="0.55"/></> },
  eraser: { name: "지우개", tone: "pink", art: <><g transform="rotate(-10 50 50)"><rect x="29" y="24" width="42" height="54" rx="9" fill="#fff"/><path d="M29 48h42v21q0 9-9 9H38q-9 0-9-9z" fill="var(--color-brand-700)"/><path d="M29 48h42v4H29z" fill="var(--color-brand-500)"/><circle cx="42.8" cy="34" r="2.43" fill="var(--color-navy-900)"/><circle cx="57.2" cy="34" r="2.43" fill="var(--color-navy-900)"/><path d="M47.3 40.3h5.4" stroke="var(--color-navy-900)" strokeWidth="1.98" strokeLinecap="round"/><ellipse cx="37.4" cy="39.4" rx="3.06" ry="1.98" fill="#FF8E7A" opacity="0.55"/><ellipse cx="62.6" cy="39.4" rx="3.06" ry="1.98" fill="#FF8E7A" opacity="0.55"/></g></> },
  paint: { name: "물감", tone: "violet", art: <><path d="M50 16q24 27 24 43a24 24 0 0 1-48 0q0-16 24-43z" fill="#F58BB6"/><path d="M36 56q1-9 6-16" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.7"/><circle cx="42" cy="58" r="2.7" fill="var(--color-navy-900)"/><circle cx="60" cy="58" r="2.7" fill="var(--color-navy-900)"/><path d="M47 63q4 4.5 8 0" fill="none" stroke="var(--color-navy-900)" strokeWidth="2.2" strokeLinecap="round"/><ellipse cx="36" cy="64" rx="3.4" ry="2.2" fill="#FF8E7A" opacity="0.55"/><ellipse cx="66" cy="64" rx="3.4" ry="2.2" fill="#FF8E7A" opacity="0.55"/></> },
};
export const PIC_ICONS: Record<string, { name: string; icon: IconName }> = {
  palette: { name: "팔레트", icon: "palette" }, camera: { name: "카메라", icon: "camera" }, bulb: { name: "전구", icon: "bulb" }, image: { name: "사진", icon: "image" },
  parts: { name: "도형", icon: "parts" }, text: { name: "글자", icon: "text" }, wand: { name: "마술봉", icon: "wand" }, gift: { name: "선물", icon: "gift" },
};
// 앱의 camera 아이콘은 "화면 캡처" 모양이라, 여기서는 진짜 카메라로 그려요
const CAMERA = <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round"><path d="M3 7h4.5L9.5 4.5h5L16.5 7H21v12.5H3zM12 9a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" /></svg>;
export const DEFAULT_PIC: ProfilePicture = { kind: "face", id: "note", tone: "sky" };

/** 동그란 프로필 그림. size는 px. 이름은 옆 글자가 알려 줘서 그림은 꾸밈으로 둬요 */
export default function ProfilePic({ pic = DEFAULT_PIC, size = 40 }: { pic?: ProfilePicture; size?: number }) {
  const box = "grid shrink-0 place-items-center overflow-hidden rounded-full";
  // eslint-disable-next-line @next/next/no-img-element
  if (pic.kind === "photo") return <img data-pic="photo" src={pic.src} alt="" width={size} height={size} className={`${box} object-cover`} style={{ width: size, height: size }} />;
  const face = pic.kind === "face" ? (FACES[pic.id] ?? FACES.note) : null;
  const tone = TONES[pic.tone] ?? TONES.sky;
  return (
    <span data-pic={`${pic.kind}-${pic.id}-${pic.tone}`} aria-hidden="true" className={`${box} ${tone.cls}`} style={{ width: size, height: size, fontSize: size * 0.5 }}>
      {face ? <svg viewBox="0 0 100 100" width={size} height={size}>{face.art}</svg> : pic.id === "camera" ? CAMERA : <Icon name={(PIC_ICONS[pic.id] ?? PIC_ICONS.palette).icon} />}
    </span>
  );
}
