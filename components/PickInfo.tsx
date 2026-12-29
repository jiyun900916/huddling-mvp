"use client";
import { BTN_MAIN, BTN_TEXT } from "./ui";

// 🏷️ 자료 정보 (decisions D53 · slices S26b)
// 사진 [⋮] → [🏷️ 자료 정보]: 종류(📌 레퍼런스 · ✅ 컨펌 자료 · 🏁 최종본) · 주제 제목 · 어떤 작업(📅 일정의 일) · 날짜·시간(초까지)

import { useEffect, useState } from "react";
import CloseX from "./CloseX";
import Icon from "./Icon";
import { TASK_COLORS } from "./Schedule";
import { getSchedule, listPicks, saveSchedule, setPickProduct, updatePickInfo } from "@/lib/store";
import { guessProduct, productOf } from "@/lib/product";
import { PICK_STAGES, TOPIC_MAX, type Pick, type PickStage, type PlanTask } from "@/lib/types";
import { OriginLine } from "./UsageGuide";
import LenHint from "./LenHint";
import Lead from "./Lead";

const pad = (n: number) => String(n).padStart(2, "0");
export const stageOf = (p: Pick): PickStage => p.stage ?? "ref";
export const stampOf = (p: Pick) => p.stampAt ?? p.createdAt;
/** "2026.12.12 14:03:27" (내 시간대) */
export function stampText(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
/** "12.18 15:30" — 목록 · 노트에서 보는 짧은 시간 (6-6). 올해가 아니면 연도도. 초까지는 자료 정보에서 */
export function stampShort(iso: string) {
  const d = new Date(iso);
  const day = `${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return d.getFullYear() === new Date().getFullYear() ? day : `${d.getFullYear()}.${day}`;
}
/** <input type="datetime-local" step="1"> 값 */
const toLocal = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

export default function PickInfoDialog({ pick, drawerId, onClose }: { pick: Pick; drawerId: string; onClose: () => void }) {
  const [stage, setStage] = useState<PickStage>(stageOf(pick));
  const [topic, setTopic] = useState(pick.topic ?? "");
  const [taskId, setTaskId] = useState<string>(pick.taskId ?? "");
  const [newTask, setNewTask] = useState("");
  const [stamp, setStamp] = useState(toLocal(stampOf(pick)));
  const [tasks, setTasks] = useState<PlanTask[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [product, setProduct] = useState(pick.product ?? "");
  const [products, setProducts] = useState<string[]>([]);
  const guess = guessProduct(pick.memo ?? "", pick.fileName);

  useEffect(() => {
    getSchedule(drawerId)
      .then((s) => setTasks(s.tasks))
      .catch(() => {});
    listPicks()
      .then((ps) => {
        const mine = ps.filter((p) => p.drawerIds.includes(drawerId));
        setTopics([...new Set(mine.filter((p) => p.topic).map((p) => p.topic!))]);
        setProducts([...new Set(mine.filter((p) => p.stage === "final").map(productOf).filter(Boolean))]);
      })
      .catch(() => {});
  }, [drawerId]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const save = async () => {
    let tid = taskId === "__new" ? "" : taskId;
    if (taskId === "__new" && newTask.trim()) {
      // 새로 적은 일은 📅 일정에도 생겨요 (날짜 없이)
      const s = await getSchedule(drawerId);
      const t: PlanTask = { id: crypto.randomUUID(), name: newTask.trim().slice(0, 30), color: TASK_COLORS[s.tasks.length % TASK_COLORS.length], plan: null, actual: null, noSteps: true };
      await saveSchedule(drawerId, { ...s, tasks: [...s.tasks, t] });
      tid = t.id;
    }
    const at = stamp ? new Date(stamp) : null;
    await updatePickInfo(pick.id, {
      stage,
      topic,
      taskId: tid || null,
      stampAt: at && !Number.isNaN(at.getTime()) ? at.toISOString() : null,
    });
    if (stage === "final" && product.trim() !== (pick.product ?? "")) await setPickProduct(pick.id, product.trim() === guess ? "" : product);
    onClose();
  };

  const field = "w-full rounded-lg border border-control px-3 py-2 text-base outline-none focus:border-strong sm:text-sm";
  const label = "mb-1.5 text-xs font-medium text-tertiary";
  return (
    <div
      data-over-viewer
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 p-3 sm:items-center"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal aria-label="자료 정보" className="flex w-full max-w-md flex-col gap-4 rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <p className="font-semibold"><Icon name="infoItalic" /> 자료 정보</p>
          <CloseX onClose={onClose} className="-mr-2 -mt-1" />
        </div>

        <section>
          <p className={label}>종류</p>
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="자료 종류">
            {PICK_STAGES.map(([k, icon, name]) => (
              <button
                key={k}
                type="button"
                aria-pressed={stage === k}
                onClick={() => setStage(k)}
                className={`rounded-xl border px-2 py-2 text-sm ${stage === k ? "border-transparent bg-selected font-semibold text-selected" : "border-default text-secondary hover:border-hover hover:text-selected"}`}
              >
                <Icon name={icon} /> {name}
              </button>
            ))}
          </div>
        </section>

        {stage === "ref" ? (
          <section>
            <p className={label}><Icon name="pin" /> 어떤 것에 대한 레퍼런스인가요? (주제 제목)</p>
            <input
              aria-label="주제 제목"
              list="topic-list"
              value={topic}
              maxLength={TOPIC_MAX}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="예: 포스터 숫자 레이아웃, 보라·주황 색 조합"
              className={field}
            />
            <LenHint value={topic} kind="title" max={TOPIC_MAX} />
            <datalist id="topic-list">
              {topics.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
            <p className="mt-1 text-xs text-tertiary">같은 제목끼리 자료 탭에서 한 묶음으로 보여요</p>
          </section>
        ) : (
          <section>
            <p className={label}><Icon name="cal" /> 연결할 일정</p>
            <select aria-label="작업" value={taskId} onChange={(e) => setTaskId(e.target.value)} className={field}>
              <option value="">작업명 미지정</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
              <option value="__new">＋ 새 작업 적기…</option>
            </select>
            {taskId === "__new" && (
              <input
                autoFocus
                aria-label="새 작업 이름"
                value={newTask}
                maxLength={30}
                onChange={(e) => setNewTask(e.target.value)}
                placeholder="예: 1차 시안, 로고 수정"
                className={`${field} mt-2`}
              />
            )}
            {taskId === "__new" && <LenHint value={newTask} kind="label" max={30} />}
            {taskId === "__new" && <p className="hang mt-1 text-xs text-tertiary"><Lead icon="cal" />일정에도 이 일이 생겨요 (날짜는 일정에서 정해요)</p>}
          </section>
        )}

        {stage === "final" && (
          <section>
            <p className={label}><Icon name="final" /> 결과물 이름</p>
            <input
              aria-label="결과물 이름"
              list="product-list"
              value={product}
              maxLength={30}
              onChange={(e) => setProduct(e.target.value)}
              placeholder={guess ? `자동: ${guess}` : "예: 세로 현수막, 리플렛, 로고"}
              className={field}
            />
            <LenHint value={product} kind="label" max={30} />
            <datalist id="product-list">
              {products.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
            <p className="mt-1 text-xs text-tertiary">같은 일 · 같은 결과물끼리 v1 · v2 버전으로 묶여요. 비워 두면 메모에서 자동으로 찾아요</p>
          </section>
        )}

        <section>
          <p className={`${label} flex items-center`}>
            <Icon name="clock" /> 날짜 · 시간 {stage === "ref" ? "(모은 때)" : "(확정함)"}
            <button type="button" onClick={() => setStamp(toLocal(pick.createdAt))} className="ml-auto font-normal text-tertiary hover:text-primary hover:underline">
              ↺ 올린 시간으로 되돌리기
            </button>
          </p>
          <input type="datetime-local" step={1} aria-label="날짜 시간" value={stamp} onChange={(e) => setStamp(e.target.value)} className={field} />
          <p className="mt-1 text-xs text-tertiary">올린 시간: {stampText(pick.createdAt)}</p>
        </section>
        <OriginLine origin={pick.origin} />

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={BTN_TEXT}>
            취소
          </button>
          <button type="button" onClick={() => void save()} className={BTN_MAIN}>
            저장
          </button>
        </div>
      </div>
    </div>
  );
}
