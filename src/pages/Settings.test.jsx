import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { AppProvider } from "../context/AppContext"
import Settings from "./Settings"

beforeEach(() => {
  localStorage.clear()
  URL.createObjectURL = vi.fn(() => "blob:mock")
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {})
})

function renderSettings() {
  return render(
    <MemoryRouter>
      <AppProvider>
        <Settings />
      </AppProvider>
    </MemoryRouter>
  )
}

describe("Settings 数据备份", () => {
  it("点击导出后生成备份文件并提示结果", async () => {
    renderSettings()

    fireEvent.click(screen.getByRole("button", { name: "导出备份" }))

    expect(URL.createObjectURL).toHaveBeenCalledTimes(1)
    const blob = URL.createObjectURL.mock.calls[0][0]
    const payload = JSON.parse(await blob.text())
    expect(payload.app).toBe("lifeskill")
    expect(Array.isArray(payload.tips)).toBe(true)

    expect(await screen.findByRole("status")).toHaveTextContent(/已导出 \d+ 条技巧/)
  })

  it("导出后再覆盖导入会保留使用记录时间线", async () => {
    const usageLog = [1700000000000, 1700000100000, 1700000200000]
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "tip-used",
          title: "用过的技巧",
          content: "内容",
          categoryId: null,
          tagIds: [],
          starred: false,
          usageCount: 3,
          lastUsedAt: usageLog[2],
          usageLog,
          createdAt: 1,
          updatedAt: 1,
        },
      ])
    )
    const { container } = renderSettings()

    fireEvent.click(screen.getByRole("button", { name: "导出备份" }))
    await screen.findByRole("status")
    const payload = JSON.parse(await URL.createObjectURL.mock.calls[0][0].text())

    const file = new File([JSON.stringify(payload)], "lifeskill.json", {
      type: "application/json",
    })
    fireEvent.change(container.querySelector('input[accept="application/json,.json"]'), {
      target: { files: [file] },
    })
    const dialog = await screen.findByRole("dialog")
    fireEvent.click(within(dialog).getByRole("button", { name: "覆盖并导入" }))

    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem("ls_tips"))
      expect(stored[0].usageLog).toEqual(usageLog)
      expect(stored[0].usageCount).toBe(3)
      expect(stored[0].lastUsedAt).toBe(usageLog[2])
    })
  })

  it("导出备份包含步骤清单进度", async () => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "tip-step",
          title: "有步骤的技巧",
          content: "",
          steps: ["一", "二"],
          categoryId: null,
          tagIds: [],
          starred: false,
          createdAt: 1,
          updatedAt: 1,
        },
      ])
    )
    localStorage.setItem("ls_step_progress", JSON.stringify({ "tip-step": [1] }))
    renderSettings()

    fireEvent.click(screen.getByRole("button", { name: "导出备份" }))

    const blob = URL.createObjectURL.mock.calls[0][0]
    const payload = JSON.parse(await blob.text())
    expect(payload.stepProgress).toEqual({ "tip-step": [1] })
    expect(await screen.findByRole("status")).toHaveTextContent("已导出 1 条技巧")
  })
})

describe("Settings 备份导入步骤进度", () => {
  const backup = {
    app: "lifeskill",
    version: 2,
    exportedAt: "2026-12-18T00:00:00.000Z",
    tips: [
      {
        id: "tip-step",
        title: "有步骤的技巧",
        content: "",
        steps: ["一", "二"],
        categoryId: null,
        tagIds: [],
        starred: false,
        createdAt: 1,
        updatedAt: 1,
      },
    ],
    categories: [],
    tags: [],
    stepProgress: { "tip-step": [0] },
  }

  it("导入备份后恢复对应技巧的步骤进度", async () => {
    const { container } = renderSettings()
    const file = new File([JSON.stringify(backup)], "lifeskill.json", {
      type: "application/json",
    })

    fireEvent.change(container.querySelector('input[accept="application/json,.json"]'), {
      target: { files: [file] },
    })

    const dialog = await screen.findByRole("dialog")
    expect(dialog).toHaveTextContent("备份中的 1 条步骤进度会一并恢复。")

    fireEvent.click(within(dialog).getByRole("button", { name: "覆盖并导入" }))

    expect(await screen.findByRole("status")).toHaveTextContent("恢复 1 条步骤进度")
    expect(JSON.parse(localStorage.getItem("ls_step_progress"))).toEqual({ "tip-step": [0] })
    expect(JSON.parse(localStorage.getItem("ls_tips")).map((tip) => tip.id)).toEqual(["tip-step"])
  })
})

const markdown = [
  "# 柠檬除水垢",
  "",
  "> 分类：🧼 手写笔记 · 耗时：10 分钟 · 难度：简单",
  "",
  "## 内容",
  "",
  "用柠檬酸浸泡水壶。",
  "",
  "## 材料",
  "",
  "- 柠檬",
  "",
  "## 步骤",
  "",
  "1. 切片",
  "2. 浸泡",
  "",
  "## 标签",
  "",
  "#除垢 #水壶",
  "",
  "---",
  "",
  "来自 LifeSkill · 2026/12/13",
].join("\n")

