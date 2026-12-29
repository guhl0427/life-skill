import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, fireEvent, within } from "@testing-library/react"
import { MemoryRouter, Routes, Route } from "react-router-dom"
import { AppProvider } from "../context/AppContext"
import { downloadTipsMarkdown } from "../utils/exportTip"
import Home from "./Home"

vi.mock("../utils/exportTip", () => ({
  downloadTipsMarkdown: vi.fn(),
}))

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
})

function renderHome(initialEntries = ["/"]) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AppProvider>
        <Home />
      </AppProvider>
    </MemoryRouter>
  )
}

function renderHomeWithDetail(initialEntries = ["/"]) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AppProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/tips/:id" element={<div>技巧详情页</div>} />
        </Routes>
      </AppProvider>
    </MemoryRouter>
  )
}

function cardGrid() {
  return document.querySelector(".tip-grid")
}

describe("Home 筛选", () => {
  it("点击全部时同时清除分类和收藏筛选", () => {
    renderHome(["/?cat=cat-1&starred=1"])

    expect(within(cardGrid()).getByText("柠檬除水垢")).toBeInTheDocument()
    expect(within(cardGrid()).queryByText("香蕉保鲜法")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "全部" }))

    expect(within(cardGrid()).getByText("香蕉保鲜法")).toBeInTheDocument()
  })
})

describe("Home 卡片点击", () => {
  it("点击卡片空白区域进入详情页", () => {
    renderHomeWithDetail()

    const card = within(cardGrid()).getByText("柠檬除水垢").closest(".tip-card")
    fireEvent.click(card)

    expect(screen.getByText("技巧详情页")).toBeInTheDocument()
  })
})

describe("Home 排序", () => {
  it("按最近更新排序", () => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "tip-a",
          title: "新近编辑",
          content: "内容",
          categoryId: null,
          tagIds: [],
          starred: false,
          createdAt: 1000,
          updatedAt: 3000,
        },
        {
          id: "tip-b",
          title: "刚创建未编辑",
          content: "内容",
          categoryId: null,
          tagIds: [],
          starred: false,
          createdAt: 2000,
          updatedAt: 2000,
        },
      ])
    )
    renderHome()

    fireEvent.click(screen.getByLabelText("排序方式"))
    fireEvent.click(screen.getByRole("option", { name: "最近更新" }))

    const titles = screen.getAllByRole("heading", { level: 3 }).map((el) => el.textContent)
    expect(titles).toEqual(["新近编辑", "刚创建未编辑"])
  })
})

describe("Home 回收站", () => {
  it("删除后移入回收站并可撤销", () => {
    renderHome()

    const card = within(cardGrid()).getByText("柠檬除水垢").closest(".tip-card")
    fireEvent.click(within(card).getByRole("button", { name: "更多操作" }))
    fireEvent.click(within(card).getByRole("button", { name: "删除" }))
    fireEvent.click(screen.getByRole("button", { name: "确认删除" }))

    expect(within(cardGrid()).queryByText("柠檬除水垢")).not.toBeInTheDocument()
    expect(screen.getByRole("status")).toHaveTextContent("已移入回收站")

    fireEvent.click(screen.getByRole("button", { name: "撤销" }))

    expect(within(cardGrid()).getByText("柠檬除水垢")).toBeInTheDocument()
  })
})

describe("Home 快捷记录使用", () => {
  it("可在卡片菜单记录使用并撤销", () => {
    renderHome()

    const card = within(cardGrid()).getByText("柠檬除水垢").closest(".tip-card")
    fireEvent.click(within(card).getByRole("button", { name: "更多操作" }))
    fireEvent.click(within(card).getByRole("button", { name: "今天用到了" }))

    const stored = JSON.parse(localStorage.getItem("ls_tips"))
    expect(stored.find((t) => t.id === "tip-1").usageCount).toBe(1)
    expect(screen.getByRole("status")).toHaveTextContent("已记录「柠檬除水垢」的使用")

    fireEvent.click(screen.getByRole("button", { name: "撤销" }))

    const undone = JSON.parse(localStorage.getItem("ls_tips"))
    expect(undone.find((t) => t.id === "tip-1").usageCount).toBe(0)
    expect(screen.getByRole("status")).toHaveTextContent("已撤销使用记录")
  })

  it("每日推荐可直接记录使用", () => {
    renderHome()

    fireEvent.click(screen.getByRole("button", { name: /今天用到了/ }))

    const stored = JSON.parse(localStorage.getItem("ls_tips"))
    const used = stored.filter((tip) => (tip.usageCount || 0) === 1)
    expect(used).toHaveLength(1)
    expect(screen.getByText("· 已用过 1 次")).toBeInTheDocument()
  })
})

describe("Home 创建副本", () => {
  it("可从卡片菜单创建副本并进入副本详情", () => {
    renderHomeWithDetail()

    const card = within(cardGrid()).getByText("柠檬除水垢").closest(".tip-card")
    fireEvent.click(within(card).getByRole("button", { name: "更多操作" }))
    fireEvent.click(within(card).getByRole("button", { name: "创建副本" }))

    expect(screen.getByText("技巧详情页")).toBeInTheDocument()
    const stored = JSON.parse(localStorage.getItem("ls_tips"))
    const copy = stored.find((t) => t.title === "柠檬除水垢（副本）")
    expect(copy).toBeTruthy()
    expect(copy.starred).toBe(false)
    expect(copy.usageCount).toBe(0)
  })
})

