import { describe, expect, it } from "vitest"
import {
  appendUsageLog,
  buildActivityHeatmap,
  buildActivityStreak,
  buildCategoryUsage,
  buildUsageHistory,
  buildWeekActivity,
  isStaleUsage,
  sanitizeUsageLog,
  STALE_USAGE_DAYS,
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
  it("按自然周分列、按星期分行，并标注月份与未来日期", () => {
    const heatmap = buildActivityHeatmap([], now)

    expect(heatmap.columns).toHaveLength(12)
    expect(heatmap.columns.every((column) => column.days.length === 7)).toBe(true)
    expect(heatmap.columns[0].days[0].label).toBe("2026/09/13")
    expect(heatmap.columns[11].days[6].label).toBe("2026/12/05")
    expect(heatmap.columns.map((column) => column.monthLabel)).toEqual([
      "9月", "", "10月", "", "", "", "", "11月", "", "", "", "12月",
    ])
    expect(
      heatmap.columns[11].days.filter((day) => day.future).map((day) => day.label)
    ).toEqual(["2026/12/02", "2026/12/03", "2026/12/04", "2026/12/05"])
  })

  it("按天汇总新增与使用次数并换算强度等级", () => {
    const tips = [
      { id: "a", createdAt: at(11, 30), usageLog: [at(12, 1, 8), at(12, 1, 9), at(11, 29, 20)] },
      { id: "b", createdAt: at(12, 1), usageLog: [at(12, 1)], deletedAt: at(12, 1) },
      { id: "c", createdAt: at(9, 12) },
    ]

    const heatmap = buildActivityHeatmap(tips, now)
    const byLabel = new Map(
      heatmap.columns.flatMap((column) => column.days).map((day) => [day.label, day])
    )

    expect(byLabel.get("2026/12/01")).toMatchObject({ created: 0, used: 2, count: 2, level: 4 })
    expect(byLabel.get("2026/11/30")).toMatchObject({ created: 1, used: 0, count: 1, level: 2 })
    expect(byLabel.get("2026/11/29")).toMatchObject({ created: 0, used: 1, count: 1, level: 2 })
    expect(heatmap).toMatchObject({ activeDays: 3, total: 4, max: 2 })
  })

  it("忽略窗口之外与未来时间的记录", () => {
    const tomorrow = new Date(2026, 11, 2, 10, 0, 0).getTime()
    const heatmap = buildActivityHeatmap(
      [{ id: "a", createdAt: tomorrow, usageLog: [tomorrow] }],
      now
    )

    expect(heatmap).toMatchObject({ activeDays: 0, total: 0, max: 0 })
  })

  it("周数非法时返回空结构", () => {
    expect(buildActivityHeatmap([], now, 0)).toEqual({
      columns: [],
      activeDays: 0,
      total: 0,
      max: 0,
    })
    expect(buildActivityHeatmap([], now, 2.5).columns).toEqual([])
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

describe("buildCategoryUsage", () => {
  it("按分类汇总技巧数与累计使用次数，并过滤已删除技巧", () => {
    const categories = [
      { id: "cat-1", name: "清洁" },
      { id: "cat-2", name: "收纳" },
      { id: "cat-3", name: "空分类" },
    ]
    const tips = [
      { id: "a", categoryId: "cat-1", usageCount: 3 },
      { id: "b", categoryId: "cat-1", usageCount: 0 },
      { id: "c", categoryId: "cat-1" },
      { id: "d", categoryId: "cat-2", usageCount: 2 },
      { id: "e", categoryId: "missing", usageCount: 1 },
      { id: "f", categoryId: null, usageCount: 4 },
      { id: "g", categoryId: "cat-2", usageCount: 9, deletedAt: 1 },
    ]

    const result = buildCategoryUsage(tips, categories)

    expect(result.totalTips).toBe(6)
    expect(result.totalUsage).toBe(10)
    expect(result.items).toEqual([
      { id: "cat-1", name: "清洁", tipCount: 3, usageCount: 3 },
      { id: "cat-2", name: "收纳", tipCount: 1, usageCount: 2 },
      { id: "cat-3", name: "空分类", tipCount: 0, usageCount: 0 },
    ])
    expect(result.uncategorized).toEqual({ tipCount: 2, usageCount: 5 })
  })

  it("忽略异常输入并兼容不存在的使用次数", () => {
    expect(buildCategoryUsage(null, null)).toEqual({
      items: [],
      uncategorized: { tipCount: 0, usageCount: 0 },
      totalTips: 0,
      totalUsage: 0,
    })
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

describe("isStaleUsage", () => {
  const DAY = 86400000

  it("用过且超过阈值天数未再使用的技巧视为久未使用", () => {
    const days = STALE_USAGE_DAYS

    expect(isStaleUsage({ usageCount: 1, lastUsedAt: now - days * DAY }, now)).toBe(true)
    expect(isStaleUsage({ usageCount: 2, lastUsedAt: now - (days - 1) * DAY }, now)).toBe(false)
  })

  it("从未使用或没有使用次数的技巧不算久未使用", () => {
    expect(isStaleUsage({ usageCount: 0, lastUsedAt: at(10, 1) }, now)).toBe(false)
    expect(isStaleUsage({ usageCount: 0 }, now)).toBe(false)
  })

  it("有使用次数但缺少最近使用时间时按久未使用处理", () => {
    expect(isStaleUsage({ usageCount: 2, lastUsedAt: null }, now)).toBe(true)
  })

  it("忽略空值与异常输入", () => {
    expect(isStaleUsage(null, now)).toBe(false)
    expect(isStaleUsage(undefined, now)).toBe(false)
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

describe("sanitizeUsageLog", () => {
  it("过滤非法值并按时间升序排列", () => {
    expect(sanitizeUsageLog([300, "100", null, -1, 0, 100, Number.NaN, 200])).toEqual([
      100, 200, 300,
    ])
  })

  it("非数组输入返回空数组", () => {
    expect(sanitizeUsageLog(undefined)).toEqual([])
    expect(sanitizeUsageLog("100")).toEqual([])
  })

  it("超长记录只保留最近的时间点", () => {
    const many = Array.from({ length: USAGE_LOG_LIMIT + 3 }, (_, index) => index + 1)
    const result = sanitizeUsageLog(many)

    expect(result).toHaveLength(USAGE_LOG_LIMIT)
    expect(result[0]).toBe(4)
    expect(result[result.length - 1]).toBe(USAGE_LOG_LIMIT + 3)
  })
})
