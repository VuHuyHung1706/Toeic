// Kết quả gần nhất của từng câu ("testId:số câu"), gộp từ bài làm và các lần luyện lại
import type { ReviewLog } from "./storage";
import type { Attempt, Letter } from "./types";

export interface Outcome {
  at: number;
  /** Đáp án đã chọn (null nếu là lần luyện lại không lưu lựa chọn) */
  selected: Letter | null;
  /** Chỉ có với lần luyện lại; với bài làm thì so sánh selected với đáp án */
  ok?: boolean;
}

export function latestOutcomes(attempts: Attempt[], reviews: ReviewLog): Map<string, Outcome> {
  const m = new Map<string, Outcome>();
  const put = (key: string, o: Outcome) => {
    const cur = m.get(key);
    if (!cur || o.at >= cur.at) m.set(key, o);
  };
  for (const a of attempts) {
    for (const [n, sel] of Object.entries(a.answers)) put(`${a.testId}:${n}`, { at: a.submittedAt, selected: sel });
  }
  for (const [key, list] of Object.entries(reviews)) {
    const last = list[list.length - 1];
    if (last) put(key, { at: last.at, selected: null, ok: last.ok });
  }
  return m;
}

/** "testId:số câu:đáp án" → đúng / sai / chưa làm */
export function bankKeyStatus(bankKey: string, outcomes: Map<string, Outcome>): "correct" | "wrong" | "new" {
  const i = bankKey.lastIndexOf(":");
  const key = bankKey.slice(0, i);
  const answer = bankKey.slice(i + 1);
  const o = outcomes.get(key);
  if (!o) return "new";
  const ok = o.ok ?? o.selected === answer;
  return ok ? "correct" : "wrong";
}

/** Mốc "làm lại từ đầu" của một dạng (lưu trong prefs để đồng bộ theo tài khoản) */
export function bankResetPref(part: number, tag: string) {
  return `bankFrom:${part}:${tag}`;
}

/**
 * Trạng thái một câu khi luyện theo dạng: lần làm gần nhất (sau mốc "làm lại từ đầu")
 * trong reviews — gồm luyện theo dạng và làm lại ở sổ câu sai; bài thi thử không tính.
 */
export function bankStatus(key: string, reviews: ReviewLog, since = 0): "correct" | "wrong" | "new" {
  const list = reviews[key];
  const last = list?.[list.length - 1];
  if (!last || last.at <= since) return "new";
  return last.ok ? "correct" : "wrong";
}

/** Thứ tự cố định của câu trong một dạng: theo năm, số đề, số câu */
export function bankOrder(a: { testId: string; number: number }, b: { testId: string; number: number }) {
  const parse = (id: string) => id.match(/\d+/g)!.map(Number);
  const [ya, ta] = parse(a.testId);
  const [yb, tb] = parse(b.testId);
  return ya - yb || ta - tb || a.number - b.number;
}