describe("Home 最常用排序", () => {
  it("按使用次数降序排列并展示次数", () => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "tip-a",
          title: "偶尔使用",
          content: "内容",
          categoryId: null,
          tagIds: [],
          starred: false,
          usageCount: 1,
          lastUsedAt: 1000,
          createdAt: 1000,
          updatedAt: 1000,
        },
        {
          id: "tip-b",
          title: "经常使用",
          content: "内容",
          categoryId: null,
          tagIds: [],
          starred: false,
          usageCount: 3,
          lastUsedAt: 2000,
          createdAt: 2000,
          updatedAt: 2000,
        },
      ])
    )
    renderHome(["/?sort=most"])

    const titles = screen.getAllByRole("heading", { level: 3 }).map((el) => el.textContent)
    expect(titles).toEqual(["经常使用", "偶尔使用"])
    expect(screen.getByText("· 用过 3 次")).toBeInTheDocument()
  })
})

describe("Home 标签筛选", () => {
  it("按标签筛选并与分类组合", () => {
    renderHome(["/?tag=tag-1"])

    expect(within(cardGrid()).getByText("柠檬除水垢")).toBeInTheDocument()
    expect(within(cardGrid()).getByText("香蕉保鲜法")).toBeInTheDocument()
    expect(within(cardGrid()).queryByText("衣服折叠法省空间")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "清除标签筛选：省钱" })).toBeInTheDocument()
  })

  it("标签与分类同时生效", () => {
    renderHome(["/?tag=tag-1&cat=cat-1"])

    expect(within(cardGrid()).getByText("柠檬除水垢")).toBeInTheDocument()
    expect(within(cardGrid()).queryByText("香蕉保鲜法")).not.toBeInTheDocument()
  })

  it("点击全部可清除标签筛选", () => {
    renderHome(["/?tag=tag-1"])
    expect(within(cardGrid()).queryByText("衣服折叠法省空间")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "全部" }))

    expect(within(cardGrid()).getByText("衣服折叠法省空间")).toBeInTheDocument()
  })

  it("卡片上的标签可点击进入标签筛选", () => {
    renderHome()

    fireEvent.click(screen.getAllByRole("link", { name: "#省钱" })[0])

    expect(screen.getByRole("button", { name: "清除标签筛选：省钱" })).toBeInTheDocument()
  })
})

describe("Home 多标签筛选", () => {
  beforeEach(() => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "multi-a",
          title: "双标签技巧",
          content: "内容",
          categoryId: null,
          tagIds: ["tag-1", "tag-6"],
          starred: false,
          createdAt: 3,
          updatedAt: 3,
        },
        {
          id: "multi-b",
          title: "仅省钱标签",
          content: "内容",
          categoryId: null,
          tagIds: ["tag-1"],
          starred: false,
          createdAt: 2,
          updatedAt: 2,
        },
        {
          id: "multi-c",
          title: "仅冷知识标签",
          content: "内容",
          categoryId: null,
          tagIds: ["tag-6"],
          starred: false,
          createdAt: 1,
          updatedAt: 1,
        },
      ])
    )
  })

  it("多个标签同时生效时只展示同时包含这些标签的技巧", () => {
    renderHome(["/?tag=tag-1&tag=tag-6"])

    expect(within(cardGrid()).getByText("双标签技巧")).toBeInTheDocument()
    expect(within(cardGrid()).queryByText("仅省钱标签")).not.toBeInTheDocument()
    expect(within(cardGrid()).queryByText("仅冷知识标签")).not.toBeInTheDocument()
  })

  it("在标签面板中可继续追加标签筛选", () => {
    renderHome(["/?tag=tag-1"])
    expect(within(cardGrid()).getByText("双标签技巧")).toBeInTheDocument()
    expect(within(cardGrid()).getByText("仅省钱标签")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /🏷️ 标签/ }))
    const panel = screen.getByRole("group", { name: "标签筛选" })
    fireEvent.click(within(panel).getByRole("button", { name: /#冷知识/ }))

    expect(within(cardGrid()).getByText("双标签技巧")).toBeInTheDocument()
    expect(within(cardGrid()).queryByText("仅省钱标签")).not.toBeInTheDocument()
  })

  it("可单独清除某个已选标签", () => {
    renderHome(["/?tag=tag-1&tag=tag-6"])

    fireEvent.click(screen.getByRole("button", { name: "清除标签筛选：省钱" }))

    expect(within(cardGrid()).getByText("双标签技巧")).toBeInTheDocument()
    expect(within(cardGrid()).getByText("仅冷知识标签")).toBeInTheDocument()
    expect(within(cardGrid()).queryByText("仅省钱标签")).not.toBeInTheDocument()
  })
})

