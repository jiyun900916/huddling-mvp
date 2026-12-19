"use client";
// 📐 같은 주소를 폰 · 태블릿 · PC 크기로 나란히 띄워요 (D222)
// 세 화면은 같은 브라우저 저장소를 써서 자료도 같아요. 코드를 고치면 세 화면이 함께 바뀌어요.
import { useState } from "react";

const DEVICES = [
  { name: "폰", w: 375, h: 812 },
  { name: "태블릿", w: 768, h: 1024 },
  { name: "PC", w: 1280, h: 800 },
];

export default function Sizes() {
  const [path, setPath] = useState("/");
  const [draft, setDraft] = useState("/");
  const [zoom, setZoom] = useState(0.5);
  const [key, setKey] = useState(0); // 바뀌면 세 화면을 새로 불러와요

  return (
    <div id="sizes" className="fixed inset-0 z-[2147483647] flex flex-col bg-neutral-100 text-neutral-900">
      <form
        className="flex flex-wrap items-center gap-2 border-b border-neutral-200 bg-white px-4 py-2.5 text-sm"
        onSubmit={(e) => {
          e.preventDefault();
          setPath(draft.startsWith("/") ? draft : `/${draft}`);
          setKey((k) => k + 1);
        }}
      >
        <b className="mr-2">크기 나란히 보기</b>
        <label className="flex items-center gap-1.5">
          주소
          <input value={draft} onChange={(e) => setDraft(e.target.value)} className="w-56 rounded-lg border border-neutral-200 px-2.5 py-1.5" />
        </label>
        <button className="rounded-lg bg-neutral-900 px-3 py-1.5 text-white">열기</button>
        <button type="button" onClick={() => setKey((k) => k + 1)} className="rounded-lg border border-neutral-200 px-3 py-1.5 hover:border-neutral-400">
          모두 새로고침
        </button>
        <label className="ml-auto flex items-center gap-2 text-neutral-600">
          크게 · 작게
          <input type="range" min={0.1} max={1} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
          <span className="w-10 tabular-nums">{Math.round(zoom * 100)}%</span>
        </label>
      </form>
      <div className="flex min-h-0 flex-1 items-start gap-6 overflow-auto p-4">
        {DEVICES.map((d) => (
          <div key={d.name} className="shrink-0">
            <p className="mb-1.5 text-xs text-neutral-600">
              {d.name} · {d.w} × {d.h}
            </p>
            <div className="overflow-hidden rounded-lg bg-white shadow ring-1 ring-neutral-200" style={{ width: d.w * zoom, height: d.h * zoom }}>
              <iframe
                key={key}
                title={`${d.name} 화면`}
                src={path}
                style={{ width: d.w, height: d.h, transform: `scale(${zoom})`, transformOrigin: "0 0", border: 0 }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
