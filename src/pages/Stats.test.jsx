import { beforeEach, describe, expect, it } from "vitest"
import { fireEvent, render, screen, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { AppProvider } from "../context/AppContext"
import Stats from "./Stats"

beforeEach(() => {
  localStorage.clear()
})

function renderStats() {
  return render(
    <MemoryRouter>
      <AppProvider>
        <Stats />
      </AppProvider>
    </MemoryRouter>
  )
}

describe("Stats 分类分布", () => {
  it("按全部技巧计算占比，并展示未分类与未使用分类", () => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "t1",
          title: "分类技巧一",
          content: "",
          categoryId: "cat-1",
          tagIds: [],
          starred: false,
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: "t2",
          title: "分类技巧二",
          content: "",
          categoryId: "cat-1",
          tagIds: [],
          starred: false,
          createdAt: 2,
          updatedAt: 2,
        },
        {
          id: "t3",
          title: "失效分类技巧",
          content: "",
          categoryId: "missing-cat",
          tagIds: [],
          starred: false,
          createdAt: 3,
          updatedAt: 3,
        },
      ])
    )

    renderStats()

    expect(screen.getByText("2 / 3")).toBeInTheDocument()
    expect(screen.getByText("1 / 3")).toBeInTheDocument()
    expect(screen.getByText("📥 未分类")).toBeInTheDocument()
  })
})

describe("Stats 分类使用分布", () => {
  function makeTip(overrides) {
    return {
      id: "t",
      title: "技巧",
      content: "",
      categoryId: null,
      tagIds: [],
      starred: false,
      createdAt: 1,
      updatedAt: 1,
      ...overrides,
    }
  }

  it("可切换为按使用次数统计并重新排序", () => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        makeTip({ id: "t1", categoryId: "cat-1", createdAt: 1 }),
        makeTip({ id: "t2", categoryId: "cat-1", usageCount: 1, createdAt: 2 }),
        makeTip({ id: "t3", categoryId: "cat-1", usageCount: 1, createdAt: 3 }),
        makeTip({ id: "t4", categoryId: "cat-2", usageCount: 5, createdAt: 4 }),
        makeTip({ id: "t5", categoryId: null, usageCount: 1, createdAt: 5 }),
        makeTip({ id: "t6", categoryId: null, createdAt: 6 }),
      ])
    )
    renderStats()

    fireEvent.click(screen.getByRole("button", { name: "按使用次数" }))

    expect(screen.getByRole("button", { name: "按使用次数" })).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByRole("button", { name: "按技巧数" })).toHaveAttribute("aria-pressed", "false")

    const summary = screen.getByText("按使用次数统计 · 累计 8 次使用")
    const card = summary.closest("div")
    const names = within(card)
      .getAllByText((content) => content.includes("清洁妙招") || content.includes("收纳整理"))
      .map((el) => el.textContent)
    expect(names).toEqual(["📦 收纳整理", "🧹 清洁妙招"])
    expect(within(card).getByText("5 次")).toBeInTheDocument()
    expect(within(card).getByText(/1 条技巧/)).toBeInTheDocument()
    expect(within(card).getByText("2 次")).toBeInTheDocument()
    expect(within(card).getByText(/3 条技巧/)).toBeInTheDocument()
    expect(within(card).getByText("📥 未分类")).toBeInTheDocument()
    expect(within(card).getByText("1 次")).toBeInTheDocument()
    expect(within(card).getByText(/2 条技巧/)).toBeInTheDocument()
    expect(within(card).queryByText("3 / 6")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "按技巧数" }))
    expect(screen.getByText("3 / 6")).toBeInTheDocument()
    expect(screen.getByText("1 / 6")).toBeInTheDocument()
    expect(screen.getByText("2 / 6")).toBeInTheDocument()
  })

  it("没有任何使用记录时给出空状态提示", () => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([makeTip({ id: "t1", categoryId: "cat-1" })])
    )
    renderStats()

    fireEvent.click(screen.getByRole("button", { name: "按使用次数" }))

    expect(
      screen.getByText("还没有使用记录，在技巧里点“今天用到了”后就能看到各分类的使用情况。")
    ).toBeInTheDocument()
    expect(screen.queryByText(/按使用次数统计/)).not.toBeInTheDocument()
  })
})

