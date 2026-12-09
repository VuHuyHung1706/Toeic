"use client";
// Luyện theo dạng câu: toàn bộ câu của dạng theo thứ tự cố định (đề → số câu).
// - Bản đồ câu tô đúng / sai theo lần làm gần nhất (reviews, đã đồng bộ theo tài khoản).
// - Vào lại: bắt đầu ở câu đầu tiên chưa làm.
// - "Làm lại câu này", "Làm lại các câu sai", "Làm lại từ đầu" (mốc thời gian lưu trong prefs).

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import ConfirmDialog from "./ConfirmDialog";
import GroupView from "./GroupView";
import QuestionDrawer from "./QuestionDrawer";
import StepNav from "./StepNav";
import StepTransition from "./StepTransition";
import BackLink from "./BackLink";
import UiIcon from "./UiIcon";
import { bankOrder, bankResetPref, bankStatus } from "@/lib/outcomes";
import {
  questionKey,
  recordReview,
  setBankSelections,
  setPref,
  useBankSelections,
  usePref,
  useReviews,
} from "@/lib/storage";
import type { BankItem, Letter } from "@/lib/types";

type Status = "correct" | "wrong" | "new";

const CELL: Record<Status, string> = {
  new: "border-line bg-surface text-muted hover:bg-surface-2",
  correct: "border-success bg-success-soft text-success",
  wrong: "border-danger bg-danger-soft text-danger",
};

