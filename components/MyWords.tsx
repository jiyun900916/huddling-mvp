"use client";

// 📖 내 사전 (decisions D210): 리픽이 모르는 말을 아는 말과 이어 둬요 (브로셔 = 리플렛)
// 홈 검색 결과 위에 한 줄. 이어 둔 말은 바로 검색에 쓰여요 (비슷한 말처럼 '넓혀 찾은 자료'에 나와요)

import { useEffect, useState } from "react";
import Icon from "./Icon";
import { getMyWords, saveMyWords } from "@/lib/store";
import { builtInWords, setMyWords } from "@/lib/similar";

const norm = (s: string) => s.trim().toLowerCase();

/** 처음 한 번 불러와 검색에 붙여요. 바뀌면 onChange (검색을 다시 해요) */
export function useMyWords(): [string[][], (g: string[][]) => void] {
  const [groups, setGroups] = useState<string[][]>([]);
  useEffect(() => {
    let alive = true;
    getMyWords()
      .then((g) => {
        if (!alive) return;
        setMyWords(g);
        setGroups(g);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const change = (g: string[][]) => {
    setMyWords(g);
    setGroups(g);
    void saveMyWords(g);
  };
  return [groups, change];
}

/** 같은 말을 넣어요: 이미 묶음이 있으면 거기에, 다른 묶음에 든 말이면 두 묶음을 합쳐요 */
export function addSame(groups: string[][], word: string, same: string): string[][] {
  const words = [word, ...same.split(/[,·\s]+/)].map((w) => w.trim()).filter(Boolean);
  const touch = groups.filter((g) => g.some((w) => words.some((x) => norm(x) === norm(w))));
  const merged = [...new Set([...touch.flat(), ...words].map((w) => w.trim()))];
  const uniq = merged.filter((w, i) => merged.findIndex((x) => norm(x) === norm(w)) === i);
  return [...groups.filter((g) => !touch.includes(g)), uniq];
}

/** 묶음에서 낱말 하나 빼기 (하나만 남으면 묶음도 없어져요) */
export function dropSame(groups: string[][], word: string, drop: string): string[][] {
  return groups
    .map((g) => (g.some((w) => norm(w) === norm(word)) ? g.filter((w) => norm(w) !== norm(drop)) : g))
    .filter((g) => g.length > 1);
}

export default function MyWordsLine({ query, groups, onChange, none }: { query: string; groups: string[][]; onChange: (g: string[][]) => void; none?: boolean }) {
  const word = query.trim();
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [list, setList] = useState(false);
  // 한 낱말일 때만 (여러 낱말 · 초성은 어느 말에 이을지 애매해요)
  if (!word || /\s/.test(word) || /^[ㄱ-ㅎ]+$/.test(word)) return null;
  const mine = (groups.find((g) => g.some((w) => norm(w) === norm(word))) ?? []).filter((w) => norm(w) !== norm(word));
  const known = builtInWords(word).slice(0, 4);
  const save = () => {
    if (!text.trim()) return;
    onChange(addSame(groups, word, text));
    setText("");
    setAdding(false);
  };
  const chip = "inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-xs";
  return (
    <div className={`flex w-full flex-col gap-2 rounded-xl bg-neutral-50 px-3 py-2 text-sm ${none ? "max-w-md" : ""}`} role="group" aria-label="검색어 관리">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 font-medium text-neutral-700">
          <Icon name="tag" /> 검색어 관리
        </span>
        {mine.length > 0 ? (
          <>
            <span className="text-neutral-500">‘{word}’ =</span>
            {mine.map((w) => (
              <span key={w} className={`${chip} border-neutral-300 bg-white text-neutral-800`}>
                {w}
                <button type="button" aria-label={`‘${w}’ 빼기`} title="비슷한 검색어에서 빼기" onClick={() => onChange(dropSame(groups, word, w))} className="text-neutral-500 hover:text-neutral-800">
                  ×
                </button>
              </span>
            ))}
          </>
        ) : (
          <span className="text-neutral-500">
            {none ? `‘${word}’를 다른 말로도 부르나요? 아는 말과 이어 두면 다음부터 같이 찾아요` : `비슷한 검색어를 등록하면 ‘${word}’와 같이 찾아요`}
          </span>
        )}
        {!adding && (
          <button type="button" onClick={() => setAdding(true)} className={`${chip} border-dashed border-neutral-400 text-neutral-700 hover:border-neutral-800`}>
            ＋ 비슷한 검색어
          </button>
        )}
        {groups.length > 0 && (
          <button type="button" aria-expanded={list} onClick={() => setList(!list)} className="ml-auto text-xs text-neutral-500 underline-offset-2 hover:underline">
            검색어 관리 {groups.length}묶음 {list ? "접기" : "보기"}
          </button>
        )}
      </div>
      {known.length > 0 && mine.length === 0 && !adding && <p className="text-xs text-neutral-500">기본으로 아는 말: {known.join(" · ")}</p>}
      {adding && (
        <form
          className="flex flex-wrap items-center gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <span className="text-neutral-600">‘{word}’ =</span>
          <input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setAdding(false)}
            placeholder="예: 리플렛 (여러 개는 쉼표로)"
            aria-label={`‘${word}’와 비슷한 검색어`}
            className="h-8 min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-2.5 text-sm outline-none focus:border-neutral-700"
          />
          <button type="submit" disabled={!text.trim()} className="h-8 rounded-lg bg-ink px-3 text-xs font-medium text-white hover:bg-ink-soft disabled:opacity-40">
            이어 두기
          </button>
          <button type="button" onClick={() => setAdding(false)} className="h-8 rounded-lg px-2 text-xs text-neutral-500 hover:bg-neutral-100">
            취소
          </button>
        </form>
      )}
      {list && (
        <ul className="flex flex-col gap-1 border-t border-neutral-200 pt-2 text-xs" aria-label="검색어 관리 목록">
          {groups.map((g) => (
            <li key={g.join("|")} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-neutral-700">{g.join(" = ")}</span>
              <button type="button" onClick={() => onChange(groups.filter((x) => x !== g))} className="shrink-0 rounded px-1.5 text-neutral-500 hover:bg-neutral-200 hover:text-neutral-800">
                삭제
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