describe("Stats 数据健康", () => {
  it("提供未分类、无标签与回收站入口", () => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "t1",
          title: "既无分类也无标签",
          content: "",
          categoryId: null,
          tagIds: [],
          starred: false,
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: "t2",
          title: "已删除技巧",
          content: "",
          categoryId: null,
          tagIds: [],
          starred: false,
          deletedAt: 2,
          createdAt: 2,
          updatedAt: 2,
        },
      ])
    )

    renderStats()

    expect(screen.getByRole("link", { name: /未分类技巧/ })).toHaveAttribute("href", "/?cat=__none__")
    expect(screen.getByRole("link", { name: /无标签技巧/ })).toHaveAttribute("href", "/?untagged=1")
    expect(screen.getByRole("link", { name: /回收站/ })).toHaveAttribute("href", "/trash")
    expect(screen.getByRole("link", { name: /无标签技巧/ })).toHaveTextContent("1")
    expect(screen.getByRole("link", { name: /回收站/ })).toHaveTextContent("1")
  })

  it("空分类与未使用标签入口直达未使用筛选，且不计入回收站关联", () => {
    localStorage.setItem(
      "ls_categories",
      JSON.stringify([
        { id: "cat-used", name: "在用分类", emoji: "📌", color: "#7EB8A0" },
        { id: "cat-empty", name: "闲置分类", emoji: "📌", color: "#7EB8A0" },
      ])
    )
    localStorage.setItem(
      "ls_tags",
      JSON.stringify([
        { id: "tag-used", name: "在用标签" },
        { id: "tag-unused", name: "闲置标签" },
        { id: "tag-trashed", name: "回收站标签" },
      ])
    )
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        { id: "t1", title: "在用", content: "", categoryId: "cat-used", tagIds: ["tag-used"], createdAt: 1, updatedAt: 1 },
        { id: "t2", title: "已删", content: "", categoryId: "cat-empty", tagIds: ["tag-trashed"], deletedAt: 2, createdAt: 1, updatedAt: 2 },
      ])
    )

    renderStats()

    const catLink = screen.getByRole("link", { name: /空分类/ })
    expect(catLink).toHaveAttribute("href", "/categories?unused=1")
    expect(catLink).toHaveTextContent("1")

    const tagLink = screen.getByRole("link", { name: /未使用标签/ })
    expect(tagLink).toHaveAttribute("href", "/tags?unused=1")
    expect(tagLink).toHaveTextContent("2")
  })
})

describe("Stats 近 7 天活跃度", () => {
  it("汇总最近 7 天的新增与使用次数", () => {
    const now = Date.now()
    const day = 24 * 60 * 60 * 1000

    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "new-today",
          title: "今天新增",
          content: "",
          categoryId: null,
          tagIds: [],
          starred: false,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: "used-today",
          title: "今天使用",
          content: "",
          categoryId: null,
          tagIds: [],
          starred: false,
          usageCount: 1,
          lastUsedAt: now,
          usageLog: [now],
          createdAt: now - 10 * day,
          updatedAt: now,
        },
        {
          id: "old-tip",
          title: "很久以前",
          content: "",
          categoryId: null,
          tagIds: [],
          starred: false,
          createdAt: now - 30 * day,
          updatedAt: now - 30 * day,
        },
      ])
    )

    renderStats()

    expect(screen.getByText("新增 1 条 · 使用 1 次")).toBeInTheDocument()
    expect(screen.getByText("活跃 1 / 7 天")).toBeInTheDocument()
    expect(screen.queryByText(/最近 7 天还没有新增或使用记录/)).not.toBeInTheDocument()
  })

  it("最近 7 天没有活动时给出空状态提示", () => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "old-tip",
          title: "很久以前",
          content: "",
          categoryId: null,
          tagIds: [],
          starred: false,
          createdAt: Date.now() - 30 * 24 * 60 * 60 * 1000,
          updatedAt: Date.now() - 30 * 24 * 60 * 60 * 1000,
        },
      ])
    )

    renderStats()

    expect(screen.getByText("新增 0 条 · 使用 0 次")).toBeInTheDocument()
    expect(screen.getByText("活跃 0 / 7 天")).toBeInTheDocument()
    expect(screen.getByText("最近 7 天还没有新增或使用记录。")).toBeInTheDocument()
  })
})

