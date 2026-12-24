// 🎞️ 필름통에 담기는 움직임 (2026-12-24 사용자: "하나를 누르면 일직선으로 왼쪽 정렬 → 필름통 생성 → 안에 들어가는 것까지")
// 1) 누른 카드에서 그 예시 자료 사진이 나와 한 줄로 (필름 띠)  2) 왼쪽 끝에 필름통이 생겨요  3) 띠가 필름통 안으로 감겨 들어가요
// 약 2초 · 화면 위에 잠깐 겹쳐 그렸다 지워요 (실제 화면은 그대로) · 움직임 줄이기를 켠 사람에게는 안 써요

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const reduceMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export async function rollIn(from: DOMRect, imgs: string[], name: string, color: string): Promise<void> {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const phone = vw < 640;
  const n = Math.max(1, Math.min(phone ? 3 : 6, imgs.length));
  const fh = phone ? 64 : 104; // 사진 칸 높이
  const fw = Math.round(fh * 1.3);
  const gap = 8;
  const canW = phone ? 44 : 150;
  const canH = fh + 36;
  const stripW = n * (fw + gap) + gap;
  const total = canW + stripW;
  const left = Math.max(12, Math.round((vw - total) / 2));
  const top = Math.round(vh / 2 - canH / 2);

  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:fixed;inset:0;z-index:250;pointer-events:none;background:rgb(255 255 255 / 0)";
  document.body.appendChild(layer);
  const fade = layer.animate([{ background: "rgb(255 255 255 / 0)" }, { background: "rgb(255 255 255 / 0.85)" }], { duration: 300, fill: "forwards" });

  // 필름 띠 (연회색 · 위아래 흰 구멍)
  const strip = document.createElement("div");
  strip.style.cssText = `position:absolute;left:${left + canW - 6}px;top:${top}px;width:${stripW + 6}px;height:${canH}px;border-radius:0 10px 10px 0;background:#e7e7e7;opacity:0;` +
    "background-image:radial-gradient(circle,#fff 2.2px,transparent 2.6px),radial-gradient(circle,#fff 2.2px,transparent 2.6px);" +
    "background-size:14px 14px;background-repeat:repeat-x;background-position:4px 4px,4px calc(100% - 4px)";
  layer.appendChild(strip);

  // 필름통 (프로젝트 이름표)
  const can = document.createElement("div");
  can.style.cssText = `position:absolute;left:${left}px;top:${top}px;width:${canW}px;height:${canH}px;border-radius:12px;background:${color};color:#fff;` +
    `display:flex;align-items:center;justify-content:center;padding:6px;font:600 ${phone ? 11 : 14}px/1.25 inherit;text-align:center;opacity:0;box-shadow:0 6px 18px rgb(0 0 0 / .18);` +
    (phone ? "writing-mode:vertical-rl;letter-spacing:.08em;" : "");
  can.textContent = name;
  layer.appendChild(can);

  // 사진 칸: 누른 카드 자리에서 출발
  const frames = imgs.slice(0, n).map((src, i) => {
    const im = document.createElement("img");
    im.src = src;
    im.alt = "";
    const x = left + canW + gap + i * (fw + gap);
    const y = top + (canH - fh) / 2;
    im.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${fw}px;height:${fh}px;object-fit:cover;border-radius:6px;background:#f2f2f2;`;
    const dx = from.left + from.width / 2 - (x + fw / 2);
    const dy = from.top + from.height / 2 - (y + fh / 2);
    im.animate(
      [
        { transform: `translate(${dx}px,${dy}px) scale(.35)`, opacity: 0 },
        { transform: `translate(${dx}px,${dy}px) scale(.5)`, opacity: 1, offset: 0.15 },
        { transform: "translate(0,0) scale(1)", opacity: 1 },
      ],
      { duration: 650, delay: i * 60, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" },
    );
    layer.appendChild(im);
    return { im, x };
  });

  await wait(450);
  strip.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, fill: "forwards" });
  can.animate([{ opacity: 0, transform: "scale(.85)" }, { opacity: 1, transform: "scale(1)" }], { duration: 300, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
  await wait(650 + n * 60);

  // 감겨 들어가기: 띠와 사진이 필름통 쪽으로 밀려 들어가며 사라져요
  const into = 760;
  frames.forEach(({ im, x }, i) => {
    const d = x - (left + canW / 2 - fw / 2);
    im.animate([{ transform: "translateX(0) scale(1)", opacity: 1 }, { transform: `translateX(${-d}px) scale(.4)`, opacity: 0 }], {
      duration: into,
      delay: i * 40,
      easing: "cubic-bezier(.55,0,.4,1)",
      fill: "forwards",
    });
  });
  strip.animate([{ clipPath: "inset(0 0 0 0)" }, { clipPath: "inset(0 100% 0 0)" }], { duration: into + n * 40, easing: "cubic-bezier(.55,0,.4,1)", fill: "forwards" });
  await wait(into + n * 40);
  can.animate([{ transform: "scale(1)" }, { transform: "scale(1.06)" }, { transform: "scale(1)" }], { duration: 300 });
  await wait(380);
  fade.reverse();
  can.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" });
  await wait(320);
  layer.remove();
}
