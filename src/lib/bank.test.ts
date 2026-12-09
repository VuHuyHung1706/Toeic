import { describe, expect, it } from "vitest";
import { bankOrder, bankStatus } from "./outcomes";

describe("bankStatus", () => {
  const reviews = { "2022-test1:101": [{ at: 10, ok: false }, { at: 20, ok: true }], "2022-test1:102": [{ at: 5, ok: false }] };
  it("lấy lần làm gần nhất", () => {
    expect(bankStatus("2022-test1:101", reviews)).toBe("correct");
    expect(bankStatus("2022-test1:102", reviews)).toBe("wrong");
    expect(bankStatus("2022-test1:103", reviews)).toBe("new");
  });
  it("bỏ qua lần làm trước mốc làm lại từ đầu", () => {
    expect(bankStatus("2022-test1:101", reviews, 20)).toBe("new");
    expect(bankStatus("2022-test1:101", reviews, 15)).toBe("correct");
  });
});

describe("bankOrder", () => {
  it("xếp theo năm, số đề (số, không phải chữ), số câu", () => {
    const items = [
      { testId: "2023-test1", number: 101 },
      { testId: "2022-test10", number: 101 },
      { testId: "2022-test2", number: 120 },
      { testId: "2022-test2", number: 105 },
    ];
    expect(items.sort(bankOrder).map((x) => `${x.testId}:${x.number}`)).toEqual([
      "2022-test2:105",
      "2022-test2:120",
      "2022-test10:101",
      "2023-test1:101",
    ]);
  });
});
