import { beforeEach, describe, expect, it } from "vitest"
import {
  applyStepProgress,
  buildStepProgress,
  clearStepProgress,
  listPendingStepProgress,
  readStepProgress,
  remapStepIndices,
  remapStepProgress,
  readStepProgressMap,
  toggleStepProgress,
} from "./stepProgress"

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

describe("buildStepProgress", () => {
  const tips = [
    { id: "tip-a", title: "两步技巧", steps: ["一", "二"] },
    { id: "tip-b", title: "四步技巧", steps: ["一", "二", "三", "四"] },
    { id: "tip-c", title: "没有步骤", steps: [] },
    { id: "tip-d", title: "已删除技巧", steps: ["一", "二"], deletedAt: 100 },
  ]

  it("返回已勾选过步骤的技巧进度", () => {
    toggleStepProgress("tip-a", 0, 2)
    toggleStepProgress("tip-b", 0, 4)

    const progress = buildStepProgress(tips)
    expect(progress.get("tip-a")).toEqual({ done: 1, total: 2, ratio: 0.5 })
    expect(progress.get("tip-b")).toEqual({ done: 1, total: 4, ratio: 0.25 })
  })

  it("跳过未开始、无步骤与已删除的技巧", () => {
    toggleStepProgress("tip-b", 0, 4)
    toggleStepProgress("tip-d", 0, 2)

    expect([...buildStepProgress(tips).keys()]).toEqual(["tip-b"])
  })

  it("步骤数量减少后按有效下标计算完成度", () => {
    localStorage.setItem("ls_step_progress", JSON.stringify({ "tip-a": [0, 2, 3] }))

    expect(buildStepProgress(tips).get("tip-a")).toEqual({ done: 1, total: 2, ratio: 0.5 })
  })

  it("参数非法时返回空进度", () => {
    expect(buildStepProgress(null).size).toBe(0)
  })
})

describe("listPendingStepProgress", () => {
  const tips = [
    { id: "tip-a", title: "两步技巧", steps: ["一", "二"] },
    { id: "tip-b", title: "四步技巧", steps: ["一", "二", "三", "四"] },
    { id: "tip-c", title: "没有步骤", steps: [] },
    { id: "tip-d", title: "已删除技巧", steps: ["一", "二"], deletedAt: 100 },
  ]

  it("只列出部分完成的技巧并按完成度排序", () => {
    toggleStepProgress("tip-a", 0, 2)
    toggleStepProgress("tip-b", 0, 4)
    toggleStepProgress("tip-b", 1, 4)
    toggleStepProgress("tip-b", 2, 4)

    expect(listPendingStepProgress(tips)).toEqual([
      { id: "tip-b", done: 3, total: 4, ratio: 0.75 },
      { id: "tip-a", done: 1, total: 2, ratio: 0.5 },
    ])
  })

  it("跳过未开始、已完成、无步骤与已删除的技巧", () => {
    toggleStepProgress("tip-a", 0, 2)
    toggleStepProgress("tip-a", 1, 2)
    toggleStepProgress("tip-b", 0, 4)

    expect(listPendingStepProgress(tips).map((item) => item.id)).toEqual(["tip-b"])
  })

  it("步骤数量减少后越界进度不计入完成数", () => {
    localStorage.setItem("ls_step_progress", JSON.stringify({ "tip-a": [0, 2, 3] }))

    expect(listPendingStepProgress(tips)).toEqual([
      { id: "tip-a", done: 1, total: 2, ratio: 0.5 },
    ])
  })

  it("没有记录或参数非法时返回空数组", () => {
    expect(listPendingStepProgress(tips)).toEqual([])
    expect(listPendingStepProgress(null)).toEqual([])
  })
})

const backupTips = [
  { id: "tip-a", steps: ["一", "二"] },
  { id: "tip-b", steps: ["一", "二", "三"] },
  { id: "tip-c", steps: [] },
]

describe("readStepProgressMap", () => {
  it("导出所有有效的步骤进度", () => {
    toggleStepProgress("tip-a", 0, 2)
    toggleStepProgress("tip-b", 1, 3)

    expect(readStepProgressMap(backupTips)).toEqual({ "tip-a": [0], "tip-b": [1] })
  })

  it("跳过无步骤、越界与已不存在的技巧", () => {
    localStorage.setItem(
      "ls_step_progress",
      JSON.stringify({ "tip-a": [0, 5], "tip-c": [0], gone: [0] })
    )

    expect(readStepProgressMap(backupTips)).toEqual({ "tip-a": [0] })
  })

  it("参数非法时返回空对象", () => {
    expect(readStepProgressMap(null)).toEqual({})
  })
})