describe("Home 标签匹配方式", () => {
  beforeEach(() => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "multi-a",
          title: "双标签技巧",
          content: "内容",
          categoryId: null,
          tagIds: ["tag-1", "tag-6"],
          starred: false,
          createdAt: 3,
          updatedAt: 3,
        },
        {
          id: "multi-b",
          title: "仅省钱标签",
          content: "内容",
          categoryId: null,
          tagIds: ["tag-1"],
          starred: false,
          createdAt: 2,
          updatedAt: 2,
        },
        {
          id: "multi-c",
          title: "仅冷知识标签",
          content: "内容",
          categoryId: null,
          tagIds: ["tag-6"],
          starred: false,
          createdAt: 1,
          updatedAt: 1,
        },
      ])
    )
  })

  it("任一模式展示包含任意一个选中标签的技巧", () => {
    renderHome(["/?tag=tag-1&tag=tag-6&tagMode=any"])

    expect(within(cardGrid()).getByText("双标签技巧")).toBeInTheDocument()
    expect(within(cardGrid()).getByText("仅省钱标签")).toBeInTheDocument()
    expect(within(cardGrid()).getByText("仅冷知识标签")).toBeInTheDocument()
  })

  it("在标签面板中可切换为任一满足", () => {
    renderHome(["/?tag=tag-1&tag=tag-6"])
    expect(within(cardGrid()).queryByText("仅省钱标签")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /🏷️ 标签/ }))
    const modes = screen.getByRole("group", { name: "标签匹配方式" })
    fireEvent.click(within(modes).getByRole("button", { name: "任一满足" }))

    expect(within(cardGrid()).getByText("仅省钱标签")).toBeInTheDocument()
    expect(within(cardGrid()).getByText("仅冷知识标签")).toBeInTheDocument()
    expect(within(modes).getByRole("button", { name: "任一满足" })).toHaveAttribute(
      "aria-pressed",
      "true"
    )
  })

  it("剩余标签少于两个时不再展示匹配方式", () => {
    renderHome(["/?tag=tag-1&tag=tag-6&tagMode=any"])

    fireEvent.click(screen.getByRole("button", { name: "清除标签筛选：省钱" }))
    fireEvent.click(screen.getByRole("button", { name: /🏷️ 标签/ }))

    expect(screen.queryByRole("group", { name: "标签匹配方式" })).not.toBeInTheDocument()
    expect(within(cardGrid()).getByText("仅冷知识标签")).toBeInTheDocument()
  })
})

describe("Home 批量操作", () => {
  it("批量设置分类", () => {
    renderHome()

    fireEvent.click(screen.getByRole("button", { name: "批量选择" }))
    fireEvent.click(screen.getByRole("button", { name: "选择 柠檬除水垢" }))
    fireEvent.click(screen.getByLabelText("批量设置分类"))
    fireEvent.click(screen.getByRole("option", { name: /收纳整理/ }))
    fireEvent.click(screen.getByRole("button", { name: "应用分类" }))

    const stored = JSON.parse(localStorage.getItem("ls_tips"))
    expect(stored.find((t) => t.id === "tip-1").categoryId).toBe("cat-2")
  })

  it("批量模式下点击卡片可切换选中", () => {
    renderHome()

    fireEvent.click(screen.getByRole("button", { name: "批量选择" }))
    fireEvent.click(within(cardGrid()).getByText("柠檬除水垢"))
    expect(screen.getByText("已选 1 条")).toBeInTheDocument()

    fireEvent.click(within(cardGrid()).getByText("柠檬除水垢"))
    expect(screen.getByText("已选 0 条")).toBeInTheDocument()
  })

  it("批量删除移入回收站", () => {
    renderHome()

    fireEvent.click(screen.getByRole("button", { name: "批量选择" }))
    fireEvent.click(screen.getByRole("button", { name: "选择 柠檬除水垢" }))
    fireEvent.click(screen.getByRole("button", { name: "选择 香蕉保鲜法" }))
    fireEvent.click(screen.getByRole("button", { name: "批量删除" }))
    fireEvent.click(screen.getByRole("button", { name: "确认删除" }))

    expect(within(cardGrid()).queryByText("柠檬除水垢")).not.toBeInTheDocument()
    expect(within(cardGrid()).queryByText("香蕉保鲜法")).not.toBeInTheDocument()

    const stored = JSON.parse(localStorage.getItem("ls_tips"))
    expect(stored.find((t) => t.id === "tip-1").deletedAt).toBeGreaterThan(0)
    expect(stored.find((t) => t.id === "tip-4").deletedAt).toBeGreaterThan(0)
  })
})

