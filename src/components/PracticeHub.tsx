"use client";

import Link from "next/link";
import { bankResetPref, bankStatus } from "@/lib/outcomes";
import { usePrefs, useReviews } from "@/lib/storage";
import type { BankTag } from "@/lib/types";

export default function PracticeHub({ index }: { index: BankTag[] }) {
  const reviews = useReviews();
  const prefs = usePrefs();

  // cùng nguồn với bản đồ câu trong trang luyện: lần làm gần nhất sau mốc "làm lại từ đầu"
  const stats = (t: BankTag) => {
    const since = Number(prefs[bankResetPref(t.part, t.tag)]) || 0;
    let correct = 0;
    let wrong = 0;
    for (const k of t.keys) {
      const s = bankStatus(k.slice(0, k.lastIndexOf(":")), reviews, since);
      if (s === "correct") correct++;
      else if (s === "wrong") wrong++;
    }
    return { correct, wrong, done: correct + wrong };
  };

  return (
    <>

      {([2, 5] as const).map((part) => (
        <section key={part} className="mt-8">
          <h2 className="text-xl font-bold">
            Part {part} · {part === 2 ? "Hỏi – đáp (nghe)" : "Hoàn thành câu (ngữ pháp & từ vựng)"}
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {index
              .filter((t) => t.part === part && t.count > 0)
              .map((t) => {
                const s = stats(t);
                const acc = s.done ? Math.round((s.correct / s.done) * 100) : null;
                return (
                  <Link
                    key={t.tag}
                    href={`/practice/${t.part}/${t.tag}`}
                    className="group flex flex-col rounded-2xl border border-line bg-surface p-4 transition hover:border-primary"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold group-hover:text-primary">{t.label}</div>
                      {acc !== null && (
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                            acc >= 75 ? "bg-success-soft text-success" : acc >= 50 ? "bg-primary-soft text-primary" : "bg-danger-soft text-danger"
                          }`}
                        >
                          {acc}% đúng
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-sm text-muted">
                      {t.count} câu · đã làm {s.done}
                      {s.wrong > 0 && <span className="text-danger"> · sai {s.wrong}</span>}
                    </div>
                    <div className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-surface-2">
                      <div className="h-full bg-success" style={{ width: `${(s.correct / t.count) * 100}%` }} />
                      <div className="h-full bg-danger" style={{ width: `${(s.wrong / t.count) * 100}%` }} />
                    </div>
                    <div className="mt-2 text-xs font-semibold text-primary">
                      {s.done === 0 ? "Bắt đầu" : s.done < t.count ? `Làm tiếp từ câu chưa làm (${t.count - s.done} còn lại)` : "Đã làm hết · xem tổng kết"}
                    </div>
                  </Link>
                );
              })}
          </div>
        </section>
      ))}
      <p className="mt-8 text-xs text-muted">
        Nhãn dạng câu được gắn tự động theo quy tắc (từ đầu câu hỏi ở Part 2, các phương án ở Part 5) nên có thể lệch ở một số
        câu.
      </p>
    </>
  );
}