describe("Stats 连续活跃", () => {
  it("展示当前连续活跃天数与历史最长记录", () => {
    const now = Date.now()
    const day = 24 * 60 * 60 * 1000

    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "today",
          title: "今天新增",
          content: "",
          categoryId: null,
          tagIds: [],
          starred: false,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: "yesterday",
          title: "昨天使用",
          content: "",
          categoryId: null,
          tagIds: [],
          starred: false,
          usageCount: 1,
          lastUsedAt: now - day,
          createdAt: now - 2 * day,
          updatedAt: now,
        },
      ])
    )

    renderStats()

    expect(screen.getByText("连续活跃天数")).toBeInTheDocument()
    expect(screen.getByText("历史最长 3 天")).toBeInTheDocument()
  })
})

describe("Stats 近 12 周活跃热力图", () => {
  it("汇总长期活跃天数与累计次数", () => {
    const now = Date.now()
    const day = 24 * 60 * 60 * 1000

    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "long-term",
          title: "长期使用",
          content: "",
          categoryId: null,
          tagIds: [],
          starred: false,
          usageCount: 3,
          lastUsedAt: now,
          usageLog: [now, now - 3 * day, now - 3 * day],
          createdAt: now - 100 * day,
          updatedAt: now,
        },
      ])
    )

    renderStats()

    expect(screen.getByText("近 12 周活跃")).toBeInTheDocument()
    expect(screen.getByText("活跃 2 天 · 累计 3 次")).toBeInTheDocument()
    expect(
      screen.getByRole("img", { name: "近 12 周活跃热力图：2 天有记录，共 3 次" })
    ).toBeInTheDocument()
  })

  it("长期没有活动时给出空状态提示", () => {
    const day = 24 * 60 * 60 * 1000

    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "ancient",
          title: "很久以前新增",
          content: "",
          categoryId: null,
          tagIds: [],
          starred: false,
          createdAt: Date.now() - 100 * day,
          updatedAt: Date.now() - 100 * day,
        },
      ])
    )

    renderStats()

    expect(screen.getByText("活跃 0 天 · 累计 0 次")).toBeInTheDocument()
    expect(
      screen.getByText("近 12 周还没有活动记录，新增或用一次技巧就会点亮一格。")
    ).toBeInTheDocument()
  })
})

describe("Stats 使用状态入口", () => {
  it("提供从未使用技巧的筛选入口", () => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "used",
          title: "用过",
          content: "",
          categoryId: null,
          tagIds: [],
          starred: false,
          usageCount: 2,
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: "never",
          title: "没用过",
          content: "",
          categoryId: null,
          tagIds: [],
          starred: false,
          usageCount: 0,
          createdAt: 2,
          updatedAt: 2,
        },
      ])
    )

    renderStats()

    const link = screen.getByRole("link", { name: /从未使用技巧/ })
    expect(link).toHaveAttribute("href", "/?usage=never")
    expect(link).toHaveTextContent("1")
  })

  it("提供久未使用技巧的筛选入口与数量", () => {
    const day = 86400000
    const now = Date.now()

    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "stale",
          title: "很久没用",
          content: "",
          categoryId: null,
          tagIds: [],
          starred: false,
          usageCount: 2,
          lastUsedAt: now - 40 * day,
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: "fresh",
          title: "最近用过",
          content: "",
          categoryId: null,
          tagIds: [],
          starred: false,
          usageCount: 1,
          lastUsedAt: now - 2 * day,
          createdAt: 2,
          updatedAt: 2,
        },
        {
          id: "never",
          title: "没用过",
          content: "",
          categoryId: null,
          tagIds: [],
          starred: false,
          usageCount: 0,
          createdAt: 3,
          updatedAt: 3,
        },
      ])
    )

    renderStats()

    const link = screen.getByRole("link", { name: /久未使用技巧/ })
    expect(link).toHaveAttribute("href", "/?usage=stale")
    expect(link).toHaveTextContent("1")
  })
})
