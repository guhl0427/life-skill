import { beforeEach, describe, expect, it } from "vitest"
import { clearStepProgress, readStepProgress, toggleStepProgress } from "./stepProgress"

beforeEach(() => {
  localStorage.clear()
})

describe("stepProgress", () => {
  it("没有记录时返回空进度", () => {
    expect(readStepProgress("tip-1", 3)).toEqual([])
    expect(readStepProgress("", 3)).toEqual([])
  })

  it("切换勾选状态并持久化", () => {
    expect(toggleStepProgress("tip-1", 1, 3)).toEqual([1])
    expect(toggleStepProgress("tip-1", 0, 3)).toEqual([0, 1])
    expect(readStepProgress("tip-1", 3)).toEqual([0, 1])

    expect(toggleStepProgress("tip-1", 1, 3)).toEqual([0])
    expect(JSON.parse(localStorage.getItem("ls_step_progress"))).toEqual({ "tip-1": [0] })
  })

  it("不同技巧的进度互不影响", () => {
    toggleStepProgress("tip-1", 0, 2)
    toggleStepProgress("tip-2", 1, 2)

    expect(readStepProgress("tip-1", 2)).toEqual([0])
    expect(readStepProgress("tip-2", 2)).toEqual([1])
  })

  it("读取时过滤越界、重复与非法值", () => {
    localStorage.setItem(
      "ls_step_progress",
      JSON.stringify({ "tip-1": [0, 0, 5, -1, "2", 1.5, 2] })
    )

    expect(readStepProgress("tip-1", 3)).toEqual([0, 2])
  })

  it("步骤数量减少后丢弃越界进度", () => {
    localStorage.setItem("ls_step_progress", JSON.stringify({ "tip-1": [0, 1, 2] }))

    expect(readStepProgress("tip-1", 2)).toEqual([0, 1])
    expect(readStepProgress("tip-1", 0)).toEqual([])
  })

  it("越界下标不会写入", () => {
    expect(toggleStepProgress("tip-1", 3, 3)).toEqual([])
    expect(toggleStepProgress("tip-1", -1, 3)).toEqual([])
    expect(localStorage.getItem("ls_step_progress")).toBeNull()
  })

  it("清除后只移除对应技巧的进度", () => {
    toggleStepProgress("tip-1", 1, 3)
    toggleStepProgress("tip-2", 0, 2)

    clearStepProgress("tip-1")

    expect(readStepProgress("tip-1", 3)).toEqual([])
    expect(JSON.parse(localStorage.getItem("ls_step_progress"))).toEqual({ "tip-2": [0] })

    clearStepProgress("tip-2")
    expect(localStorage.getItem("ls_step_progress")).toBeNull()
  })

  it("损坏的存储内容按空进度处理", () => {
    localStorage.setItem("ls_step_progress", "{oops")

    expect(readStepProgress("tip-1", 3)).toEqual([])
    expect(toggleStepProgress("tip-1", 0, 3)).toEqual([0])
  })
})