describe("Home 批量操作撤销", () => {
  beforeEach(() => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "b1",
          title: "技巧一",
          content: "内容一",
          categoryId: "cat-1",
          tagIds: ["tag-1"],
          starred: false,
          createdAt: 1000,
          updatedAt: 1000,
        },
        {
          id: "b2",
          title: "技巧二",
          content: "内容二",
          categoryId: null,
          tagIds: [],
          starred: true,
          createdAt: 2000,
          updatedAt: 2000,
        },
      ])
    )
  })

  const selectBoth = () => {
    fireEvent.click(screen.getByRole("button", { name: "批量选择" }))
    fireEvent.click(screen.getByRole("button", { name: "选择 技巧一" }))
    fireEvent.click(screen.getByRole("button", { name: "选择 技巧二" }))
  }

  const storedTips = () => JSON.parse(localStorage.getItem("ls_tips"))

  it("批量设置分类后可撤销并恢复原分类与更新时间", () => {
    renderHome()
    selectBoth()

    fireEvent.click(screen.getByLabelText("批量设置分类"))
    fireEvent.click(screen.getByRole("option", { name: /厨房技巧/ }))
    fireEvent.click(screen.getByRole("button", { name: "应用分类" }))

    expect(storedTips().find((t) => t.id === "b1")).toMatchObject({ categoryId: "cat-3" })
    expect(storedTips().find((t) => t.id === "b2")).toMatchObject({ categoryId: "cat-3" })
    expect(screen.getByRole("status")).toHaveTextContent("已更新 2 条技巧的分类")

    fireEvent.click(screen.getByRole("button", { name: "撤销" }))

    expect(storedTips().find((t) => t.id === "b1")).toMatchObject({ categoryId: "cat-1", updatedAt: 1000 })
    expect(storedTips().find((t) => t.id === "b2")).toMatchObject({ categoryId: null, updatedAt: 2000 })
    expect(screen.getByRole("status")).toHaveTextContent("已撤销对 2 条技巧的修改")
    expect(screen.queryByRole("button", { name: "撤销" })).not.toBeInTheDocument()
  })

  it("批量添加标签时跳过已有标签并只统计实际变更，撤销后恢复原标签", () => {
    renderHome()
    selectBoth()

    fireEvent.click(screen.getByLabelText("批量选择标签"))
    fireEvent.click(screen.getByRole("option", { name: "#省钱" }))
    fireEvent.click(screen.getByRole("button", { name: "添加标签" }))

    expect(storedTips().find((t) => t.id === "b1").tagIds).toEqual(["tag-1"])
    expect(storedTips().find((t) => t.id === "b2").tagIds).toEqual(["tag-1"])
    expect(screen.getByRole("status")).toHaveTextContent("已为 1 条技巧添加标签")

    fireEvent.click(screen.getByRole("button", { name: "撤销" }))

    expect(storedTips().find((t) => t.id === "b1")).toMatchObject({ tagIds: ["tag-1"], updatedAt: 1000 })
    expect(storedTips().find((t) => t.id === "b2")).toMatchObject({ tagIds: [], updatedAt: 2000 })
  })

  it("批量移除标签时跳过不含该标签的技巧并保留其余标签，撤销后恢复原标签", () => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "r1",
          title: "双标签技巧",
          content: "内容",
          categoryId: null,
          tagIds: ["tag-1", "tag-6"],
          starred: false,
          createdAt: 1000,
          updatedAt: 1100,
        },
        {
          id: "r2",
          title: "不含省钱标签",
          content: "内容",
          categoryId: null,
          tagIds: ["tag-6"],
          starred: false,
          createdAt: 2000,
          updatedAt: 2100,
        },
      ])
    )
    renderHome()
    fireEvent.click(screen.getByRole("button", { name: "批量选择" }))
    fireEvent.click(screen.getByRole("button", { name: "选择 双标签技巧" }))
    fireEvent.click(screen.getByRole("button", { name: "选择 不含省钱标签" }))

    fireEvent.click(screen.getByLabelText("批量选择标签"))
    fireEvent.click(screen.getByRole("option", { name: "#省钱" }))
    fireEvent.click(screen.getByRole("button", { name: "移除标签" }))

    expect(storedTips().find((t) => t.id === "r1").tagIds).toEqual(["tag-6"])
    expect(storedTips().find((t) => t.id === "r2")).toMatchObject({ tagIds: ["tag-6"], updatedAt: 2100 })
    expect(screen.getByRole("status")).toHaveTextContent("已为 1 条技巧移除标签")
    expect(screen.queryByRole("button", { name: "移除标签" })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "撤销" }))

    expect(storedTips().find((t) => t.id === "r1")).toMatchObject({
      tagIds: ["tag-1", "tag-6"],
      updatedAt: 1100,
    })
    expect(storedTips().find((t) => t.id === "r2")).toMatchObject({
      tagIds: ["tag-6"],
      updatedAt: 2100,
    })
    expect(screen.getByRole("status")).toHaveTextContent("已撤销对 1 条技巧的修改")
  })

  it("所选技巧都不含目标标签时给出提示且不改动数据", () => {
    renderHome()
    fireEvent.click(screen.getByRole("button", { name: "批量选择" }))
    fireEvent.click(screen.getByRole("button", { name: "选择 技巧二" }))

    fireEvent.click(screen.getByLabelText("批量选择标签"))
    fireEvent.click(screen.getByRole("option", { name: "#省钱" }))

    const removeButton = screen.getByRole("button", { name: "移除标签" })
    expect(removeButton).toBeEnabled()
    fireEvent.click(removeButton)

    expect(screen.getByRole("status")).toHaveTextContent("选中的技巧都没有该标签")
    expect(screen.queryByRole("button", { name: "撤销" })).not.toBeInTheDocument()
    expect(storedTips().find((t) => t.id === "b2")).toMatchObject({ tagIds: [], updatedAt: 2000 })
    expect(screen.getByText("已选 1 条")).toBeInTheDocument()
  })

  it("批量收藏只处理未收藏的技巧并可撤销", () => {
    renderHome()
    selectBoth()

    const batchStar = screen
      .getAllByRole("button", { name: "收藏" })
      .find((el) => !el.getAttribute("aria-label"))
    fireEvent.click(batchStar)

    expect(storedTips().find((t) => t.id === "b1").starred).toBe(true)
    expect(storedTips().find((t) => t.id === "b2").starred).toBe(true)
    expect(screen.getByRole("status")).toHaveTextContent("已收藏 1 条技巧")

    fireEvent.click(screen.getByRole("button", { name: "撤销" }))

    expect(storedTips().find((t) => t.id === "b1")).toMatchObject({ starred: false, updatedAt: 1000 })
    expect(storedTips().find((t) => t.id === "b2")).toMatchObject({ starred: true, updatedAt: 2000 })
  })

  it("批量删除后撤销可恢复全部技巧", () => {
    renderHome()
    selectBoth()

    fireEvent.click(screen.getByRole("button", { name: "批量删除" }))
    fireEvent.click(screen.getByRole("button", { name: "确认删除" }))

    expect(screen.queryByText("技巧一")).not.toBeInTheDocument()
    expect(screen.queryByText("技巧二")).not.toBeInTheDocument()
    expect(screen.getByRole("status")).toHaveTextContent("已将 2 条技巧移入回收站")

    fireEvent.click(screen.getByRole("button", { name: "撤销" }))

    expect(within(cardGrid()).getByText("技巧一")).toBeInTheDocument()
    expect(within(cardGrid()).getByText("技巧二")).toBeInTheDocument()
    expect(storedTips().every((t) => !t.deletedAt)).toBe(true)
    expect(screen.getByRole("status")).toHaveTextContent("已恢复 2 条技巧")
  })

  it("所选技巧的分类没有变化时给出提示且不进入撤销流程", () => {
    renderHome()
    fireEvent.click(screen.getByRole("button", { name: "批量选择" }))
    fireEvent.click(screen.getByRole("button", { name: "选择 技巧二" }))

    fireEvent.click(screen.getByLabelText("批量设置分类"))
    fireEvent.click(screen.getByRole("option", { name: "未分类" }))
    fireEvent.click(screen.getByRole("button", { name: "应用分类" }))

    expect(screen.getByRole("status")).toHaveTextContent("选中的技巧分类没有变化")
    expect(screen.queryByRole("button", { name: "撤销" })).not.toBeInTheDocument()
    expect(storedTips().find((t) => t.id === "b2").updatedAt).toBe(2000)
  })
})