export default function TagSession({ part, tag, label }: { part: number; tag: string; label: string }) {
  const reviews = useReviews();
  const selections = useBankSelections();
  const since = Number(usePref(bankResetPref(part, tag), "0")) || 0;

  const [items, setItems] = useState<BankItem[] | null>(null);
  const [error, setError] = useState<string>();
  const [index, setIndex] = useState<number | null>(null);
  /** câu đang làm lại trong lượt này (ẩn kết quả cũ cho tới khi chọn lại) */
  const [retry, setRetry] = useState<Set<string>>(() => new Set());
  const [navOpen, setNavOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  // tải ngân hàng câu của dạng, xếp theo đề → số câu
  useEffect(() => {
    let alive = true;
    fetch(`/api/bank/${part}/${tag}`)
      .then((r) => (r.ok ? (r.json() as Promise<BankItem[]>) : Promise.reject(new Error("Không tải được câu hỏi"))))
      .then(
        (all) => {
          if (!alive) return;
          setItems(
            [...all].sort((a, b) =>
              bankOrder({ testId: a.testId, number: a.group.questions[0].number }, { testId: b.testId, number: b.group.questions[0].number }),
            ),
          );
        },
        (e: Error) => alive && setError(e.message),
      );
    return () => {
      alive = false;
    };
  }, [part, tag]);

  const keyOf = (it: BankItem) => questionKey(it.testId, it.group.questions[0].number);
  const statuses: Status[] = useMemo(
    () => (items ?? []).map((it) => bankStatus(questionKey(it.testId, it.group.questions[0].number), reviews, since)),
    [items, reviews, since],
  );
  const statusOf = (i: number): Status => (items && retry.has(keyOf(items[i])) ? "new" : statuses[i]);

  // lần đầu có dữ liệu: mở ở câu đầu tiên chưa làm (làm hết → trang tổng kết)
  const started = useRef(false);
  useEffect(() => {
    if (!items || started.current) return;
    started.current = true;
    const first = statuses.indexOf("new");
    setIndex(first === -1 ? items.length : first);
  }, [items, statuses]);

  // ← → chuyển câu
  const count = items?.length ?? 0;
  useEffect(() => {
    if (index === null || index >= count) return;
    const onKey = (e: KeyboardEvent) => {
      const t = (e.target as HTMLElement)?.tagName;
      if (t === "INPUT" || t === "SELECT" || t === "TEXTAREA" || t === "AUDIO" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight") setIndex((i) => Math.min((i ?? 0) + 1, count));
      if (e.key === "ArrowLeft") setIndex((i) => Math.max((i ?? 0) - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count, index]);

  const header = (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <BackLink href="/practice">Các dạng câu</BackLink>
      <h1 className="flex-1 text-xl font-bold">
        Part {part} · {label}
      </h1>
    </div>
  );

  if (error)
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-8">
        {header}
        <p className="text-danger">{error}</p>
      </main>
    );
  if (!items || index === null)
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-8">
        {header}
        <p className="text-muted">Đang tải câu hỏi…</p>
      </main>
    );

  const total = items.length;
  const shown = items.map((_, i) => statusOf(i));
  const nCorrect = shown.filter((s) => s === "correct").length;
  const nWrong = shown.filter((s) => s === "wrong").length;
  const nDone = nCorrect + nWrong;
  const nextNew = (from: number) => {
    for (let k = 1; k <= total; k++) {
      const i = (from + k) % total;
      if (shown[i] === "new") return i;
    }
    return -1;
  };

  const retryKeys = (keys: string[]) => {
    setRetry((r) => new Set([...r, ...keys]));
    setBankSelections(Object.fromEntries(keys.map((k) => [k, null])));
  };
  const retryWrong = () => {
    const wrong = items.filter((_, i) => shown[i] === "wrong");
    if (!wrong.length) return;
    retryKeys(wrong.map(keyOf));
    setIndex(items.indexOf(wrong[0]));
    setNavOpen(false);
  };
  const resetAll = () => {
    setPref(bankResetPref(part, tag), String(Date.now()));
    setBankSelections(Object.fromEntries(items.map((it) => [keyOf(it), null])));
    setRetry(new Set());
    setIndex(0);
    setConfirmReset(false);
    setNavOpen(false);
  };

  const resetDialog = (
    <ConfirmDialog
      open={confirmReset}
      title="Làm lại dạng này từ đầu?"
      confirmLabel="Làm lại từ đầu"
      tone="danger"
      onConfirm={resetAll}
      onCancel={() => setConfirmReset(false)}
    >
      Bản đồ câu sẽ trở về trạng thái chưa làm và bạn bắt đầu lại từ câu 1. Lịch sử đúng / sai vẫn được giữ trong sổ câu sai
      và thống kê.
    </ConfirmDialog>
  );

  // ---- trang tổng kết (làm hết, hoặc bấm "Xem tổng kết") ----
  if (index >= total) {
    const left = total - nDone;
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-8">
        {header}
        <div className="rounded-2xl border border-line bg-surface p-8 text-center">
          <div className="text-sm text-muted">Tiến độ dạng này</div>
          <div className="mt-2 text-5xl font-bold tabular-nums">
            {nCorrect}/{total}
          </div>
          <div className="text-muted">
            câu đúng · sai {nWrong}
            {left > 0 && ` · chưa làm ${left}`}
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {left > 0 && (
              <button
                onClick={() => setIndex(nextNew(-1))}
                className="rounded-xl bg-primary px-5 py-2 font-semibold text-on-primary"
              >
                Làm tiếp câu chưa làm
              </button>
            )}
            {nWrong > 0 && (
              <button
                onClick={retryWrong}
                className={`rounded-xl px-5 py-2 font-semibold ${
                  left > 0 ? "border border-line hover:bg-surface-2" : "bg-primary text-on-primary"
                }`}
              >
                Làm lại {nWrong} câu sai
              </button>
            )}
            <button onClick={() => setConfirmReset(true)} className="rounded-xl border border-line px-5 py-2 font-semibold hover:bg-surface-2">
              Làm lại từ đầu
            </button>
            <Link href="/mistakes" className="rounded-xl border border-line px-5 py-2 font-semibold hover:bg-surface-2">
              Xem sổ câu sai
            </Link>
          </div>
        </div>
        {resetDialog}
      </main>
    );
  }

  // ---- đang làm một câu ----
  const it = items[index];
  const key = keyOf(it);
  const q = it.group.questions[0];
  const status = shown[index];
  const picked = retry.has(key) ? undefined : (selections[key] as Letter | undefined);
  const answers: Record<number, Letter> = picked ? { [q.number]: picked } : {};
  // đã làm (kể cả ở thiết bị khác — khi đó chưa có lựa chọn cũ thì chỉ hiện đáp án đúng)
  const revealed = status !== "new";

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pt-8 pb-24">
      {header}
      <div className="mb-3 flex items-center gap-3 text-sm text-muted">
        <span className="tabular-nums">
          Câu {index + 1}/{total}
        </span>
        <div className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2" aria-hidden>
          <div className="h-full bg-success" style={{ width: `${(nCorrect / total) * 100}%` }} />
          <div className="h-full bg-danger" style={{ width: `${(nWrong / total) * 100}%` }} />
        </div>
        <span className="tabular-nums">
          {nDone}/{total} đã làm
        </span>
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted">{it.testTitle}</span>
        {revealed && (
          <>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                status === "correct" ? "bg-success-soft text-success" : "bg-danger-soft text-danger"
              }`}
            >
              {status === "correct" ? "Đã làm đúng" : "Đã làm sai"}
            </span>
            <button
              onClick={() => retryKeys([key])}
              className="ml-auto inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs font-semibold hover:bg-surface-2"
            >
              <UiIcon name="refresh" className="size-3.5" />
              Làm lại câu này
            </button>
          </>
        )}
      </div>
      <StepTransition index={index} className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
        <GroupView
          key={`${key}:${retry.has(key)}`}
          group={it.group}
          answers={answers}
          onSelect={(num, l) => {
            if (revealed) return;
            const ok = it.group.questions.find((x) => x.number === num)?.answer === l;
            recordReview(key, ok);
            setBankSelections({ [key]: l });
            setRetry((r) => {
              const n = new Set(r);
              n.delete(key);
              return n;
            });
          }}
          isRevealed={() => revealed}
          showScript={revealed}
          showAudio
        />
      </StepTransition>

      <StepNav
        label={`Câu ${index + 1}/${total}`}
        canPrev={index > 0}
        canNext
        onPrev={() => setIndex(index - 1)}
        onNext={() => setIndex(index + 1)}
        listOpen={navOpen}
        onToggleList={() => setNavOpen((o) => !o)}
      />
      <QuestionDrawer
        showButton={false}
        open={navOpen}
        onOpenChange={setNavOpen}
        summary={
          <>
            Đã làm <b className="text-fg">{nDone}</b>/{total} · đúng <b className="text-success">{nCorrect}</b> · sai{" "}
            <b className="text-danger">{nWrong}</b>
          </>
        }
      >
        <div className="mb-3 flex flex-wrap gap-3 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <i className="size-3 rounded-sm border border-success bg-success-soft" /> Đúng
          </span>
          <span className="inline-flex items-center gap-1">
            <i className="size-3 rounded-sm border border-danger bg-danger-soft" /> Sai
          </span>
          <span className="inline-flex items-center gap-1">
            <i className="size-3 rounded-sm border border-line bg-surface" /> Chưa làm
          </span>
        </div>
        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 lg:grid-cols-6">
          {items.map((x, i) => (
            <button
              key={keyOf(x)}
              data-current={i === index || undefined}
              title={`${x.testTitle} · câu ${x.group.questions[0].number}`}
              onClick={() => {
                setIndex(i);
                setNavOpen(false);
              }}
              className={`h-8 rounded-md border text-xs font-semibold tabular-nums ${CELL[shown[i]]} ${
                i === index ? "ring-2 ring-fg/60 ring-offset-1 ring-offset-surface" : ""
              }`}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <div className="mt-4 grid gap-2">
          {nextNew(index) !== -1 && (
            <button
              onClick={() => {
                setIndex(nextNew(index));
                setNavOpen(false);
              }}
              className="w-full rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-on-primary hover:opacity-90"
            >
              Tới câu chưa làm tiếp theo
            </button>
          )}
          {nWrong > 0 && (
            <button onClick={retryWrong} className="w-full rounded-xl border border-line px-4 py-2 text-sm font-semibold hover:bg-surface-2">
              Làm lại {nWrong} câu sai
            </button>
          )}
          <button
            onClick={() => {
              setIndex(total);
              setNavOpen(false);
            }}
            className="w-full rounded-xl border border-line px-4 py-2 text-sm font-semibold hover:bg-surface-2"
          >
            Xem tổng kết
          </button>
        </div>
      </QuestionDrawer>
      {resetDialog}
    </main>
  );
}
