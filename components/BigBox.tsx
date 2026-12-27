"use client";

// 홈 검색창 (D26 → D128): [찾을 곳 ▾] 기억나는 말로 찾기. 찾기만 해요.
// 자료 넣기는 AddWays, 화면 어디서나 되는 Ctrl/⌘+V · 끌어다 놓기 · `/`는 HomeScreen이 받아요.

import { useRef, useState } from "react";
import Icon from "./Icon";
import { ToolArrow } from "./ToolSelect";
import type { Drawer } from "@/lib/types";
import { scopeName } from "./StatusFilter";
import { toPickableUrl } from "@/lib/url";
import { chip } from "./ui";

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
  recent = [],
  ideas = [],
  onDrop,
}: {
  recent?: string[]; // 최근 검색어
  ideas?: string[]; // 추천 검색어 (내 자료에 자주 나오는 말)
  onDrop?: (q?: string) => void; // 최근 검색어 지우기 (말을 안 주면 모두)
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
  // 🕘 검색창을 누르면 최근 · 추천 검색어가 펼쳐져요 (2026-12-27 사용자: 네이버처럼. 인기 검색어는 없이)
  const [open, setOpen] = useState(false);
  const show = open && !query.trim() && recent.length + ideas.length > 0;
  const pick = (w: string) => {
    onQuery(w);
    onDig(w);
    setOpen(false);
  };

  return (
    <div
      className="relative w-full max-w-2xl"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (!show) return;
        if (e.key === "Escape") {
          e.preventDefault();
          inputRef.current?.focus();
          setOpen(false);
        } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          const list = [inputRef.current!, ...e.currentTarget.querySelectorAll<HTMLElement>("[data-word]")];
          const now = list.indexOf(document.activeElement as HTMLElement);
          if (now < 0) return;
          e.preventDefault();
          list[(now + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length].focus();
        }
      }}
    >
    <div data-bigbox className="flex h-14 w-full items-center gap-1 rounded-full border border-control bg-white px-2 shadow-sm transition focus-within:border-selected focus-within:shadow-md">
      {drawers.length > 0 && (
        <>
          <label className="relative flex h-10 max-w-[40%] shrink-0 items-center gap-1.5 overflow-hidden rounded-full pl-3 pr-2.5 text-sm font-medium text-secondary hover:bg-hover has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-focus">
            <span aria-hidden className="truncate">
              {where}
            </span>
            <ToolArrow />
            <select
              aria-label="찾을 곳"
              value={scope}
              onChange={(e) => onScope(e.target.value)}
              className="roomy-select absolute inset-0 h-full w-full cursor-pointer appearance-none text-base text-primary opacity-0"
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
          <span aria-hidden className="h-6 w-px shrink-0 bg-gray-200" />
        </>
      )}
      <input
        ref={inputRef}
        value={query}
        onChange={(e) => {
          setOpen(true);
          onQuery(e.target.value);
        }}
        onClick={() => setOpen(true)}
        onFocus={(e) => {
          setOpen(true);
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
        className="min-w-0 flex-1 text-ellipsis bg-transparent px-3 text-base outline-none placeholder:text-tertiary"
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
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface ring-1 ring-inset ring-default text-sm text-secondary hover:bg-hover hover:text-primary"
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
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-xl text-secondary hover:bg-hover"
      >
        <Icon name="search" />
      </button>
    </div>
      {show && (
        // 누를 때 검색창의 초점을 뺏지 않아요 (폰 자판이 닫히며 칸이 사라지지 않게)
        <div data-words role="group" aria-label="검색어 고르기" onMouseDown={(e) => e.preventDefault()} className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-3xl border border-default bg-surface py-3 text-left shadow-lg">
          {recent.length > 0 && (
            <>
              <div className="flex items-center justify-between pl-5 pr-2">
                <p id="recent-words" className="text-sm font-semibold text-primary">최근 검색어</p>
                <button type="button" onClick={() => { onDrop?.(); inputRef.current?.focus(); }} className="min-h-11 rounded-lg px-3 text-sm text-secondary outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus">전체 삭제</button>
              </div>
              <ul aria-labelledby="recent-words">
                {recent.map((w) => (
                  <li key={w} className="flex items-center pr-2 hover:bg-chip-hover">
                    <button data-word type="button" onClick={() => pick(w)} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 pl-5 text-left text-body text-primary outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus">
                      <span aria-hidden className="text-lg text-tertiary"><Icon name="clock" /></span>
                      <span className="truncate">{w}</span>
                    </button>
                    <button type="button" aria-label={`최근 검색어 ‘${w}’ 삭제`} title="삭제" onClick={() => { onDrop?.(w); inputRef.current?.focus(); }} className="grid size-11 shrink-0 place-items-center rounded-full text-sm text-tertiary outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus"><Icon name="close" /></button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {recent.length > 0 && ideas.length > 0 && <hr className="mx-5 my-3 border-subtle" />}
          {ideas.length > 0 && (
            <div className="px-5 pb-2">
              <p id="idea-words" className="pt-1 text-sm font-semibold text-primary">추천 검색어</p>
              <div role="group" aria-labelledby="idea-words" className="mt-2 flex flex-wrap gap-2">
                {ideas.map((w) => <button key={w} data-word type="button" onClick={() => pick(w)} className={`${chip(false)} !min-h-11 !px-4`}>{w}</button>)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
