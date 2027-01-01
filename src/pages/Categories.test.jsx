import { beforeEach, describe, expect, it } from "vitest"
import { render, screen, fireEvent, within } from "@testing-library/react"
import { MemoryRouter, useLocation } from "react-router-dom"
import { AppProvider } from "../context/AppContext"
import Categories from "./Categories"

beforeEach(() => {
  localStorage.clear()
})

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location" hidden>{location.pathname + location.search}</div>
}

function renderCategories(initialEntries = ["/categories"]) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <LocationProbe />
      <AppProvider>
        <Categories />
      </AppProvider>
    </MemoryRouter>
  )
}

describe("Categories 合并分类", () => {
  it("合并后源分类消失、技巧改归目标分类并提示结果", () => {
    renderCategories()

    fireEvent.click(screen.getByRole("button", { name: "合并分类 收纳整理" }))
    fireEvent.click(screen.getByLabelText("合并目标分类"))
    fireEvent.click(screen.getByRole("option", { name: /清洁妙招/ }))
    fireEvent.click(screen.getByRole("button", { name: "确认合并" }))

    expect(screen.queryByRole("button", { name: "合并分类 收纳整理" })).not.toBeInTheDocument()
    expect(screen.getByRole("status")).toHaveTextContent(
      "已将「收纳整理」合并到「清洁妙招」"
    )

    const stored = JSON.parse(localStorage.getItem("ls_tips"))
    expect(stored.some((tip) => tip.categoryId === "cat-2")).toBe(false)
    expect(stored.some((tip) => tip.categoryId === "cat-1")).toBe(true)
  })
})

describe("Categories 删除与合并撤销", () => {
  const storedCategories = () => JSON.parse(localStorage.getItem("ls_categories"))
  const storedTips = () => JSON.parse(localStorage.getItem("ls_tips"))

  it("合并分类后可点击提示条撤销，恢复原分类与技巧归属", () => {
    renderCategories()
    const originalCount = storedTips().filter((t) => t.categoryId === "cat-2").length
    expect(originalCount).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole("button", { name: "合并分类 收纳整理" }))
    fireEvent.click(screen.getByLabelText("合并目标分类"))
    fireEvent.click(screen.getByRole("option", { name: /清洁妙招/ }))
    fireEvent.click(screen.getByRole("button", { name: "确认合并" }))

    expect(storedCategories().some((c) => c.id === "cat-2")).toBe(false)
    expect(screen.getByRole("status")).toHaveTextContent("已将「收纳整理」合并到「清洁妙招」")

    fireEvent.click(screen.getByRole("button", { name: "撤销" }))

    const categories = storedCategories()
    expect(categories.map((c) => c.id).indexOf("cat-2")).toBe(1)
    expect(storedTips().filter((t) => t.categoryId === "cat-2")).toHaveLength(originalCount)
    expect(screen.getByRole("status")).toHaveTextContent("已撤销操作，恢复原分类与技巧归属")
    expect(screen.queryByRole("button", { name: "撤销" })).not.toBeInTheDocument()
  })

  it("删除分类后可点击撤销，恢复分类及原本未分类技巧不受影响", () => {
    renderCategories()
    const uncategorizedBefore = storedTips().filter((t) => !t.categoryId).length

    const row = screen.getByText("收纳整理").closest(".mgmt-item")
    fireEvent.click(within(row).getByRole("button", { name: "删除" }))
    fireEvent.click(screen.getByRole("button", { name: "确认删除" }))

    expect(storedCategories().some((c) => c.id === "cat-2")).toBe(false)
    expect(storedTips().every((t) => t.categoryId !== "cat-2")).toBe(true)
    expect(screen.getByRole("status")).toHaveTextContent("已删除分类「收纳整理」")

    fireEvent.click(screen.getByRole("button", { name: "撤销" }))

    expect(storedCategories().some((c) => c.id === "cat-2")).toBe(true)
    expect(storedTips().filter((t) => t.categoryId === "cat-2").length).toBeGreaterThan(0)
    expect(storedTips().filter((t) => !t.categoryId)).toHaveLength(uncategorizedBefore)
  })

  it("删除后新建同名分类时清空旧撤销入口，避免产生同名分类", () => {
    renderCategories()

    const row = screen.getByText("收纳整理").closest(".mgmt-item")
    fireEvent.click(within(row).getByRole("button", { name: "删除" }))
    fireEvent.click(screen.getByRole("button", { name: "确认删除" }))
    expect(screen.getByRole("button", { name: "撤销" })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText("分类名称"), { target: { value: "收纳整理" } })
    fireEvent.click(screen.getByRole("button", { name: "添加分类" }))

    expect(screen.queryByRole("button", { name: "撤销" })).not.toBeInTheDocument()
    expect(storedCategories().filter((c) => c.name === "收纳整理")).toHaveLength(1)
  })
})

