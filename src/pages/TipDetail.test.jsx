import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { AppProvider } from "../context/AppContext"
import TipDetail from "./TipDetail"
import { formatDate } from "../utils/format"

beforeEach(() => {
  localStorage.clear()
})

function renderDetail(id = "tip-1") {
  return render(
    <MemoryRouter initialEntries={["/tips/" + id]}>
      <AppProvider>
        <Routes>
          <Route path="/tips/:id" element={<TipDetail />} />
        </Routes>
      </AppProvider>
    </MemoryRouter>
  )
}

describe("TipDetail 步骤", () => {
  it("按编号渲染步骤，复制内容包含步骤", async () => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "tip-steps",
          title: "带步骤的技巧",
          content: "内容",
          categoryId: null,
          tagIds: [],
          steps: ["第一步", "第二步"],
          starred: false,
          createdAt: 1,
          updatedAt: 1,
        },
      ])
    )
    const writeText = vi.fn().mockResolvedValue()
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    })

    renderDetail("tip-steps")

    expect(screen.getByText("第一步")).toBeInTheDocument()
    expect(screen.getByText("第二步")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "📋 复制" }))
    await screen.findByText("✅ 已复制")

    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("1. 第一步")
    )
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("2. 第二步")
    )
  })
})

describe("TipDetail 相关技巧", () => {
  it("展示同标签相关技巧", () => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "tip-a",
          title: "当前技巧",
          content: "内容",
          categoryId: null,
          tagIds: ["tag-1"],
          starred: false,
          createdAt: 3000,
          updatedAt: 3000,
        },
        {
          id: "tip-b",
          title: "同标签技巧",
          content: "内容",
          categoryId: null,
          tagIds: ["tag-1"],
          starred: false,
          createdAt: 2000,
          updatedAt: 2000,
        },
        {
          id: "tip-c",
          title: "无关技巧",
          content: "内容",
          categoryId: null,
          tagIds: [],
          starred: false,
          createdAt: 1000,
          updatedAt: 1000,
        },
      ])
    )

    renderDetail("tip-a")

    expect(screen.getByRole("heading", { name: "相关技巧" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "同标签技巧" })).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "无关技巧" })).not.toBeInTheDocument()
  })

  it("共享标签多的技巧排在只同分类的技巧之前", () => {
    const makeTip = (id, title, categoryId, tagIds, createdAt) => ({
      id,
      title,
      content: "内容",
      categoryId,
      tagIds,
      starred: false,
      createdAt,
      updatedAt: createdAt,
    })
    localStorage.setItem(
      "ls_tags",
      JSON.stringify([
        { id: "tag-descale", name: "去水垢" },
        { id: "tag-citric", name: "柠檬酸" },
      ])
    )
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        makeTip("tip-cur", "当前技巧", "cat-kitchen", ["tag-descale", "tag-citric"], 6000),
        makeTip("tip-cat-1", "同分类技巧一", "cat-kitchen", [], 5000),
        makeTip("tip-cat-2", "同分类技巧二", "cat-kitchen", [], 4000),
        makeTip("tip-cat-3", "同分类技巧三", "cat-kitchen", [], 3000),
        makeTip("tip-two-tags", "同标签技巧", "cat-other", ["tag-descale", "tag-citric"], 2000),
        makeTip("tip-one-tag", "单标签相关技巧", "cat-other", ["tag-descale"], 1000),
      ])
    )

    renderDetail("tip-cur")

    const region = screen.getByRole("region", { name: "相关技巧" })
    const orderedTitles = ["同标签技巧", "单标签相关技巧", "同分类技巧一"]
    orderedTitles.forEach((title) => {
      expect(within(region).getByRole("link", { name: title })).toBeInTheDocument()
    })
    const text = region.textContent
    expect(text.indexOf("同标签技巧")).toBeLessThan(text.indexOf("单标签相关技巧"))
    expect(text.indexOf("单标签相关技巧")).toBeLessThan(text.indexOf("同分类技巧一"))
    expect(within(region).queryByRole("link", { name: "同分类技巧二" })).not.toBeInTheDocument()
    expect(within(region).queryByRole("link", { name: "同分类技巧三" })).not.toBeInTheDocument()
  })

  it("展示同分类与共享标签理由，标签链接指向对应筛选", () => {
    localStorage.setItem(
      "ls_tags",
      JSON.stringify([{ id: "tag-descale", name: "去水垢" }])
    )
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "tip-a",
          title: "当前技巧",
          content: "内容",
          categoryId: "cat-1",
          tagIds: ["tag-descale"],
          createdAt: 2000,
          updatedAt: 2000,
        },
        {
          id: "tip-b",
          title: "同分类同标签技巧",
          content: "内容",
          categoryId: "cat-1",
          tagIds: ["tag-descale"],
          createdAt: 1000,
          updatedAt: 1000,
        },
      ])
    )

    renderDetail("tip-a")

    const region = screen.getByRole("region", { name: "相关技巧" })
    expect(within(region).getByText("同分类")).toBeInTheDocument()
    const tagLink = within(region).getByRole("link", { name: "#去水垢" })
    expect(tagLink.getAttribute("href")).toContain("tag=tag-descale")
    expect(within(region).getByRole("link", { name: "同分类同标签技巧" })).toBeInTheDocument()
  })
})

