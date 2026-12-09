import { describe, expect, it } from "vitest"
import {
  buildReviewOrder,
  nextReviewTip,
  pickDailyTip,
  DAILY_ROTATION,
} from "./dailyPick"

const today = new Date(2026, 11, 10, 9, 0, 0).getTime()
const tomorrow = new Date(2026, 11, 11, 9, 0, 0).getTime()

function neverUsedTips(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: "unused-" + index,
    title: "未使用 " + index,
    usageCount: 0,
    createdAt: index + 1,
  }))
}

describe("buildReviewOrder", () => {
  it("优先未使用，其次按最久未使用与创建时间排序，并过滤回收站", () => {
    const tips = [
      { id: "used-new", usageCount: 2, lastUsedAt: 3000, createdAt: 1 },
      { id: "unused-b", usageCount: 0, createdAt: 20 },
      { id: "deleted", usageCount: 0, deletedAt: 1 },
      { id: "used-old", usageCount: 1, lastUsedAt: 1000, createdAt: 2 },
      { id: "unused-a", usageCount: 0, createdAt: 10 },
    ]

    expect(buildReviewOrder(tips).map((tip) => tip.id)).toEqual([
      "unused-a",
      "unused-b",
      "used-old",
      "used-new",
    ])
  })
})

describe("pickDailyTip", () => {
  it("同一天推荐稳定，跨天轮换到另一条未使用的技巧", () => {
    const tips = neverUsedTips(10)
    const first = pickDailyTip(tips, today)

    expect(pickDailyTip(tips, today).id).toBe(first.id)
    expect(pickDailyTip(tips, tomorrow).id).not.toBe(first.id)
    expect(buildReviewOrder(tips).map((tip) => tip.id)).toContain(first.id)
  })

  it("全部用过时在最近该重温的若干条中轮换", () => {
    const tips = Array.from({ length: 10 }, (_, index) => ({
      id: "used-" + index,
      usageCount: 1,
      lastUsedAt: index + 1,
      createdAt: index + 1,
    }))
    const pool = buildReviewOrder(tips).slice(0, DAILY_ROTATION).map((tip) => tip.id)
    const first = pickDailyTip(tips, today)

    expect(pool).toContain(first.id)
    expect(pickDailyTip(tips, today).id).toBe(first.id)
    expect(pickDailyTip(tips, tomorrow).id).not.toBe(first.id)
  })

  it("没有可用技巧时返回 null", () => {
    expect(pickDailyTip([], today)).toBeNull()
    expect(pickDailyTip([{ id: "deleted", deletedAt: 1 }], today)).toBeNull()
  })
})

describe("nextReviewTip", () => {
  const tips = [
    { id: "unused-a", usageCount: 0, createdAt: 1 },
    { id: "unused-b", usageCount: 0, createdAt: 2 },
    { id: "used-old", usageCount: 1, lastUsedAt: 1000, createdAt: 3 },
  ]

  it("按复习优先级切到下一条，末尾回到开头", () => {
    expect(nextReviewTip(tips, "unused-a", today).id).toBe("unused-b")
    expect(nextReviewTip(tips, "used-old", today).id).toBe("unused-a")
  })

  it("当前技巧不在列表时退回每日推荐", () => {
    expect(nextReviewTip(tips, "missing", today).id).toBe(pickDailyTip(tips, today).id)
  })
})
