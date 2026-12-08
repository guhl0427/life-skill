import { describe, expect, it } from "vitest"
import {
  appendUsageLog,
  buildActivityHeatmap,
  buildActivityStreak,
  buildUsageHistory,
  buildWeekActivity,
  USAGE_LOG_LIMIT,
} from "./usageActivity"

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

describe("buildActivityHeatmap", () => {
  it("按周一对齐生成近 5 周日期，并用 future 标记未来日期", () => {
    const heatmap = buildActivityHeatmap([], now)

    expect(heatmap.days).toHaveLength(35)
    expect(heatmap.days[0]).toMatchObject({ label: "11/02", weekday: 0, future: false })
    expect(heatmap.days[34]).toMatchObject({ label: "12/06", weekday: 6, future: true })
    expect(heatmap.days.filter((day) => day.future)).toHaveLength(5)
    expect(heatmap.days.find((day) => day.today)?.label).toBe("12/01")
    expect(heatmap.createdTotal).toBe(0)
    expect(heatmap.usedTotal).toBe(0)
    expect(heatmap.activeDays).toBe(0)
  })

  it("汇总窗口内的新增与使用次数并计算活跃强度", () => {
    const tips = [
      { id: "a", createdAt: at(11, 2, 8), usageLog: [at(11, 2, 9)] },
      { id: "b", createdAt: at(12, 1, 8), usageLog: [at(11, 30, 10), at(12, 1, 9), at(12, 1, 10)] },
      { id: "c", createdAt: at(10, 1), usageLog: [at(11, 29)] },
      { id: "d", createdAt: at(11, 28), usageLog: [at(11, 28)], deletedAt: at(12, 1) },
    ]

    const heatmap = buildActivityHeatmap(tips, now)
    const day = (label) => heatmap.days.find((item) => item.label === label)

    expect(day("11/02")).toMatchObject({ created: 1, used: 1, total: 2, level: 2 })
    expect(day("11/28")).toMatchObject({ created: 0, used: 0, total: 0, level: 0 })
    expect(day("11/29")).toMatchObject({ created: 0, used: 1, total: 1, level: 1 })
    expect(day("11/30")).toMatchObject({ created: 0, used: 1, total: 1, level: 1 })
    expect(day("12/01")).toMatchObject({ created: 1, used: 2, total: 3, level: 3 })
    expect(heatmap.createdTotal).toBe(2)
    expect(heatmap.usedTotal).toBe(5)
    expect(heatmap.activeDays).toBe(4)
  })

  it("活跃强度按当天次数继续分档", () => {
    const tips = [
      { id: "a", usageLog: Array.from({ length: 5 }, (_, index) => at(11, 26, 8 + index)) },
    ]

    const heatmap = buildActivityHeatmap(tips, now)

    expect(heatmap.days.find((day) => day.label === "11/26")?.level).toBe(4)
  })

  it("兼容只有 lastUsedAt 的旧数据并忽略无效记录", () => {
    const tips = [
      { id: "a", createdAt: at(11, 1), lastUsedAt: at(12, 1) },
      { id: "b", usageLog: [at(12, 1), null, 0] },
    ]

    const heatmap = buildActivityHeatmap(tips, now)

    expect(heatmap.usedTotal).toBe(2)
    expect(heatmap.days.find((day) => day.today)?.used).toBe(2)
  })
})

describe("buildActivityStreak", () => {
  it("按新增与使用记录汇总当前连续与历史最长天数", () => {
    const tips = [
      { id: "a", createdAt: at(11, 27), usageLog: [at(11, 28)] },
      { id: "b", createdAt: at(11, 1), usageLog: [at(11, 29), at(11, 30), at(12, 1)] },
      { id: "c", createdAt: at(11, 20) },
      { id: "d", createdAt: at(11, 26), usageLog: [at(11, 26)], deletedAt: at(12, 1) },
    ]

    expect(buildActivityStreak(tips, now)).toEqual({ current: 5, best: 5 })
  })

  it("今天还没有活动时，昨天有活动仍视为连续未中断", () => {
    const tips = [{ id: "a", createdAt: at(11, 1), usageLog: [at(11, 29), at(11, 30)] }]

    expect(buildActivityStreak(tips, now)).toEqual({ current: 2, best: 2 })
  })

  it("活跃中断时当前连续归零，历史最长仍保留", () => {
    const tips = [
      { id: "a", createdAt: at(11, 20) },
      { id: "b", createdAt: at(11, 1), usageLog: [at(11, 2), at(11, 3)] },
    ]

    expect(buildActivityStreak(tips, now)).toEqual({ current: 0, best: 3 })
  })

  it("兼容只有 lastUsedAt 的旧数据", () => {
    const tips = [{ id: "a", createdAt: at(11, 30), lastUsedAt: at(12, 1) }]

    expect(buildActivityStreak(tips, now)).toEqual({ current: 2, best: 2 })
  })

  it("没有记录时返回 0", () => {
    expect(buildActivityStreak([], now)).toEqual({ current: 0, best: 0 })
  })
})

describe("buildUsageHistory", () => {
  it("按本地日期聚合使用记录并按时间倒序返回", () => {
    const history = buildUsageHistory({
      usageLog: [at(11, 29, 9), at(12, 1, 8), at(12, 1, 20), at(11, 30, 10)],
    })

    expect(history.map((record) => record.label)).toEqual(["2026/12/01", "2026/11/30", "2026/11/29"])
    expect(history.map((record) => record.count)).toEqual([2, 1, 1])
  })

  it("限制返回的日期数量", () => {
    const history = buildUsageHistory(
      { usageLog: [at(11, 25), at(11, 26), at(11, 27), at(11, 28)] },
      2
    )

    expect(history.map((record) => record.label)).toEqual(["2026/11/28", "2026/11/27"])
  })

  it("兼容只有 lastUsedAt 的旧数据并忽略无效值", () => {
    expect(buildUsageHistory({ lastUsedAt: at(12, 1) })).toEqual([
      { key: expect.any(String), label: "2026/12/01", count: 1 },
    ])
    expect(buildUsageHistory({ usageLog: [at(12, 1), null, 0] })).toHaveLength(1)
  })

  it("没有使用记录时返回空数组", () => {
    expect(buildUsageHistory({})).toEqual([])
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
