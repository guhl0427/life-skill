import { beforeEach, describe, expect, it } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { AppProvider } from "../context/AppContext"
import { readStepProgress } from "../utils/stepProgress"
import EditTip from "./EditTip"

const tip = {
  id: "tip-steps",
  title: "柠檬除水垢",
  content: "用柠檬煮水浸泡水壶。",
  categoryId: null,
  tagIds: [],
  steps: ["准备柠檬", "切片去籽", "加水煮泡"],
  starred: false,
  pinned: false,
  createdAt: 1,
  updatedAt: 1,
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  localStorage.setItem("ls_tips", JSON.stringify([tip]))
  localStorage.setItem(
    "ls_step_progress",
    JSON.stringify({ "tip-steps": [1], other: [0] })
  )
})

function renderEdit() {
  return render(
    <MemoryRouter initialEntries={["/tips/tip-steps", "/tips/tip-steps/edit"]} initialIndex={1}>
      <AppProvider>
        <Routes>
          <Route path="/tips/:id/edit" element={<EditTip />} />
          <Route path="/tips/:id" element={<div>详情页</div>} />
          <Route path="/" element={<div>首页</div>} />
        </Routes>
      </AppProvider>
    </MemoryRouter>
  )
}

describe("EditTip 步骤进度跟随", () => {
  it("删除前面的未勾选步骤并调序后保存，勾选进度跟随原步骤", () => {
    renderEdit()

    // 删除未勾选的“准备柠檬”后，“切片去籽”应从下标 1 移到 0
    fireEvent.click(screen.getByRole("button", { name: "删除步骤 1" }))
    // 再把“切片去籽”下移一位到“加水煮泡”之后
    fireEvent.click(screen.getByRole("button", { name: "下移步骤 1" }))
    fireEvent.click(screen.getByRole("button", { name: "保存" }))

    const storedTips = JSON.parse(localStorage.getItem("ls_tips"))
    const saved = storedTips.find((t) => t.id === "tip-steps")
    expect(saved.steps).toEqual(["加水煮泡", "切片去籽"])
    expect(readStepProgress("tip-steps", 2)).toEqual([1])
    expect(readStepProgress("other", 1)).toEqual([0])
    expect(screen.queryByRole("button", { name: "保存" })).not.toBeInTheDocument()
  })

  it("粘贴多行新步骤并保存后，原有勾选仍对应原来的步骤文字", () => {
    renderEdit()

    const input2 = screen.getByLabelText("步骤 2")
    input2.focus()
    input2.setSelectionRange(input2.value.length, input2.value.length)
    fireEvent.paste(input2, {
      clipboardData: { getData: () => "\n用牙签戳洞" },
    })

    fireEvent.click(screen.getByRole("button", { name: "保存" }))

    const storedTips = JSON.parse(localStorage.getItem("ls_tips"))
    const saved = storedTips.find((t) => t.id === "tip-steps")
    expect(saved.steps).toEqual(["准备柠檬", "切片去籽", "用牙签戳洞", "加水煮泡"])
    expect(readStepProgress("tip-steps", 4)).toEqual([1])
  })
})