describe("Home 数据健康筛选", () => {
  beforeEach(() => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "t1",
          title: "未分类无标签",
          content: "内容",
          categoryId: null,
          tagIds: [],
          starred: false,
          createdAt: 2,
          updatedAt: 2,
        },
        {
          id: "t2",
          title: "完整技巧",
          content: "内容",
          categoryId: "cat-1",
          tagIds: ["tag-1"],
          starred: false,
          createdAt: 1,
          updatedAt: 1,
        },
      ])
    )
  })

  it("支持未分类筛选", () => {
    renderHome(["/?cat=__none__"])

    expect(within(cardGrid()).getByText("未分类无标签")).toBeInTheDocument()
    expect(within(cardGrid()).queryByText("完整技巧")).not.toBeInTheDocument()
  })

  it("支持无标签筛选", () => {
    renderHome(["/?untagged=1"])

    expect(within(cardGrid()).getByText("未分类无标签")).toBeInTheDocument()
    expect(within(cardGrid()).queryByText("完整技巧")).not.toBeInTheDocument()
  })
})

describe("Home 搜索", () => {
  it("可以通过标签名搜索到技巧", () => {
    renderHome(["/?q=省钱"])

    expect(within(cardGrid()).getByText("香蕉保鲜法")).toBeInTheDocument()
    expect(within(cardGrid()).queryByText("衣服折叠法省空间")).not.toBeInTheDocument()
  })

  it("搜索命中步骤时展示步骤摘要与字段标注", () => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "step-tip",
          title: "厨房去油",
          content: "适用于灶台和墙面",
          steps: ["撒上小苏打静置十分钟", "用湿布擦净"],
          categoryId: null,
          tagIds: [],
          starred: false,
          createdAt: 2,
          updatedAt: 2,
        },
        {
          id: "other-tip",
          title: "冰箱除味",
          content: "放一卷卫生纸",
          steps: ["定期更换"],
          categoryId: null,
          tagIds: [],
          starred: false,
          createdAt: 1,
          updatedAt: 1,
        },
      ])
    )
    renderHome(["/?q=小苏打"])

    expect(within(cardGrid()).getByText("厨房去油")).toBeInTheDocument()
    expect(within(cardGrid()).queryByText("冰箱除味")).not.toBeInTheDocument()
    expect(within(cardGrid()).getByText("步骤")).toBeInTheDocument()
    expect(within(cardGrid()).getByText(/静置十分钟/)).toBeInTheDocument()
  })
})

