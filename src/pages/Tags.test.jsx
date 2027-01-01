import { beforeEach, describe, expect, it } from "vitest"
import { render, screen, fireEvent, within } from "@testing-library/react"
import { MemoryRouter, useLocation } from "react-router-dom"
import { AppProvider } from "../context/AppContext"
import Tags from "./Tags"

const tags = [
  { id: "tag-a", name: "清洁" },
  { id: "tag-b", name: "去污" },
  { id: "tag-c", name: "省时" },
]

const tips = [
  {
    id: "t1",
    title: "水垢清理",
    content: "内容",
    categoryId: null,
    tagIds: ["tag-a", "tag-c"],
    starred: false,
    createdAt: 1,
    updatedAt: 1,
  },
  {
    id: "t2",
    title: "油污处理",
    content: "内容",
    categoryId: null,
    tagIds: ["tag-b"],
    starred: false,
    createdAt: 2,
    updatedAt: 2,
  },
]

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem("ls_tags", JSON.stringify(tags))
  localStorage.setItem("ls_tips", JSON.stringify(tips))
})

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location" hidden>{location.pathname + location.search}</div>
}

function renderTags(initialEntries = ["/tags"]) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <LocationProbe />
      <AppProvider>
        <Tags />
      </AppProvider>
    </MemoryRouter>
  )
}

describe("标签合并", () => {
  it("合并后更新技巧标签并移除源标签", () => {
    renderTags()

    fireEvent.click(screen.getByRole("button", { name: "合并标签 清洁" }))
    expect(screen.getByText(/该标签关联 1 条技巧/)).toBeInTheDocument()

    fireEvent.click(screen.getByLabelText("合并目标标签"))
    fireEvent.click(screen.getByRole("option", { name: "去污" }))
    fireEvent.click(screen.getByRole("button", { name: "确认合并" }))

    const storedTips = JSON.parse(localStorage.getItem("ls_tips"))
    const merged = storedTips.find((t) => t.id === "t1")
    expect(merged.tagIds).toHaveLength(2)
    expect(new Set(merged.tagIds)).toEqual(new Set(["tag-b", "tag-c"]))
    expect(storedTips.find((t) => t.id === "t2").tagIds).toEqual(["tag-b"])

    const storedTags = JSON.parse(localStorage.getItem("ls_tags"))
    expect(storedTags.some((t) => t.id === "tag-a")).toBe(false)
    expect(screen.getByRole("status")).toHaveTextContent("已将「清洁」合并到「去污」")
  })

  it("只剩一个标签时合并按钮不可用", () => {
    localStorage.setItem("ls_tags", JSON.stringify([{ id: "tag-a", name: "清洁" }]))
    renderTags()

    expect(screen.getByRole("button", { name: "合并标签 清洁" })).toBeDisabled()
  })
})