describe("TipDetail 使用记录", () => {
  it("点击今天用到了会累计使用次数", () => {
    renderDetail()
    expect(screen.queryByText(/已使用/)).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "✅ 今天用到了" }))

    expect(screen.getByText(/已使用 1 次/)).toBeInTheDocument()
  })
})

describe("TipDetail 使用记录与撤销", () => {
  it("按日期展示使用记录并支持撤销上次使用", () => {
    const today = new Date()
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1, 9, 0, 0).getTime()
    const todayMorning = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 8, 0, 0).getTime()
    const todayEvening = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 20, 0, 0).getTime()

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
          lastUsedAt: todayEvening,
          usageLog: [yesterday, todayMorning, todayEvening],
          createdAt: 1,
          updatedAt: 1,
        },
      ])
    )

    renderDetail("tip-used")

    const region = screen.getByRole("region", { name: "使用记录" })
    expect(within(region).getByText(formatDate(todayEvening))).toBeInTheDocument()
    expect(within(region).getByText(formatDate(yesterday))).toBeInTheDocument()
    expect(within(region).getByText("× 2")).toBeInTheDocument()

    fireEvent.click(within(region).getByRole("button", { name: "撤销上次使用" }))

    expect(screen.getByText(/已使用 2 次/)).toBeInTheDocument()
    expect(within(screen.getByRole("region", { name: "使用记录" })).queryByText("× 2")).not.toBeInTheDocument()

    const stored = JSON.parse(localStorage.getItem("ls_tips"))[0]
    expect(stored.usageCount).toBe(2)
    expect(stored.usageLog).toEqual([yesterday, todayMorning])
    expect(stored.lastUsedAt).toBe(todayMorning)
  })
})

describe("TipDetail 创建副本", () => {
  it("以当前技巧为模板创建副本并跳转到副本详情", () => {
    renderDetail("tip-1")

    fireEvent.click(screen.getByRole("button", { name: "创建副本" }))

    expect(screen.getByRole("heading", { name: "柠檬除水垢（副本）" })).toBeInTheDocument()
    const stored = JSON.parse(localStorage.getItem("ls_tips"))
    const copies = stored.filter((t) => t.title.startsWith("柠檬除水垢"))
    expect(copies).toHaveLength(2)
    expect(copies.find((t) => t.id === "tip-1").starred).toBe(true)
  })
})

