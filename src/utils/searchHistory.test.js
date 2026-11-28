import { beforeEach, describe, expect, it } from "vitest"
import {
  clearSearchHistory,
  readSearchHistory,
  rememberSearch,
  SEARCH_HISTORY_LIMIT,
} from "./searchHistory"

beforeEach(() => {
  localStorage.clear()
})

describe("searchHistory", () => {
  it("按搜索顺序记录，最近搜索的排在最前", () => {
    rememberSearch("柠檬")
    rememberSearch("收纳")

    expect(readSearchHistory()).toEqual(["收纳", "柠檬"])
  })

  it("重复搜索同一关键词时去重并前移", () => {
    rememberSearch("柠檬")
    rememberSearch("收纳")
    rememberSearch("柠檬")

    expect(readSearchHistory()).toEqual(["柠檬", "收纳"])
  })

  it("忽略空白关键词并去除首尾空格", () => {
    rememberSearch("  ")
    rememberSearch("  省钱  ")

    expect(readSearchHistory()).toEqual(["省钱"])
  })

  it("超过上限时丢弃最早的记录", () => {
    for (let i = 1; i <= SEARCH_HISTORY_LIMIT + 2; i++) {
      rememberSearch("关键词" + i)
    }

    const queries = readSearchHistory()
    expect(queries).toHaveLength(SEARCH_HISTORY_LIMIT)
    expect(queries[0]).toBe("关键词" + (SEARCH_HISTORY_LIMIT + 2))
    expect(queries).not.toContain("关键词1")
  })

  it("读取时过滤非法值、空值与重复项", () => {
    localStorage.setItem(
      "ls_search_history",
      JSON.stringify(["柠檬", 1, null, "", "柠檬", " 收纳 "])
    )

    expect(readSearchHistory()).toEqual(["柠檬", "收纳"])
  })

  it("数据损坏或格式不正确时返回空数组", () => {
    localStorage.setItem("ls_search_history", "{not-json")
    expect(readSearchHistory()).toEqual([])

    localStorage.setItem("ls_search_history", JSON.stringify({ query: "柠檬" }))
    expect(readSearchHistory()).toEqual([])
  })

  it("清空后不再返回记录", () => {
    rememberSearch("柠檬")
    clearSearchHistory()

    expect(readSearchHistory()).toEqual([])
    expect(localStorage.getItem("ls_search_history")).toBeNull()
  })
})
