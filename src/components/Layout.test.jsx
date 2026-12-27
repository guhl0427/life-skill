import { beforeEach, describe, expect, it } from "vitest"
import { render, screen, fireEvent, within } from "@testing-library/react"
import { MemoryRouter, useLocation } from "react-router-dom"
import { AppProvider } from "../context/AppContext"
import Layout from "./Layout"

const SEARCH_PLACEHOLDER = "搜索内容、#标签、-排除词..."

function renderLayout(initialEntries = ["/"]) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AppProvider>
        <Layout>
          <div>页面内容</div>
        </Layout>
      </AppProvider>
    </MemoryRouter>
  )
}

function historyGroup() {
  return screen.getByRole("group", { name: "最近搜索" })
}

beforeEach(() => {
  localStorage.clear()
})

describe("Layout 搜索历史", () => {
  it("聚焦搜索框时展示最近搜索，点击后再次搜索并置顶该关键词", () => {
    localStorage.setItem("ls_search_history", JSON.stringify(["收纳", "柠檬"]))
    renderLayout()

    fireEvent.focus(screen.getByPlaceholderText(SEARCH_PLACEHOLDER))
    fireEvent.click(within(historyGroup()).getByRole("button", { name: "柠檬" }))

    expect(screen.getByPlaceholderText(SEARCH_PLACEHOLDER)).toHaveValue("柠檬")
    expect(JSON.parse(localStorage.getItem("ls_search_history"))).toEqual([
      "柠檬",
      "收纳",
    ])
  })

  it("提交搜索后记录关键词，并支持清除历史", () => {
    renderLayout()
    const input = screen.getByPlaceholderText(SEARCH_PLACEHOLDER)

    fireEvent.change(input, { target: { value: " 除垢 " } })
    fireEvent.submit(input.closest("form"))

    expect(JSON.parse(localStorage.getItem("ls_search_history"))).toEqual(["除垢"])

    fireEvent.click(screen.getByRole("button", { name: "清除搜索" }))
    fireEvent.focus(screen.getByPlaceholderText(SEARCH_PLACEHOLDER))
    fireEvent.click(screen.getByRole("button", { name: "清除搜索历史" }))

    expect(screen.queryByRole("group", { name: "最近搜索" })).not.toBeInTheDocument()
    expect(localStorage.getItem("ls_search_history")).toBeNull()
  })

  it("输入内容时隐藏历史，避免遮挡搜索结果", () => {
    localStorage.setItem("ls_search_history", JSON.stringify(["柠檬"]))
    renderLayout()
    const input = screen.getByPlaceholderText(SEARCH_PLACEHOLDER)

    fireEvent.focus(input)
    expect(historyGroup()).toBeInTheDocument()

    fireEvent.change(input, { target: { value: "柠" } })
    expect(screen.queryByRole("group", { name: "最近搜索" })).not.toBeInTheDocument()
  })
})

describe("Layout 搜索提交", () => {
  it("带 # 与 - 的搜索词编码进地址栏且不会变成锚点，跳转后输入框回显一致", () => {
    function Probe() {
      const location = useLocation()
      return <div data-testid="loc">{location.pathname + location.search + location.hash}</div>
    }

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppProvider>
          <Layout>
            <Probe />
          </Layout>
        </AppProvider>
      </MemoryRouter>
    )

    const input = screen.getByPlaceholderText(SEARCH_PLACEHOLDER)
    fireEvent.change(input, { target: { value: "#省钱 -钢丝球" } })
    fireEvent.submit(input.closest("form"))

    expect(screen.getByTestId("loc").textContent).toBe("/?q=" + encodeURIComponent("#省钱 -钢丝球"))
    expect(screen.getByPlaceholderText(SEARCH_PLACEHOLDER)).toHaveValue("#省钱 -钢丝球")
  })
})
