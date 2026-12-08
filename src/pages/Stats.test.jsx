import { beforeEach, describe, expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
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

describe("Stats 近 5 周活跃热力图", () => {
  it("汇总近 5 周新增与使用次数并展示热力图", () => {
    const now = Date.now()
    const day = 24 * 60 * 60 * 1000

    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "new-today",
          title: "今天新增并使用",
          content: "",
          categoryId: null,
          tagIds: [],
          starred: false,
          usageCount: 1,
          lastUsedAt: now,
          usageLog: [now],
          createdAt: now,
          updatedAt: now,
        },
        {
          id: "old-used-today",
          title: "很久以前创建",
          content: "",
          categoryId: null,
          tagIds: [],
          starred: false,
          usageCount: 1,
          lastUsedAt: now,
          usageLog: [now],
          createdAt: now - 40 * day,
          updatedAt: now,
        },
      ])
    )

    renderStats()

    expect(screen.getByRole("img", { name: /近 5 周活跃热力图/ })).toBeInTheDocument()
    expect(screen.getByText("近 5 周新增 1 条 · 使用 2 次")).toBeInTheDocument()
    expect(screen.getByText("活跃 1 天")).toBeInTheDocument()
  })

  it("近 5 周没有活动时给出提示", () => {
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
          createdAt: Date.now() - 60 * 24 * 60 * 60 * 1000,
          updatedAt: Date.now() - 60 * 24 * 60 * 60 * 1000,
        },
      ])
    )

    renderStats()

    expect(screen.getByText("近 5 周还没有新增或使用记录。")).toBeInTheDocument()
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
})

