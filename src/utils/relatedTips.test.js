import { describe, expect, it } from "vitest"
import { getRelatedTips } from "./relatedTips"

const tagMap = new Map([
  ["t1", { id: "t1", name: "去水垢" }],
  ["t2", { id: "t2", name: "柠檬酸" }],
  ["t3", { id: "t3", name: "厨房" }],
])

const makeTip = (id, extra = {}) => ({
  id,
  title: "技巧 " + id,
  categoryId: null,
  tagIds: [],
  createdAt: 1000,
  updatedAt: 1000,
  ...extra,
})

describe("getRelatedTips", () => {
  it("非法输入或 limit 非正数时返回空数组", () => {
    expect(getRelatedTips(null, [], tagMap)).toEqual([])
    expect(getRelatedTips(makeTip("a"), null, tagMap)).toEqual([])
    expect(getRelatedTips(makeTip("a"), [makeTip("b", { categoryId: "c1" })], tagMap, 0)).toEqual([])
  })

  it("排除自身、回收站条目与完全无关的技巧", () => {
    const current = makeTip("a", { categoryId: "c1", tagIds: ["t1"] })
    const trashed = makeTip("b", { categoryId: "c1", tagIds: ["t1"], deletedAt: 500 })
    const unrelated = makeTip("c", { categoryId: "c2", tagIds: ["t2"] })
    const related = makeTip("d", { categoryId: "c2", tagIds: ["t1"] })

    const result = getRelatedTips(current, [current, trashed, unrelated, related], tagMap)
    expect(result.map((item) => item.id)).toEqual(["d"])
  })

  it("按共享标签与分类综合得分排序，同分类不盖过多标签命中", () => {
    const current = makeTip("a", { categoryId: "c1", tagIds: ["t1", "t2"] })
    const sameCatOnly = makeTip("cat", { categoryId: "c1", updatedAt: 99999 })
    const oneTagOnly = makeTip("tag1", { tagIds: ["t1"], updatedAt: 88888 })
    const tagPlusCat = makeTip("tagcat", { categoryId: "c1", tagIds: ["t1"] })
    const twoTags = makeTip("tag2", { tagIds: ["t1", "t2"] })

    const result = getRelatedTips(
      current,
      [sameCatOnly, oneTagOnly, tagPlusCat, twoTags],
      tagMap,
      10
    )
    expect(result.map((item) => item.id)).toEqual(["tag2", "tagcat", "tag1", "cat"])
    expect(result[0].score).toBeGreaterThan(result[1].score)
    expect(result[1].score).toBeGreaterThan(result[2].score)
    expect(result[2].score).toBeGreaterThan(result[3].score)
  })

  it("无标签时仍可按同分类推荐，无分类时不会把未分类条目当成同分类", () => {
    const current = makeTip("a", { categoryId: "c1" })
    const sameCat = makeTip("b", { categoryId: "c1" })
    const noCat = makeTip("c", { categoryId: null })

    expect(getRelatedTips(current, [noCat, sameCat], tagMap).map((t) => t.id)).toEqual(["b"])

    const noCatCurrent = makeTip("x", { categoryId: null, tagIds: [] })
    expect(getRelatedTips(noCatCurrent, [noCat, sameCat], tagMap)).toEqual([])
  })

  it("得分相同时优先展示最近更新的技巧，且不修改传入数组", () => {
    const current = makeTip("a", { tagIds: ["t1"] })
    const older = makeTip("old", { tagIds: ["t1"], updatedAt: 100, createdAt: 100 })
    const newer = makeTip("new", { tagIds: ["t1"], updatedAt: 300, createdAt: 200 })
    const input = [older, newer]
    const snapshot = [...input]

    const result = getRelatedTips(current, input, tagMap)
    expect(result.map((t) => t.id)).toEqual(["new", "old"])
    expect(input).toEqual(snapshot)
  })

  it("默认只取前 3 条，返回去重且过滤失效 id 后的共享标签", () => {
    const current = makeTip("a", { tagIds: ["t1", "t1", "missing"] })
    const items = ["1", "2", "3", "4"].map((id) =>
      makeTip(id, { tagIds: ["t2", "t1"], createdAt: Number(id) })
    )

    const result = getRelatedTips(current, items, tagMap)
    expect(result).toHaveLength(3)
    expect(result.map((t) => t.id)).toEqual(["4", "3", "2"])
    expect(result[0].sharedTags).toEqual([{ id: "t1", name: "去水垢" }])
    expect(result[0].sameCategory).toBe(false)
  })
})
