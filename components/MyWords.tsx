"use client";

// 📖 내 사전 (decisions D210): 리픽이 모르는 말을 아는 말과 이어 둬요 (브로셔 = 리플렛)
// 홈 검색 결과 위에 한 줄. 이어 둔 말은 바로 검색에 쓰여요 (비슷한 말처럼 '넓혀 찾은 자료'에 나와요)

import { useEffect, useState } from "react";
import { BTN_MAIN, BTN_TEXT } from "./ui";
import Icon from "./Icon";
import { getMyWords, saveMyWords } from "@/lib/store";
import { NOT, builtInWords, setMyWords } from "@/lib/similar";
import { eul, ieyo, ro } from "./FixNote";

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
  // 다시 등록하면 전에 뺀 연결은 풀어요
  groups = groups.filter((g) => !(g[0] === NOT && words.some((x) => norm(x) === norm(g[1])) && words.some((x) => norm(x) === norm(g[2]))));
  const touch = groups.filter((g) => g[0] !== NOT && g.some((w) => words.some((x) => norm(x) === norm(w))));
  const merged = [...new Set([...touch.flat(), ...words].map((w) => w.trim()))];
  const uniq = merged.filter((w, i) => merged.findIndex((x) => norm(x) === norm(w)) === i);
  return [...groups.filter((g) => !touch.includes(g)), uniq];
}

/** 묶음에서 낱말 하나 빼기 (하나만 남으면 묶음도 없어져요) */
export function dropSame(groups: string[][], word: string, drop: string): string[][] {
  return groups
    .map((g) => (g[0] !== NOT && g.some((w) => norm(w) === norm(word)) ? g.filter((w) => norm(w) !== norm(drop)) : g))
    .filter((g) => g.length > 1);
}

/** ➖ 유사어 빼기 (D250): 내가 이어 둔 말이면 묶음에서 빼고, 기본 사전 말이면 "≠" 표시를 남겨요 */
export function blockSame(groups: string[][], word: string, drop: string): string[][] {
  const next = dropSame(groups, word, drop);
  return [...next, [NOT, word, drop]];
}

/**
 * 🔤 검색어 안내 한 칸 (D249 · 사용자 "검색하신 말과 비슷한 유사어는 … 추천검색어 … + 검색어 등록하기", 말투 B)
 * - 첫 줄: 유사어 중 내 자료에 가장 많이 나오는 말 → "‘리플렛’으로 검색할까요?"
 * - 둘째 줄: 추천검색어 (나머지 유사어 · 오타 교정 후보 중 결과가 있는 말, 네 개까지) · [+ 검색어 등록하기]
 * count(w) = 그 말로 찾으면 나오는 자료 수, also = 오타 교정 후보
 */
