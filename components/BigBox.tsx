"use client";

// 홈 검색창 (D26 → D128): [찾을 곳 ▾] 기억나는 말로 찾기. 찾기만 해요.
// 자료 넣기는 AddWays, 화면 어디서나 되는 Ctrl/⌘+V · 끌어다 놓기 · `/`는 HomeScreen이 받아요.

import { useRef } from "react";
import Icon from "./Icon";
import { ToolArrow } from "./ToolSelect";
import type { Drawer } from "@/lib/types";
import { scopeName } from "./StatusFilter";
import { toPickableUrl } from "@/lib/url";

export default function BigBox({
  query,
  onQuery,
  onClear,
  onDig,
  onUrl,
  drawers,
  scope,
  onScope,
  example,
}: {
  example?: boolean; // 대문 예시 검색어: 누르면 통째로 골라져서 바로 새로 쳐요 (사용성 평가 U-08)
  query: string;
  onQuery: (text: string) => void;
  onClear?: () => void; // ✕: 찾기를 끝내고 원래 목록으로 (D240 · 폰에는 Esc가 없어요)
  onDig: (text: string) => void; // Enter로 찾기를 마칠 때 (최근 디그에 남겨요)
  onUrl: (url: string) => void; // 주소를 쳐 넣고 Enter를 누르면 바로 담아요
  drawers: Drawer[];
  scope: string; // 찾을 곳: "all" 또는 프로젝트 id
  onScope: (id: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const where = scopeName(scope, drawers) ?? "전체";

  return (
    <div data-bigbox className="flex h-14 w-full max-w-2xl items-center gap-1 rounded-full border border-neutral-200 bg-white px-2 shadow-sm transition focus-within:border-neutral-900 focus-within:shadow-md">
      {drawers.length > 0 && (
        <>
          <label className="relative flex h-10 max-w-[40%] shrink-0 items-center gap-1.5 overflow-hidden rounded-full pl-3 pr-2.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-neutral-900">
            <span aria-hidden className="truncate">
              {where}
            </span>
            <ToolArrow />
            <select
              aria-label="찾을 곳"
              value={scope}
              onChange={(e) => onScope(e.target.value)}
              className="roomy-select absolute inset-0 h-full w-full cursor-pointer appearance-none text-base text-neutral-900 opacity-0"
            >
              <option value="all">전체</option>
              {/* 상태별로 보기는 프로젝트 목록의 상태 필터가 맡아요 (사용자) */}
              {drawers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <span aria-hidden className="h-6 w-px shrink-0 bg-neutral-200" />
        </>
      )}
      <input
        ref={inputRef}
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        onFocus={(e) => {
          if (!example) return;
          const el = e.currentTarget;
          el.select();
          el.dataset.picked = "1";
        }}
        onMouseUp={(e) => {
          // 누를 때 커서가 놓이며 고른 게 풀리지 않게 (한 번만)
          if (!e.currentTarget.dataset.picked) return;
          e.preventDefault();
          delete e.currentTarget.dataset.picked;
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            const url = toPickableUrl(query);
            if (url) {
              onQuery("");
              onUrl(url);
            } else if (query.trim()) onDig(query);
          }
          if (e.key === "Escape" && query) {
            e.preventDefault();
            if (onClear) onClear();
            else onQuery(""); // Esc = 찾기 지우고 원래 목록
          }
        }}
        aria-label={`${where}에서 찾기`}
        placeholder={`${where}에서 찾기`}
        className="min-w-0 flex-1 text-ellipsis bg-transparent px-3 text-base outline-none placeholder:text-neutral-400"
      />
      {query && (
        <button
          type="button"
          aria-label="검색어 삭제"
          title="검색어 삭제"
          onClick={() => {
            if (onClear) onClear();
            else onQuery("");
            inputRef.current?.focus();
          }}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-neutral-100 text-sm text-neutral-600 hover:bg-neutral-200 hover:text-neutral-900"
        >
          <Icon name="close" />
        </button>
      )}
      <button
        type="button"
        aria-label="찾기"
        title="찾기"
        onClick={() => {
          if (query.trim()) onDig(query);
          inputRef.current?.focus();
        }}
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-xl text-neutral-700 hover:bg-neutral-100"
      >
        <Icon name="search" />
      </button>
    </div>
  );
}