describe("Home 搜索相关度排序", () => {
  const cardTitles = () =>
    screen.getAllByRole("heading", { level: 3 }).map((el) => el.textContent)

  beforeEach(() => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "title-hit",
          title: "小苏打去油",
          content: "厨房清洁",
          categoryId: null,
          tagIds: [],
          starred: false,
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: "content-hit",
          title: "冰箱除味",
          content: "用一卷卫生纸加小苏打",
          categoryId: null,
          tagIds: [],
          starred: false,
          createdAt: 2,
          updatedAt: 2,
        },
      ])
    )
  })

  it("搜索时默认按相关度把标题命中的技巧排在前面", () => {
    renderHome(["/?q=小苏打"])

    expect(cardTitles()).toEqual(["小苏打去油", "冰箱除味"])
  })

  it("可切换为最新排序并按创建时间排列", () => {
    renderHome(["/?q=小苏打"])

    fireEvent.click(screen.getByLabelText("排序方式"))
    fireEvent.click(screen.getByRole("option", { name: "最新" }))

    expect(cardTitles()).toEqual(["冰箱除味", "小苏打去油"])
  })

  it("没有搜索词时不提供相关度选项", () => {
    renderHome()

    fireEvent.click(screen.getByLabelText("排序方式"))

    expect(screen.queryByRole("option", { name: "相关度" })).not.toBeInTheDocument()
  })

  it("没有搜索词时即使地址带相关度参数也回退为最新", () => {
    renderHome(["/?sort=relevance"])

    expect(cardTitles()).toEqual(["冰箱除味", "小苏打去油"])
  })
})

describe("Home 未完成步骤", () => {
  beforeEach(() => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "step-a",
          title: "煮面三步",
          content: "内容",
          steps: ["烧水", "下面", "出锅"],
          categoryId: null,
          tagIds: [],
          starred: false,
          createdAt: 2,
          updatedAt: 2,
        },
        {
          id: "step-b",
          title: "未开始的技巧",
          content: "内容",
          steps: ["一", "二"],
          categoryId: null,
          tagIds: [],
          starred: false,
          createdAt: 1,
          updatedAt: 1,
        },
      ])
    )
  })

  it("展示进行中的步骤清单并可进入详情继续", () => {
    localStorage.setItem("ls_step_progress", JSON.stringify({ "step-a": [0] }))

    renderHomeWithDetail()

    const region = screen.getByRole("region", { name: "继续未完成的步骤" })
    expect(within(region).getByText("1 条进行中")).toBeInTheDocument()
    const link = within(region).getByRole("link", { name: /煮面三步/ })
    expect(link).toHaveTextContent("1/3 步")
    expect(within(region).queryByText("未开始的技巧")).not.toBeInTheDocument()

    fireEvent.click(link)

    expect(screen.getByText("技巧详情页")).toBeInTheDocument()
  })

  it("没有进行中的步骤时不展示", () => {
    renderHome()

    expect(screen.queryByRole("region", { name: "继续未完成的步骤" })).not.toBeInTheDocument()
  })

  it("筛选状态下不展示进行中的步骤", () => {
    localStorage.setItem("ls_step_progress", JSON.stringify({ "step-a": [0] }))

    renderHome(["/?cat=cat-1"])

    expect(screen.queryByRole("region", { name: "继续未完成的步骤" })).not.toBeInTheDocument()
  })
})

describe("Home 步骤进行中筛选", () => {
  beforeEach(() => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "step-a",
          title: "煮面三步",
          content: "内容",
          steps: ["烧水", "下面", "出锅"],
          categoryId: null,
          tagIds: [],
          starred: false,
          createdAt: 3,
          updatedAt: 3,
        },
        {
          id: "step-b",
          title: "未开始的技巧",
          content: "内容",
          steps: ["一", "二"],
          categoryId: null,
          tagIds: [],
          starred: false,
          createdAt: 2,
          updatedAt: 2,
        },
        {
          id: "step-c",
          title: "已完成的技巧",
          content: "内容",
          steps: ["一", "二"],
          categoryId: null,
          tagIds: [],
          starred: false,
          createdAt: 1,
          updatedAt: 1,
        },
      ])
    )
    localStorage.setItem("ls_step_progress", JSON.stringify({ "step-a": [0], "step-c": [0, 1] }))
  })

  it("通过链接只展示进行中的步骤清单", () => {
    renderHome(["/?steps=active"])

    expect(within(cardGrid()).getByText("煮面三步")).toBeInTheDocument()
    expect(within(cardGrid()).queryByText("未开始的技巧")).not.toBeInTheDocument()
    expect(within(cardGrid()).queryByText("已完成的技巧")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: /进行中/ })).toHaveAttribute("aria-pressed", "true")
  })

  it("在卡片上展示步骤完成进度", () => {
    renderHome()

    const partialCard = within(cardGrid()).getByText("煮面三步").closest(".tip-card")
    expect(within(partialCard).getByText("步骤 1/3")).toBeInTheDocument()

    const untouchedCard = within(cardGrid()).getByText("未开始的技巧").closest(".tip-card")
    expect(within(untouchedCard).queryByText(/步骤/)).not.toBeInTheDocument()
  })

  it("点击进行中可切换筛选，并通过全部恢复", () => {
    renderHome()

    fireEvent.click(screen.getByRole("button", { name: /进行中/ }))

    expect(within(cardGrid()).getByText("煮面三步")).toBeInTheDocument()
    expect(within(cardGrid()).queryByText("已完成的技巧")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: /进行中/ })).toHaveAttribute("aria-pressed", "true")

    fireEvent.click(screen.getByRole("button", { name: "全部" }))

    expect(within(cardGrid()).getByText("已完成的技巧")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /进行中/ })).toHaveAttribute("aria-pressed", "false")
  })
})