export default function MyWordsLine({
  query,
  groups,
  onChange,
  none,
  count,
  also,
  onPick,
}: {
  query: string;
  groups: string[][];
  onChange: (g: string[][]) => void;
  none?: boolean;
  count: (w: string) => number;
  also?: { word: string; n: number }[];
  onPick: (w: string) => void;
}) {
  const word = query.trim();
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [list, setList] = useState(false);
  const [editing, setEditing] = useState(false); // ➖ 빼기 모드
  // 한 낱말일 때만 (여러 낱말 · 초성은 어느 말에 이을지 애매해요)
  if (!word || /\s/.test(word) || /^[ㄱ-ㅎ]+$/.test(word)) return null;
  const mine = (groups.find((g) => g[0] !== NOT && g.some((w) => norm(w) === norm(word))) ?? []).filter((w) => norm(w) !== norm(word));
  const drop = (w: string) => onChange(blockSame(groups, word, w));
  // ➖ 단어 오른쪽 위 모서리 '−' (D250): 평소엔 안 보이고, PC는 마우스를 올리면 · 폰은 칸 오른쪽 위 [−]를 누르면 보여요
  const x = (w: string) => (
    <button
      type="button"
      aria-label={`‘${w}’ 유사어에서 빼기`}
      title="유사어에서 빼기"
      onClick={(e) => (e.stopPropagation(), drop(w))}
      className={`absolute -right-1.5 -top-1.5 z-10 h-4 w-4 items-center justify-center rounded-full bg-neutral-700 text-[11px] font-bold leading-none text-white after:absolute after:-inset-[14px] hover:bg-ink ${editing ? "flex pointer-fine:hidden" : "hidden"} pointer-fine:group-hover:flex pointer-fine:group-focus-within:flex`}
    >
      −
    </button>
  );
  // 유사어 (내가 등록한 말 먼저 · 기본 사전) 중 결과가 있는 말, 많이 나오는 순
  const seen = new Set([norm(word)]);
  const syn = [...mine, ...builtInWords(word)]
    .filter((w) => !seen.has(norm(w)) && seen.add(norm(w)))
    .slice(0, 12)
    .map((w) => ({ word: w, n: count(w) }))
    .filter((x) => x.n > 0)
    .sort((x, y) => y.n - x.n);
  const top = syn[0];
  const synSet = new Set(syn.map((s) => s.word));
  const xBtn = x;
  const picks = [...syn.slice(1), ...(also ?? []).filter((x) => !seen.has(norm(x.word)) && seen.add(norm(x.word)))].slice(0, 4);
  const save = () => {
    if (!text.trim()) return;
    onChange(addSame(groups, word, text));
    setText("");
    setAdding(false);
  };
  const chip = "relative inline-flex h-8 items-center gap-1 rounded-full border px-3 text-sm after:absolute after:inset-x-0 after:-inset-y-1.5 sm:after:hidden";
  const hit = "relative after:absolute after:inset-x-0 after:-inset-y-3 sm:after:hidden"; // 글자 버튼: 폰에서 누르는 영역만 44
  return (
    <div className={`flex w-full flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-4 text-sm ${none ? "max-w-md text-left" : ""}`} role="group" aria-label="검색어 관리">
      {(top || syn.length > 0) && (
        <div className="flex items-start gap-2">
          {top && (
            <p className="min-w-0 flex-1 text-neutral-700">
              비슷한 검색어는{" "}
              <b className="font-semibold text-ink">‘{top.word}’</b>
              {ieyo(top.word)}.{" "}
              <button type="button" onClick={() => onPick(top.word)} className={`${hit} text-neutral-600 underline underline-offset-2 hover:text-neutral-900`}>
                ‘{top.word}’{ro(top.word)} 검색할까요?
              </button>
            </p>
          )}
          {/* ➖ 오른쪽 위: 유사어 빼기 (D250) — 뺄 칩이 있을 때만 */}
          {picks.some((p) => synSet.has(p.word)) && <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            aria-pressed={editing}
            aria-label={editing ? "유사어 빼기 끝내기" : "유사어 빼기"}
            title={editing ? "완료" : "유사어 빼기"}
            className={`ml-auto shrink-0 pointer-fine:hidden ${editing ? BTN_MAIN : "-my-1.5 inline-flex h-11 w-11 items-center justify-center rounded-full text-lg text-neutral-600 hover:bg-neutral-100 active:bg-neutral-200"}`}
          >
            {editing ? "완료" : <Icon name="minus" />}
          </button>}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {picks.length > 0 && <span className="mr-0.5 text-neutral-500">추천검색어</span>}
        {picks.map((x) => (
          <span key={x.word} className="group relative inline-flex">
            <button type="button" onClick={() => onPick(x.word)} className={`${chip} border-neutral-200 bg-white text-neutral-800 hover:border-neutral-700`}>
              {x.word}
              <span className="text-neutral-500">{x.n}</span>
            </button>
            {synSet.has(x.word) && xBtn(x.word)}
          </span>
        ))}
        {!top && !picks.length && !adding && (
          <span className="text-neutral-500">{none ? `‘${word}’${eul(word)} 다른 말로도 부르나요? 검색어를 등록해 두면 다음부터 같이 찾아요` : `검색어를 등록하면 ‘${word}’${ro(word)} 검색할 때 함께 찾아요`}</span>
        )}
        {!adding && (
          <button type="button" onClick={() => setAdding(true)} className={`${hit} inline-flex h-8 items-center rounded-lg border border-neutral-200 bg-white px-3 text-sm text-neutral-700 hover:bg-neutral-50`}>
            ＋ 검색어 등록하기
          </button>
        )}
        {groups.length > 0 && (
          <button type="button" aria-expanded={list} onClick={() => setList(!list)} className={`${hit} ml-auto text-[13px] text-neutral-500 underline-offset-2 hover:underline`}>
            등록한 검색어 {groups.length}개 {list ? "접기" : "보기"}
          </button>
        )}
      </div>
      {mine.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-neutral-500">
          내가 등록한 유사어 ‘{word}’ =
          {mine.map((w) => (
            <span key={w} className="inline-flex h-6 items-center gap-1 rounded-full border border-neutral-300 bg-white px-2 text-neutral-800">
              {w}
              <button type="button" aria-label={`‘${w}’ 빼기`} title="유사어에서 빼기" onClick={() => onChange(dropSame(groups, word, w))} className="text-neutral-500 hover:text-neutral-800">
                ×
              </button>
            </span>
          ))}
        </div>
      )}
      {adding && (
        <form
          className="flex flex-wrap items-center gap-2"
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
            placeholder="같이 찾을 단어를 넣어 주세요"
            aria-label={`‘${word}’의 유사어`}
            className="h-11 min-w-0 flex-1 rounded-lg border border-neutral-200 bg-white px-3 text-base outline-none placeholder:text-neutral-400 focus:border-neutral-700 sm:h-10 sm:text-sm"
          />
          <span aria-hidden className="h-0 basis-full sm:hidden" />{/* 폰: 버튼은 다음 줄로 → 입력칸 넓게 */}
          <button type="submit" disabled={!text.trim()} className={BTN_MAIN}>
            등록
          </button>
          <button type="button" onClick={() => setAdding(false)} className={BTN_TEXT}>
            취소
          </button>
          {/* 안내 한 줄 (사용자 문구): 쉼표로 여러 개 + 예) 모양 */}
          <p className="w-full text-[13px] text-neutral-500">쉼표로 구분하면 여러 개를 한 번에 등록할 수 있어요. 예) {exampleOf(word)}</p>
        </form>
      )}
      {list && (
        <ul className="flex flex-col gap-1 border-t border-neutral-200 pt-2 text-xs" aria-label="검색어 관리 목록">
          {groups.map((g) => (
            <li key={g.join("|")} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-neutral-700">{g[0] === NOT ? `${g[1]} ≠ ${g[2]} (뺀 유사어)` : g.join(" = ")}</span>
              <button type="button" onClick={() => onChange(groups.filter((y) => y !== g))} className="min-h-6 shrink-0 rounded-lg px-2 text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 max-sm:min-h-11">
                {g[0] === NOT ? "되돌리기" : "삭제"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** 등록 칸 예시: 리픽이 아는 말이면 그 유사어 셋, 모르는 말이면 모양만 (D251) */
function exampleOf(word: string): string {
  const near = builtInWords(word).slice(0, 3);
  return near.length >= 2 ? near.join(", ") : "다른 이름, 영어 이름, 줄임말";
}
