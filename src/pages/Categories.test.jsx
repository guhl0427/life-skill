import { beforeEach, describe, expect, it } from "vitest"
import { render, screen, fireEvent, within } from "@testing-library/react"
import { AppProvider } from "../context/AppContext"
import Categories from "./Categories"

beforeEach(() => {
  localStorage.clear()
})

function renderCategories() {
  return render(
    <AppProvider>
      <Categories />
    </AppProvider>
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