describe("标签删除与合并撤销", () => {
  const storedTags = () => JSON.parse(localStorage.getItem("ls_tags"))
  const storedTips = () => JSON.parse(localStorage.getItem("ls_tips"))

  it("合并标签后可点击撤销，恢复原标签与合并前的标签列表", () => {
    renderTags()

    fireEvent.click(screen.getByRole("button", { name: "合并标签 清洁" }))
    fireEvent.click(screen.getByLabelText("合并目标标签"))
    fireEvent.click(screen.getByRole("option", { name: "去污" }))
    fireEvent.click(screen.getByRole("button", { name: "确认合并" }))

    expect(storedTags().some((t) => t.id === "tag-a")).toBe(false)
    expect(storedTips().find((t) => t.id === "t1").tagIds).toEqual(["tag-c", "tag-b"])

    fireEvent.click(screen.getByRole("button", { name: "撤销" }))

    expect(storedTags().map((t) => t.id)).toEqual(["tag-a", "tag-b", "tag-c"])
    expect(storedTips().find((t) => t.id === "t1").tagIds).toEqual(["tag-a", "tag-c"])
    expect(storedTips().find((t) => t.id === "t2").tagIds).toEqual(["tag-b"])
    expect(screen.getByRole("status")).toHaveTextContent("已撤销操作，恢复标签与技巧关联")
    expect(screen.queryByRole("button", { name: "撤销" })).not.toBeInTheDocument()
  })

  it("删除标签后可点击撤销，恢复标签及关联关系", () => {
    renderTags()

    const row = screen.getByText("清洁").closest(".mgmt-item")
    fireEvent.click(within(row).getByRole("button", { name: "删除" }))
    fireEvent.click(screen.getByRole("button", { name: "确认删除" }))

    expect(storedTags().some((t) => t.id === "tag-a")).toBe(false)
    expect(storedTips().find((t) => t.id === "t1").tagIds).toEqual(["tag-c"])
    expect(screen.getByRole("status")).toHaveTextContent("已删除标签「清洁」")

    fireEvent.click(screen.getByRole("button", { name: "撤销" }))

    expect(storedTags().map((t) => t.id)).toEqual(["tag-a", "tag-b", "tag-c"])
    expect(storedTips().find((t) => t.id === "t1").tagIds).toEqual(["tag-a", "tag-c"])
  })

  it("删除后新建同名标签时清空旧撤销入口，避免产生同名标签", () => {
    renderTags()

    const row = screen.getByText("清洁").closest(".mgmt-item")
    fireEvent.click(within(row).getByRole("button", { name: "删除" }))
    fireEvent.click(screen.getByRole("button", { name: "确认删除" }))
    expect(screen.getByRole("button", { name: "撤销" })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText("新标签"), { target: { value: "清洁" } })
    fireEvent.click(screen.getByRole("button", { name: "添加" }))

    expect(screen.queryByRole("button", { name: "撤销" })).not.toBeInTheDocument()
    expect(storedTags().filter((t) => t.name === "清洁")).toHaveLength(1)
  })
})

describe("Tags 查找、排序与未使用筛选", () => {
  function seedFixtures() {
    localStorage.setItem(
      "ls_tags",
      JSON.stringify([
        { id: "tag-a", name: "清洁" },
        { id: "tag-b", name: "去污" },
        { id: "tag-c", name: "闲置" },
        { id: "tag-d", name: "省时" },
      ])
    )
    const makeTip = (id, tagIds, deletedAt = null) => ({
      id,
      title: id,
      content: "",
      categoryId: null,
      tagIds,
      starred: false,
      deletedAt,
      createdAt: 1,
      updatedAt: 1,
    })
    localStorage.setItem(
      "ls_tips",
      JSON.stringify([
        makeTip("t1", ["tag-a"]),
        makeTip("t2", ["tag-a", "tag-b"]),
        // 回收站技巧上的标签不计入使用数
        makeTip("t3", ["tag-c"], 88),
      ])
    )
  }

  const visibleNames = () =>
    Array.from(document.querySelectorAll(".mgmt-item")).map(
      (row) => within(row).getByRole("link").textContent
    )

  it("支持按名称搜索与无结果时清除筛选", () => {
    seedFixtures()
    renderTags()

    fireEvent.change(screen.getByLabelText("搜索标签"), { target: { value: "污" } })
    expect(visibleNames()).toEqual(["去污"])

    fireEvent.change(screen.getByLabelText("搜索标签"), { target: { value: "没有这个词" } })
    expect(screen.getByText("没有匹配的标签")).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole("button", { name: "清除筛选" })[0])
    expect(visibleNames()).toEqual(["清洁", "去污", "闲置", "省时"])
  })

  it("支持只看未使用标签、URL 参数直达与排序，名称链接直达标签筛选", () => {
    seedFixtures()
    renderTags(["/tags?unused=1"])
    expect(screen.getByRole("button", { name: /只看未使用/ })).toHaveAttribute("aria-pressed", "true")
    expect(visibleNames()).toEqual(["闲置", "省时"])

    fireEvent.click(screen.getByRole("button", { name: "清除筛选" }))
    expect(screen.getByTestId("location").textContent).not.toContain("unused=1")

    fireEvent.click(screen.getByLabelText("标签排序"))
    fireEvent.click(screen.getByRole("option", { name: "技巧最多" }))
    expect(visibleNames()).toEqual(["清洁", "去污", "闲置", "省时"])

    fireEvent.click(screen.getByLabelText("标签排序"))
    fireEvent.click(screen.getByRole("option", { name: "默认顺序" }))
    expect(visibleNames()).toEqual(["清洁", "去污", "闲置", "省时"])

    expect(screen.getByRole("link", { name: "清洁" })).toHaveAttribute("href", "/?tag=tag-a")
  })
})
