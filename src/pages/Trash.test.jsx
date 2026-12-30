import { beforeEach, describe, expect, it } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { AppProvider } from "../context/AppContext"
import Trash from "./Trash"

const deletedTip = {
  id: "tip-x",
  title: "被删除的技巧",
  content: "内容",
  categoryId: null,
  tagIds: [],
  starred: false,
  createdAt: 1000,
  updatedAt: 1000,
  deletedAt: 2000,
}

const activeTip = {
  id: "tip-y",
  title: "正常技巧",
  content: "内容",
  categoryId: null,
  tagIds: [],
  starred: false,
  createdAt: 1000,
  updatedAt: 1000,
}

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem("ls_tips", JSON.stringify([deletedTip, activeTip]))
})

function renderTrash() {
  return render(
    <MemoryRouter>
      <AppProvider>
        <Trash />
      </AppProvider>
    </MemoryRouter>
  )
}

describe("回收站", () => {
  it("只展示已删除的技巧，并可恢复", () => {
    renderTrash()

    expect(screen.getByText("被删除的技巧")).toBeInTheDocument()
    expect(screen.queryByText("正常技巧")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "恢复" }))

    expect(screen.queryByText("被删除的技巧")).not.toBeInTheDocument()
    expect(screen.getByText("回收站是空的")).toBeInTheDocument()
  })

  it("永久删除后从数据中移除", () => {
    renderTrash()

    fireEvent.click(screen.getByRole("button", { name: "永久删除" }))
    fireEvent.click(screen.getByRole("button", { name: "确认删除" }))

    expect(screen.getByText("回收站是空的")).toBeInTheDocument()
    const stored = JSON.parse(localStorage.getItem("ls_tips"))
    expect(stored.some((t) => t.id === "tip-x")).toBe(false)
    expect(stored.some((t) => t.id === "tip-y")).toBe(true)
  })

  const trashedTip = (id, title, content, deletedAt) => ({
    id,
    title,
    content,
    categoryId: null,
    tagIds: [],
    starred: false,
    createdAt: 1000,
    updatedAt: 1000,
    deletedAt,
  })

  const seedTrash = (items) => {
    localStorage.setItem("ls_tips", JSON.stringify([...items, activeTip]))
  }

  const storedTips = () => JSON.parse(localStorage.getItem("ls_tips"))

  it("支持按标题或内容关键词搜索，并可清空搜索恢复完整列表", () => {
    seedTrash([
      trashedTip("tip-a", "柠檬除水垢", "用柠檬酸泡水壶", 3000),
      trashedTip("tip-b", "纱窗清洁", "旧报纸加柠檬水擦纱窗", 2000),
      trashedTip("tip-c", "衣柜防潮", "放干燥剂", 1000),
    ])
    renderTrash()

    fireEvent.change(screen.getByLabelText("搜索回收站"), { target: { value: "柠檬" } })

    expect(screen.getByText("柠檬除水垢")).toBeInTheDocument()
    expect(screen.getByText("纱窗清洁")).toBeInTheDocument()
    expect(screen.queryByText("衣柜防潮")).not.toBeInTheDocument()
    expect(screen.getByText("匹配 2 / 3 条")).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText("搜索回收站"), { target: { value: "不存在的词" } })
    expect(screen.getByText("没有匹配的已删除技巧")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "清除搜索" }))

    expect(screen.getByText("柠檬除水垢")).toBeInTheDocument()
    expect(screen.getByText("纱窗清洁")).toBeInTheDocument()
    expect(screen.getByText("衣柜防潮")).toBeInTheDocument()
  })

  it("单条恢复后可撤销，按原删除时间与排序放回回收站", () => {
    seedTrash([
      trashedTip("tip-a", "后删的技巧", "内容甲", 3000),
      trashedTip("tip-b", "先删的技巧", "内容乙", 1000),
    ])
    renderTrash()

    fireEvent.click(screen.getAllByRole("button", { name: "恢复" })[0])
    expect(screen.queryByText("后删的技巧")).not.toBeInTheDocument()
    expect(screen.queryByText("回收站是空的")).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "撤销" }))

    const restored = storedTips().find((t) => t.id === "tip-a")
    expect(restored.deletedAt).toBe(3000)
    expect(screen.getAllByText(/^[后先]删的技巧$/).map((node) => node.textContent)).toEqual([
      "后删的技巧",
      "先删的技巧",
    ])
  })

  it("多选模式下只恢复选中的技巧，未选中与正常技巧不受影响", () => {
    seedTrash([
      trashedTip("tip-a", "技巧甲", "内容甲", 3000),
      trashedTip("tip-b", "技巧乙", "内容乙", 2000),
      trashedTip("tip-c", "技巧丙", "内容丙", 1000),
    ])
    renderTrash()

    fireEvent.click(screen.getByRole("button", { name: "批量选择" }))
    expect(screen.queryByRole("button", { name: "恢复" })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "选择 技巧甲" }))
    fireEvent.click(screen.getByRole("button", { name: "选择 技巧丙" }))
    expect(screen.getByText("已选 2 条")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "恢复所选" }))

    expect(screen.queryByText("技巧甲")).not.toBeInTheDocument()
    expect(screen.queryByText("技巧丙")).not.toBeInTheDocument()
    expect(screen.getByText("技巧乙")).toBeInTheDocument()
    expect(storedTips().find((t) => t.id === "tip-a").deletedAt).toBeNull()
    expect(storedTips().find((t) => t.id === "tip-c").deletedAt).toBeNull()
    expect(storedTips().find((t) => t.id === "tip-b").deletedAt).toBe(2000)
    expect(storedTips().find((t) => t.id === "tip-y")).toBeTruthy()
  })

  it("批量永久删除需二次确认且默认聚焦取消按钮", () => {
    seedTrash([
      trashedTip("tip-a", "技巧甲", "内容甲", 3000),
      trashedTip("tip-b", "技巧乙", "内容乙", 2000),
    ])
    renderTrash()

    fireEvent.click(screen.getByRole("button", { name: "批量选择" }))
    fireEvent.click(screen.getByRole("button", { name: "全选 / 取消全选" }))
    expect(screen.getByText("已选 2 条")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "永久删除所选" }))
    expect(screen.getByText("将永久删除选中的 2 条技巧，无法恢复。")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "取消" })).toHaveFocus()

    fireEvent.click(screen.getByRole("button", { name: "取消" }))
    expect(storedTips().filter((t) => t.deletedAt)).toHaveLength(2)

    fireEvent.click(screen.getByRole("button", { name: "永久删除所选" }))
    fireEvent.click(screen.getByRole("button", { name: "确认删除" }))

    expect(screen.getByText("回收站是空的")).toBeInTheDocument()
    expect(storedTips().some((t) => t.id === "tip-a")).toBe(false)
    expect(storedTips().some((t) => t.id === "tip-b")).toBe(false)
    expect(storedTips().some((t) => t.id === "tip-y")).toBe(true)
  })

  it("搜索条件变化时清空已选，全选也只作用于当前可见结果", () => {
    seedTrash([
      trashedTip("tip-a", "柠檬除水垢", "内容甲", 3000),
      trashedTip("tip-b", "厨房油污", "内容乙", 2000),
      trashedTip("tip-c", "柠檬清洁", "内容丙", 1000),
    ])
    renderTrash()

    fireEvent.click(screen.getByRole("button", { name: "批量选择" }))
    fireEvent.click(screen.getByRole("button", { name: "选择 厨房油污" }))
    expect(screen.getByText("已选 1 条")).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText("搜索回收站"), { target: { value: "柠檬" } })
    expect(screen.getByText("已选 0 条")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "恢复所选" })).toBeDisabled()

    fireEvent.click(screen.getByRole("button", { name: "全选 / 取消全选" }))
    expect(screen.getByText("已选 2 条")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "恢复所选" }))

    expect(storedTips().find((t) => t.id === "tip-a").deletedAt).toBeNull()
    expect(storedTips().find((t) => t.id === "tip-c").deletedAt).toBeNull()
    expect(storedTips().find((t) => t.id === "tip-b").deletedAt).toBe(2000)
  })
})