describe("Home 最近浏览", () => {  it("按浏览顺序展示最近浏览的技巧并支持清空", () => {
    localStorage.setItem("ls_recent_tips", JSON.stringify(["tip-3", "tip-1"]))

    renderHome()

    const region = screen.getByRole("region", { name: "最近浏览" })
    const links = within(region).getAllByRole("link")
    expect(links).toHaveLength(2)
    expect(links[0]).toHaveTextContent("切洋葱不流泪")
    expect(links[1]).toHaveTextContent("柠檬除水垢")

    fireEvent.click(within(region).getByRole("button", { name: "清空" }))

    expect(screen.queryByRole("region", { name: "最近浏览" })).not.toBeInTheDocument()
    expect(localStorage.getItem("ls_recent_tips")).toBeNull()
  })

  it("筛选状态下不展示最近浏览", () => {
    localStorage.setItem("ls_recent_tips", JSON.stringify(["tip-1"]))

    renderHome(["/?cat=cat-1"])

    expect(screen.queryByRole("region", { name: "最近浏览" })).not.toBeInTheDocument()
  })
})

describe("Home 导出 Markdown", () => {
  it("导出当前筛选结果并提示数量", () => {
    renderHome(["/?q=香蕉"])

    fireEvent.click(screen.getByRole("button", { name: /导出 MD/ }))

    expect(downloadTipsMarkdown).toHaveBeenCalledTimes(1)
    const [exported] = downloadTipsMarkdown.mock.calls[0]
    expect(exported.map((tip) => tip.id)).toEqual(["tip-4"])
    expect(screen.getByRole("status")).toHaveTextContent("已导出 1 条技巧为 Markdown")
  })

  it("没有匹配结果时禁用导出", () => {
    renderHome(["/?q=不存在的关键词"])

    expect(screen.getByRole("button", { name: /导出 MD/ })).toBeDisabled()
    expect(downloadTipsMarkdown).not.toHaveBeenCalled()
  })
})

describe("Home 置顶筛选", () => {
  it("可只看置顶技巧，并通过全部恢复", () => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "pinned-tip",
          title: "置顶技巧",
          content: "内容",
          categoryId: null,
          tagIds: [],
          starred: false,
          pinned: true,
          createdAt: 2,
          updatedAt: 2,
        },
        {
          id: "normal-tip",
          title: "普通技巧",
          content: "内容",
          categoryId: null,
          tagIds: [],
          starred: false,
          pinned: false,
          createdAt: 1,
          updatedAt: 1,
        },
      ])
    )
    renderHome()

    expect(within(cardGrid()).getByText("普通技巧")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "📌 置顶" }))

    expect(within(cardGrid()).getByText("置顶技巧")).toBeInTheDocument()
    expect(within(cardGrid()).queryByText("普通技巧")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "📌 置顶" })).toHaveAttribute("aria-pressed", "true")

    fireEvent.click(screen.getByRole("button", { name: "全部" }))

    expect(within(cardGrid()).getByText("普通技巧")).toBeInTheDocument()
  })
})

describe("Home 久未使用筛选", () => {
  const DAY = 86400000

  beforeEach(() => {
    const now = Date.now()
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "stale-tip",
          title: "久未使用技巧",
          content: "内容",
          categoryId: null,
          tagIds: [],
          starred: false,
          usageCount: 2,
          lastUsedAt: now - 40 * DAY,
          createdAt: 4,
          updatedAt: 4,
        },
        {
          id: "fresh-tip",
          title: "最近用过技巧",
          content: "内容",
          categoryId: null,
          tagIds: [],
          starred: false,
          usageCount: 1,
          lastUsedAt: now - 3 * DAY,
          createdAt: 3,
          updatedAt: 3,
        },
        {
          id: "never-tip",
          title: "从未用过技巧",
          content: "内容",
          categoryId: null,
          tagIds: [],
          starred: false,
          usageCount: 0,
          createdAt: 2,
          updatedAt: 2,
        },
        {
          id: "deleted-stale-tip",
          title: "已删除的久未使用技巧",
          content: "内容",
          categoryId: null,
          tagIds: [],
          starred: false,
          usageCount: 1,
          lastUsedAt: now - 60 * DAY,
          deletedAt: now - DAY,
          createdAt: 1,
          updatedAt: 1,
        },
      ])
    )
  })

  it("通过链接只展示用过且久未使用的技巧，并显示未删除的数量", () => {
    renderHome(["/?usage=stale"])

    const grid = cardGrid()
    expect(within(grid).getByText("久未使用技巧")).toBeInTheDocument()
    expect(within(grid).queryByText("最近用过技巧")).not.toBeInTheDocument()
    expect(within(grid).queryByText("从未用过技巧")).not.toBeInTheDocument()
    expect(within(grid).queryByText("已删除的久未使用技巧")).not.toBeInTheDocument()

    const chip = screen.getByRole("button", { name: /久未使用/ })
    expect(chip).toHaveAttribute("aria-pressed", "true")
    expect(chip).toHaveTextContent("1")
  })

  it("点击久未使用可切换筛选，并通过全部恢复", () => {
    renderHome()

    fireEvent.click(screen.getByRole("button", { name: /久未使用/ }))

    expect(within(cardGrid()).getByText("久未使用技巧")).toBeInTheDocument()
    expect(within(cardGrid()).queryByText("最近用过技巧")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: /久未使用/ })).toHaveAttribute("aria-pressed", "true")

    fireEvent.click(screen.getByRole("button", { name: "全部" }))

    expect(within(cardGrid()).getByText("最近用过技巧")).toBeInTheDocument()
    expect(within(cardGrid()).getByText("从未用过技巧")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /久未使用/ })).toHaveAttribute("aria-pressed", "false")
  })
})