describe("applyStepProgress", () => {
  it("写入备份中的进度并返回恢复数量", () => {
    expect(applyStepProgress({ "tip-a": [1] }, backupTips)).toBe(1)
    expect(readStepProgress("tip-a", 2)).toEqual([1])
  })

  it("保留备份之外的技巧进度", () => {
    toggleStepProgress("tip-b", 2, 3)

    applyStepProgress({ "tip-a": [0] }, backupTips)

    expect(JSON.parse(localStorage.getItem("ls_step_progress"))).toEqual({
      "tip-b": [2],
      "tip-a": [0],
    })
  })

  it("忽略不存在的技巧并丢弃越界下标", () => {
    expect(applyStepProgress({ gone: [0], "tip-a": [0, 9] }, backupTips)).toBe(1)
    expect(readStepProgress("tip-a", 2)).toEqual([0])
  })

  it("没有有效进度时不写入", () => {
    expect(applyStepProgress({ gone: [0] }, backupTips)).toBe(0)
    expect(applyStepProgress(null, backupTips)).toBe(0)
    expect(applyStepProgress({ "tip-a": [0] }, null)).toBe(0)
    expect(localStorage.getItem("ls_step_progress")).toBeNull()
  })
})

describe("remapStepIndices", () => {
  it("相邻换位与整段移动后勾选仍跟随原步骤", () => {
    // B 从第 2 步上移到第 1 步
    expect(remapStepIndices(["A", "B", "C"], ["B", "A", "C"], [1])).toEqual([0])
    // A 从第 1 步被挤到第 2 步
    expect(remapStepIndices(["A", "B", "C"], ["B", "A", "C"], [0])).toEqual([1])
    // C 移到最前
    expect(remapStepIndices(["A", "B", "C"], ["C", "A", "B"], [2])).toEqual([0])
    // 完全倒序后分别映射到新位置
    expect(remapStepIndices(["A", "B", "C", "D"], ["D", "C", "B", "A"], [0])).toEqual([3])
    expect(remapStepIndices(["A", "B", "C", "D"], ["D", "C", "B", "A"], [1])).toEqual([2])
  })

  it("插入与删除步骤后勾选下标自动顺延或剔除已删项", () => {
    expect(remapStepIndices(["A", "B"], ["A", "新", "B"], [1])).toEqual([2])
    expect(remapStepIndices(["A", "B", "C"], ["A", "C"], [2])).toEqual([1])
    expect(remapStepIndices(["A", "B", "C"], ["B", "C"], [0, 2])).toEqual([1])
  })

  it("原地修改步骤文字时同区间一一对应，避免错位到后一步", () => {
    const oldSteps = ["准备柠檬", "切片去籽", "温水冲泡"]
    expect(remapStepIndices(oldSteps, ["准备柠檬", "柠檬切片后去籽", "温水冲泡"], [1])).toEqual([1])
    // 同时删除了前一步：B' 只对应 1 个旧位置，不应串到后一步
    expect(remapStepIndices(oldSteps, ["切片去籽改", "温水冲泡"], [2])).toEqual([1])
  })

  it("忽略首尾与多余空白差异，重复文本不会重复映射同一新下标", () => {
    expect(remapStepIndices([" 洗  柠檬 ", "切片"], ["洗 柠檬", "切片"], [0])).toEqual([0])
    expect(remapStepIndices(["A", "B", "A"], ["A", "A"], [2])).toEqual([1])
  })

  it("步骤被清空或参数非法时返回空数组", () => {
    expect(remapStepIndices(["A", "B"], [], [0, 1])).toEqual([])
    expect(remapStepIndices([], ["A"], [0])).toEqual([])
    expect(remapStepIndices(["A"], ["A"], null)).toEqual([])
    expect(remapStepIndices(["A"], ["A"], [-1, 0, 0, 5, "0"])).toEqual([0])
  })
})

describe("remapStepProgress", () => {
  it("按编辑后的步骤重写勾选进度，不影响其他技巧", () => {
    toggleStepProgress("tip-a", 1, 3)
    toggleStepProgress("tip-b", 0, 2)

    const next = remapStepProgress("tip-a", ["A", "B", "C"], ["B", "A", "C"])

    expect(next).toEqual([0])
    expect(readStepProgress("tip-a", 3)).toEqual([0])
    expect(readStepProgress("tip-b", 2)).toEqual([0])
  })

  it("勾选全部被移除或步骤清空时删除本地记录", () => {
    toggleStepProgress("tip-a", 0, 2)
    expect(remapStepProgress("tip-a", ["A", "B"], ["B"])).toEqual([])
    expect(localStorage.getItem("ls_step_progress")).toBeNull()

    toggleStepProgress("tip-a", 1, 2)
    expect(remapStepProgress("tip-a", ["A", "B"], [])).toEqual([])
    expect(localStorage.getItem("ls_step_progress")).toBeNull()
  })

  it("缺少 tipId 时不写入", () => {
    expect(remapStepProgress("", ["A"], ["A"])).toEqual([])
    expect(localStorage.getItem("ls_step_progress")).toBeNull()
  })
})