describe("Categories 查找、排序与未使用筛选", () => {
  function seedFixtures() {
    localStorage.setItem(
      "ls_categories",
      JSON.stringify([
        { id: "c1", name: "厨房清洁", emoji: "🍳", color: "#7EB8A0" },
        { id: "c2", name: "收纳整理", emoji: "📦", color: "#7EB8A0" },
        { id: "c3", name: "闲置角落", emoji: "📌", color: "#7EB8A0" },
        { id: "c4", name: "数码技巧", emoji: "💻", color: "#7EB8A0" },
        { id: "c5", name: "植物养护", emoji: "🪴", color: "#7EB8A0" },
      ])
    )
    const makeTip = (id, categoryId, deletedAt = null) => ({
      id,
      title: id,
      content: "",
      categoryId,
      tagIds: [],
      starred: false,
      deletedAt,
      createdAt: 1,
      updatedAt: 1,
    })
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        makeTip("t1", "c1"),
        makeTip("t2", "c1"),
        makeTip("t3", "c1"),
        makeTip("t4", "c2"),
        makeTip("t5", "c4"),
        makeTip("t6", "c4"),
        // 只有回收站技巧引用的分类仍视为未使用
        makeTip("t7", "c3", 99),
      ])
    )
  }

  const visibleNames = () =>
    Array.from(document.querySelectorAll(".mgmt-item")).map(
      (row) => within(row).getByRole("link").textContent
    )

  it("支持关键词搜索、清空搜索与无匹配时清除筛选", () => {
    seedFixtures()
    renderCategories()

    const input = screen.getByLabelText("搜索分类")
    fireEvent.change(input, { target: { value: " 清洁 " } })
    expect(visibleNames()).toEqual(["厨房清洁"])
    expect(screen.getByText("显示 1 / 共 5 个分类")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "清空分类搜索" }))
    expect(visibleNames()).toHaveLength(5)

    fireEvent.change(screen.getByLabelText("搜索分类"), { target: { value: "不存在" } })
    expect(screen.getByText("没有匹配的分类")).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole("button", { name: "清除筛选" })[0])
    expect(visibleNames()).toHaveLength(5)
    expect(screen.getByLabelText("搜索分类")).toHaveValue("")
  })

  it("支持只看未使用筛选、URL 参数直达及组合筛选", () => {
    seedFixtures()
    renderCategories()

    const chip = screen.getByRole("button", { name: /只看未使用/ })
    expect(chip).toHaveAttribute("aria-pressed", "false")
    fireEvent.click(chip)

    expect(chip).toHaveAttribute("aria-pressed", "true")
    expect(visibleNames()).toEqual(["闲置角落", "植物养护"])
    expect(screen.getByTestId("location").textContent).toContain("unused=1")

    fireEvent.change(screen.getByLabelText("搜索分类"), { target: { value: "植物" } })
    expect(visibleNames()).toEqual(["植物养护"])

    fireEvent.click(screen.getByRole("button", { name: "清除筛选" }))
    expect(visibleNames()).toHaveLength(5)
    expect(screen.getByTestId("location").textContent).not.toContain("unused=1")
    expect(screen.getByTestId("location").textContent).not.toContain("q=")
  })

  it("从 ?unused=1 进入时直接展示未使用分类", () => {
    seedFixtures()
    renderCategories(["/categories?unused=1"])
    expect(screen.getByRole("button", { name: /只看未使用/ })).toHaveAttribute("aria-pressed", "true")
    expect(visibleNames()).toEqual(["闲置角落", "植物养护"])
  })

  it("没有未使用分类时展示对应空状态提示", () => {
    localStorage.clear()
    localStorage.setItem(
      "ls_categories",
      JSON.stringify([{ id: "only", name: "唯一分类", emoji: "📌", color: "#7EB8A0" }])
    )
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        { id: "t1", title: "技巧", content: "", categoryId: "only", tagIds: [], createdAt: 1, updatedAt: 1 },
      ])
    )
    renderCategories(["/categories?unused=1"])
    expect(screen.getByText("没有未使用的分类")).toBeInTheDocument()
  })

  it("支持按技巧数与名称排序，且名称链接指向首页对应分类筛选", () => {
    seedFixtures()
    renderCategories()

    fireEvent.click(screen.getByLabelText("分类排序"))
    fireEvent.click(screen.getByRole("option", { name: "技巧最多" }))
    expect(visibleNames()).toEqual(["厨房清洁", "数码技巧", "收纳整理", "闲置角落", "植物养护"])

    fireEvent.click(screen.getByLabelText("分类排序"))
    fireEvent.click(screen.getByRole("option", { name: "技巧最少" }))
    expect(visibleNames()).toEqual(["闲置角落", "植物养护", "收纳整理", "数码技巧", "厨房清洁"])

    fireEvent.click(screen.getByLabelText("分类排序"))
    fireEvent.click(screen.getByRole("option", { name: "名称排序" }))
    const sorted = [...visibleNames()].sort((a, b) => a.localeCompare(b, "zh"))
    expect(visibleNames()).toEqual(sorted)

    expect(screen.getByRole("link", { name: "收纳整理" })).toHaveAttribute("href", "/?cat=c2")
  })
})