describe("Home 使用状态筛选", () => {
  beforeEach(() => {
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "never-tip",
          title: "还没试过",
          content: "内容",
          categoryId: null,
          tagIds: [],
          starred: false,
          usageCount: 0,
          createdAt: 2,
          updatedAt: 2,
        },
        {
          id: "used-tip",
          title: "已经用过",
          content: "内容",
          categoryId: null,
          tagIds: [],
          starred: false,
          usageCount: 2,
          lastUsedAt: 10,
          createdAt: 1,
          updatedAt: 1,
        },
      ])
    )
  })

  it("通过链接直接筛选从未使用的技巧", () => {
    renderHome(["/?usage=never"])

    const grid = cardGrid()
    expect(within(grid).getByText("还没试过")).toBeInTheDocument()
    expect(within(grid).queryByText("已经用过")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "🌱 未用过" })).toHaveAttribute("aria-pressed", "true")
  })

  it("点击未用过可切换筛选，并通过全部恢复", () => {
    renderHome()

    fireEvent.click(screen.getByRole("button", { name: "🌱 未用过" }))

    expect(within(cardGrid()).getByText("还没试过")).toBeInTheDocument()
    expect(within(cardGrid()).queryByText("已经用过")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "🌱 未用过" })).toHaveAttribute("aria-pressed", "true")

    fireEvent.click(screen.getByRole("button", { name: "全部" }))

    expect(within(cardGrid()).getByText("已经用过")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "🌱 未用过" })).toHaveAttribute("aria-pressed", "false")
  })
})

describe("Home 搜索语法", () => {
  beforeEach(() => {
    localStorage.setItem(
      "ls_tags",
      JSON.stringify([
        { id: "tag-save", name: "省钱" },
        { id: "tag-clean", name: "清洁" },
      ])
    )
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        {
          id: "custom-a",
          title: "旧盒改造",
          content: "用旧鞋盒做抽屉分隔",
          categoryId: null,
          tagIds: ["tag-save"],
          starred: false,
          createdAt: 3,
          updatedAt: 3,
        },
        {
          id: "custom-b",
          title: "省钱去垢法",
          content: "小苏打加水垢，别用钢丝球",
          categoryId: null,
          tagIds: ["tag-clean"],
          starred: false,
          createdAt: 2,
          updatedAt: 2,
        },
        {
          id: "custom-c",
          title: "白醋清洁",
          content: "省钱又温和的去垢方法",
          categoryId: null,
          tagIds: ["tag-clean"],
          starred: false,
          createdAt: 1,
          updatedAt: 1,
        },
      ])
    )
  })

  it("#标签 只展示带对应标签的技巧，不误收标题正文同名词的技巧", () => {
    renderHome(["/?q=" + encodeURIComponent("#省钱")])

    const grid = cardGrid()
    expect(within(grid).getByText("旧盒改造")).toBeInTheDocument()
    expect(within(grid).queryByText("省钱去垢法")).not.toBeInTheDocument()
    expect(within(grid).queryByText("白醋清洁")).not.toBeInTheDocument()
  })

  it("普通关键词跨标题正文与标签命中，并用 -排除词 剔除包含排除词的技巧", () => {
    renderHome(["/?q=" + encodeURIComponent("省钱 -钢丝球")])

    const grid = cardGrid()
    expect(within(grid).getByText("白醋清洁")).toBeInTheDocument()
    expect(within(grid).getByText("旧盒改造")).toBeInTheDocument()
    expect(within(grid).queryByText("省钱去垢法")).not.toBeInTheDocument()
  })

  it("纯排除搜索展示所有未包含排除词的技巧", () => {
    renderHome(["/?q=" + encodeURIComponent("-钢丝球")])

    const grid = cardGrid()
    expect(within(grid).getByText("旧盒改造")).toBeInTheDocument()
    expect(within(grid).getByText("白醋清洁")).toBeInTheDocument()
    expect(within(grid).queryByText("省钱去垢法")).not.toBeInTheDocument()
  })

  it("-#标签 剔除带指定标签的技巧，正文含同名文字但无该标签的仍保留", () => {
    renderHome(["/?q=" + encodeURIComponent("-#省钱")])

    const grid = cardGrid()
    expect(within(grid).queryByText("旧盒改造")).not.toBeInTheDocument()
    expect(within(grid).getByText("省钱去垢法")).toBeInTheDocument()
    expect(within(grid).getByText("白醋清洁")).toBeInTheDocument()
  })

  it("-#标签 与普通关键词组合时先匹配关键词再剔除指定标签", () => {
    renderHome(["/?q=" + encodeURIComponent("省钱 -#清洁")])

    const grid = cardGrid()
    expect(within(grid).getByText("旧盒改造")).toBeInTheDocument()
    expect(within(grid).queryByText("省钱去垢法")).not.toBeInTheDocument()
    expect(within(grid).queryByText("白醋清洁")).not.toBeInTheDocument()
  })
})