describe("Settings Markdown 导入", () => {
  it("解析后确认导入，并自动新建缺失的分类与标签", async () => {
    renderSettings()

    const textarea = screen.getByLabelText("Markdown 内容")
    fireEvent.change(textarea, { target: { value: markdown } })

    fireEvent.click(screen.getByRole("button", { name: "解析预览" }))
    expect(await screen.findByRole("dialog")).toHaveTextContent(/识别到 1 条技巧/)

    fireEvent.click(screen.getByRole("button", { name: "导入 1 条" }))

    expect(await screen.findByRole("status")).toHaveTextContent(
      "已导入 1 条技巧，新建 1 个分类、新建 2 个标签"
    )
    expect(textarea).toHaveValue("")
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("无法识别技巧时给出提示且不弹确认框", async () => {
    renderSettings()

    fireEvent.change(screen.getByLabelText("Markdown 内容"), { target: { value: "#" } })
    fireEvent.click(screen.getByRole("button", { name: "解析预览" }))

    expect(await screen.findByRole("status")).toHaveTextContent("没有识别到可导入的技巧")
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })
})

describe("Settings Markdown 导入去重", () => {
  const existingTip = {
    id: "dup-tip",
    title: "柠檬除水垢",
    content: "用柠檬酸浸泡水壶。",
    categoryId: null,
    tagIds: [],
    starred: false,
    createdAt: 1,
    updatedAt: 1,
  }

  const mixedMarkdown = [
    "# 柠檬除水垢",
    "",
    "## 内容",
    "",
    "用柠檬酸浸泡水壶。",
    "",
    "# 冰箱除味",
    "",
    "## 内容",
    "",
    "放一卷卫生纸吸附异味。",
  ].join("\n")

  function parseAndPreview(value) {
    fireEvent.change(screen.getByLabelText("Markdown 内容"), { target: { value } })
    fireEvent.click(screen.getByRole("button", { name: "解析预览" }))
  }

  it("内容完全相同的条目直接跳过并提示", async () => {
    localStorage.setItem("ls_tips", JSON.stringify([existingTip]))
    renderSettings()

    parseAndPreview(markdown)

    expect(await screen.findByRole("status")).toHaveTextContent(
      "识别到 1 条技巧，都与现有技巧内容相同，已跳过"
    )
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem("ls_tips"))).toHaveLength(1)
  })

  it("部分重复时默认只导入未重复的条目", async () => {
    localStorage.setItem("ls_tips", JSON.stringify([existingTip]))
    renderSettings()

    parseAndPreview(mixedMarkdown)

    const dialog = await screen.findByRole("dialog")
    expect(dialog).toHaveTextContent("其中 1 条与现有技巧内容相同")
    expect(within(dialog).getByRole("button", { name: "全部导入 2 条" })).toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole("button", { name: "导入 1 条" }))

    expect(await screen.findByRole("status")).toHaveTextContent(
      "已导入 1 条技巧，跳过 1 条重复内容"
    )
    const stored = JSON.parse(localStorage.getItem("ls_tips"))
    expect(stored).toHaveLength(2)
    expect(stored.some((tip) => tip.title === "冰箱除味")).toBe(true)
  })

  it("也可以选择全部导入重复条目", async () => {
    localStorage.setItem("ls_tips", JSON.stringify([existingTip]))
    renderSettings()

    parseAndPreview(mixedMarkdown)

    const dialog = await screen.findByRole("dialog")
    fireEvent.click(within(dialog).getByRole("button", { name: "全部导入 2 条" }))

    expect(await screen.findByRole("status")).toHaveTextContent("已导入 2 条技巧")
    expect(JSON.parse(localStorage.getItem("ls_tips"))).toHaveLength(3)
  })
})

describe("Settings 本地数据状态", () => {
  const statusRegion = () => screen.getByRole("region", { name: "本地数据状态" })

  it("展示本地占用、数据项与备份提醒", () => {
    renderSettings()

    const region = statusRegion()
    expect(within(region).getByText("本地占用")).toBeInTheDocument()
    expect(within(region).getByText(/^\d+(\.\d+)? (B|KB|MB)$/)).toBeInTheDocument()
    expect(within(region).getByText("数据项")).toBeInTheDocument()
    expect(within(region).getByText("未备份")).toBeInTheDocument()
    expect(region).toHaveTextContent("还没有导出过备份")
  })

  it("导出备份后记录时间并移除提醒", async () => {
    renderSettings()
    expect(statusRegion()).toHaveTextContent("还没有导出过备份")

    fireEvent.click(screen.getByRole("button", { name: "导出备份" }))
    await screen.findByRole("status")

    expect(statusRegion()).toHaveTextContent("今天")
    expect(statusRegion()).not.toHaveTextContent("还没有导出过备份")
    expect(Number(localStorage.getItem("ls_last_backup_at"))).toBeGreaterThan(0)
  })

  it("超过两周未备份时按天数提醒", () => {
    localStorage.setItem("ls_last_backup_at", String(Date.now() - 20 * 86400000))

    renderSettings()

    const region = statusRegion()
    expect(within(region).getByText("20 天前")).toBeInTheDocument()
    expect(within(region).getByText(/上次备份已是 20 天前/)).toBeInTheDocument()
  })
})
