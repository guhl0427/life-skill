import { describe, expect, it } from "vitest"
import { appendUsageLog, buildWeekActivity, USAGE_LOG_LIMIT } from "./usageActivity"

// 固定为 2026-12-01 12:00（本地时区），最近 7 天即 11/25 - 12/01
const now = new Date(2026, 11, 1, 12, 0, 0).getTime()
const at = (month, day, hour = 10) => new Date(2026, month - 1, day, hour, 0, 0).getTime()

describe("buildWeekActivity", () => {
  it("按本地日期汇总新增与使用次数", () => {
    const tips = [
      {
        id: "a",
        createdAt: at(12, 1, 8),
        usageLog: [at(12, 1, 9), at(12, 1, 10), at(11, 29, 20)],
      },
      {
        id: "b",
        createdAt: at(11, 30, 23),
        lastUsedAt: at(11, 30, 23),
      },
      {
        id: "c",
        createdAt: at(11, 24, 10),
        usageLog: [at(11, 25, 0)],
      },
      {
        id: "d",
        deletedAt: at(12, 1),
        createdAt: at(12, 1),
        usageLog: [at(12, 1)],
      },
      {
        id: "e",
        createdAt: at(12, 1),
        lastUsedAt: at(12, 1),
        usageLog: [at(12, 1)],
      },
    ]

    const week = buildWeekActivity(tips, now)

    expect(week.days.map((day) => day.label)).toEqual([
      "11/25", "11/26", "11/27", "11/28", "11/29", "11/30", "12/01",
    ])
    expect(week.days.map((day) => day.created)).toEqual([0, 0, 0, 0, 0, 1, 2])
    expect(week.days.map((day) => day.used)).toEqual([1, 0, 0, 0, 1, 1, 3])
    expect(week.createdTotal).toBe(3)
    expect(week.usedTotal).toBe(6)
    expect(week.activeDays).toBe(4)
  })

  it("同时存在使用日志与 lastUsedAt 时不重复计数", () => {
    const week = buildWeekActivity(
      [{ createdAt: at(11, 1), lastUsedAt: at(12, 1), usageLog: [at(12, 1)] }],
      now
    )

    expect(week.usedTotal).toBe(1)
  })

  it("没有技巧时补齐全部日期并返回 0", () => {
    const week = buildWeekActivity([], now)

    expect(week.days).toHaveLength(7)
    expect(week.createdTotal).toBe(0)
    expect(week.usedTotal).toBe(0)
    expect(week.activeDays).toBe(0)
  })
})

describe("appendUsageLog", () => {
  it("追加时间点并兼容缺失的日志", () => {
    expect(appendUsageLog(undefined, 1)).toEqual([1])
    expect(appendUsageLog([1, 2], 3)).toEqual([1, 2, 3])
  })

  it("超出上限时丢弃最早的记录", () => {
    const many = Array.from({ length: USAGE_LOG_LIMIT + 5 }, (_, index) => index)
    const next = appendUsageLog(many, 999)

    expect(next).toHaveLength(USAGE_LOG_LIMIT)
    expect(next[0]).toBe(6)
    expect(next[next.length - 1]).toBe(999)
  })
})
