import { describe, expect, it } from "vitest"
import {
  countUnusedTaxonomyItems,
  filterTaxonomyItems,
  normalizeTaxonomySort,
} from "./taxonomyFilter"

const items = [
  { id: "a", name: "收纳整理" },
  { id: "b", name: "清洁妙招" },
  { id: "c", name: "厨房清洁" },
  { id: "d", name: "出行旅行" },
]

const counts = new Map([
  ["a", 5],
  ["b", 2],
  ["c", 0],
])

describe("normalizeTaxonomySort", () => {
  it("保留合法排序值，非法或空值回退为 default", () => {
    expect(normalizeTaxonomySort("count")).toBe("count")
    expect(normalizeTaxonomySort("count-asc")).toBe("count-asc")
    expect(normalizeTaxonomySort("name")).toBe("name")
    expect(normalizeTaxonomySort("unknown")).toBe("default")
    expect(normalizeTaxonomySort(null)).toBe("default")
  })
})

describe("filterTaxonomyItems", () => {
  it("默认保持原顺序且不修改传入数组", () => {
    const source = [...items]
    const result = filterTaxonomyItems(source, counts)
    expect(result.map((item) => item.id)).toEqual(["a", "b", "c", "d"])
    expect(source.map((item) => item.id)).toEqual(["a", "b", "c", "d"])
  })

  it("按名称关键词筛选，忽略大小写与首尾空白", () => {
    expect(filterTaxonomyItems(items, counts, { keyword: "  清洁 " }).map((i) => i.id)).toEqual([
      "b",
      "c",
    ])
    const english = [{ id: "x", name: "DIY手工" }, { id: "y", name: "收纳" }]
    expect(filterTaxonomyItems(english, counts, { keyword: "diy" }).map((i) => i.id)).toEqual(["x"])
  })

  it("只看未使用时仅保留技巧数为 0 的条目，并可与关键词组合", () => {
    expect(filterTaxonomyItems(items, counts, { unusedOnly: true }).map((i) => i.id)).toEqual(["c", "d"])
    expect(
      filterTaxonomyItems(items, counts, { keyword: "清洁", unusedOnly: true }).map((i) => i.id)
    ).toEqual(["c"])
  })

  it("支持按技巧数从多到少、从少到多及名称排序", () => {
    expect(filterTaxonomyItems(items, counts, { sort: "count" }).map((i) => i.id)).toEqual([
      "a",
      "b",
      "c",
      "d",
    ])
    expect(filterTaxonomyItems(items, counts, { sort: "count-asc" }).map((i) => i.id)).toEqual([
      "c",
      "d",
      "b",
      "a",
    ])
    const byName = filterTaxonomyItems(items, counts, { sort: "name" })
    expect(byName).toHaveLength(4)
    for (let i = 1; i < byName.length; i++) {
      expect(byName[i - 1].name.localeCompare(byName[i].name, "zh")).toBeLessThanOrEqual(0)
    }
  })
})

describe("countUnusedTaxonomyItems", () => {
  it("统计未使用条目数量并兼容异常输入", () => {
    expect(countUnusedTaxonomyItems(items, counts)).toBe(2)
    expect(countUnusedTaxonomyItems([], counts)).toBe(0)
    expect(countUnusedTaxonomyItems(null, counts)).toBe(0)
  })
})