describe("TipDetail 最近浏览", () => {
  it("打开详情页时记录到最近浏览", async () => {
    renderDetail("tip-2")

    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem("ls_recent_tips"))).toEqual(["tip-2"])
    })
  })

  it("技巧不存在时不记录浏览", async () => {
    renderDetail("not-exist")

    expect(screen.getByText("技巧不存在")).toBeInTheDocument()
    await waitFor(() => {
      expect(localStorage.getItem("ls_recent_tips")).toBeNull()
    })
  })
})

describe("TipDetail 置顶", () => {
  it("可在详情页切换置顶状态", () => {
    renderDetail("tip-1")

    const pinButton = screen.getByRole("button", { name: "📌 置顶" })
    expect(pinButton).toHaveAttribute("aria-pressed", "false")

    fireEvent.click(pinButton)

    expect(screen.getByRole("button", { name: "📌 已置顶" })).toHaveAttribute("aria-pressed", "true")
    expect(JSON.parse(localStorage.getItem("ls_tips")).find((t) => t.id === "tip-1").pinned).toBe(true)

    fireEvent.click(screen.getByRole("button", { name: "📌 已置顶" }))

    expect(JSON.parse(localStorage.getItem("ls_tips")).find((t) => t.id === "tip-1").pinned).toBe(false)
  })
})

describe("TipDetail 步骤清单", () => {
  beforeEach(() => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "tip-checklist",
          title: "步骤清单技巧",
          content: "内容",
          categoryId: null,
          tagIds: [],
          steps: ["第一步", "第二步"],
          starred: false,
          createdAt: 2,
          updatedAt: 2,
        },
      ])
    )
  })

  it("勾选步骤后更新完成进度并持久化", () => {
    renderDetail("tip-checklist")

    expect(screen.getByText("已完成 0/2")).toBeInTheDocument()

    const first = screen.getByRole("button", { name: "第一步" })
    expect(first).toHaveAttribute("aria-pressed", "false")

    fireEvent.click(first)

    expect(screen.getByText("已完成 1/2")).toBeInTheDocument()
    expect(first).toHaveAttribute("aria-pressed", "true")
    expect(JSON.parse(localStorage.getItem("ls_step_progress"))).toEqual({
      "tip-checklist": [0],
    })

    fireEvent.click(first)

    expect(screen.getByText("已完成 0/2")).toBeInTheDocument()
    expect(localStorage.getItem("ls_step_progress")).toBeNull()
  })

  it("重新打开时恢复上次的勾选进度", () => {
    localStorage.setItem("ls_step_progress", JSON.stringify({ "tip-checklist": [1] }))

    renderDetail("tip-checklist")

    expect(screen.getByText("已完成 1/2")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "第二步" })).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByRole("button", { name: "第一步" })).toHaveAttribute("aria-pressed", "false")
  })

  it("全部完成后可记录这次使用并重置清单", () => {
    renderDetail("tip-checklist")

    fireEvent.click(screen.getByRole("button", { name: "第一步" }))
    fireEvent.click(screen.getByRole("button", { name: "第二步" }))

    const banner = screen.getByRole("status")
    expect(banner).toHaveTextContent("全部步骤已完成")

    fireEvent.click(within(banner).getByRole("button", { name: /记录这次使用/ }))

    expect(screen.getByText(/已使用 1 次/)).toBeInTheDocument()
    expect(screen.getByText("已完成 0/2")).toBeInTheDocument()
    expect(localStorage.getItem("ls_step_progress")).toBeNull()

    const stored = JSON.parse(localStorage.getItem("ls_tips")).find((t) => t.id === "tip-checklist")
    expect(stored.usageCount).toBe(1)
  })

  it("可重置已勾选的步骤", () => {
    localStorage.setItem("ls_step_progress", JSON.stringify({ "tip-checklist": [0, 1] }))

    renderDetail("tip-checklist")

    fireEvent.click(screen.getByRole("button", { name: "重置" }))

    expect(screen.getByText("已完成 0/2")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "重置" })).not.toBeInTheDocument()
    expect(localStorage.getItem("ls_step_progress")).toBeNull()
  })
})
