import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { AppProvider } from "../context/AppContext"
import TipForm from "./TipForm"

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

function setup(initial) {
  const onSubmit = vi.fn()
  render(
    <AppProvider>
      <TipForm initial={initial} onSubmit={onSubmit} onCancel={() => {}} />
    </AppProvider>
  )
  return onSubmit
}

function fillRequiredFields() {
  fireEvent.change(screen.getByLabelText("标题"), { target: { value: "测试标题" } })
  fireEvent.change(screen.getByLabelText("内容"), { target: { value: "测试内容" } })
}

describe("TipForm 快速新建", () => {
  it("就地新建分类并自动选中", () => {
    const onSubmit = setup()
    fillRequiredFields()

    fireEvent.click(screen.getByRole("button", { name: "+ 新建分类" }))
    fireEvent.change(screen.getByLabelText("新分类名称"), { target: { value: "临时分类" } })
    fireEvent.click(screen.getByRole("button", { name: "添加" }))

    fireEvent.click(screen.getByLabelText("分类"))
    const created = screen.getByRole("option", { name: /临时分类/ })
    expect(created).toBeInTheDocument()
    fireEvent.click(created)

    fireEvent.click(screen.getByLabelText("分类"))
    expect(screen.getByRole("option", { name: /临时分类/ })).toHaveAttribute("aria-selected", "true")
    fireEvent.click(screen.getByLabelText("分类"))

    const saved = JSON.parse(localStorage.getItem("ls_categories")).find((c) => c.name === "临时分类")
    fireEvent.click(screen.getByRole("button", { name: "保存" }))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ categoryId: saved.id })
    )
  })

  it("可添加、删除步骤并随表单提交", () => {
    const onSubmit = setup()
    fillRequiredFields()

    fireEvent.click(screen.getByRole("button", { name: "+ 添加步骤" }))
    fireEvent.change(screen.getByLabelText("步骤 1"), { target: { value: "第一步" } })
    fireEvent.click(screen.getByRole("button", { name: "+ 添加步骤" }))
    fireEvent.change(screen.getByLabelText("步骤 2"), { target: { value: "第二步" } })
    fireEvent.click(screen.getByRole("button", { name: "删除步骤 2" }))
    fireEvent.click(screen.getByRole("button", { name: "保存" }))

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ steps: ["第一步"] })
    )
  })

  it("就地新建标签并自动选中", () => {
    const onSubmit = setup()
    fillRequiredFields()

    fireEvent.click(screen.getByRole("button", { name: "+ 新建标签" }))
    fireEvent.change(screen.getByLabelText("新标签名称"), { target: { value: "临时标签" } })
    fireEvent.click(screen.getByRole("button", { name: "添加" }))

    const tagButton = screen.getByRole("button", { name: "临时标签" })
    expect(tagButton).toHaveAttribute("aria-pressed", "true")

    fireEvent.click(screen.getByRole("button", { name: "保存" }))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ tagIds: [expect.any(String)] })
    )
  })
})

describe("TipForm 步骤编辑增强", () => {
  const withSteps = (steps) => ({
    id: "tip-1",
    title: "带步骤技巧",
    content: "内容",
    steps,
  })

  it("上移/下移按钮调整步骤顺序并在首尾禁用对应按钮", () => {
    const onSubmit = setup(withSteps(["第一步", "第二步", "第三步"]))

    expect(screen.getByRole("button", { name: "上移步骤 1" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "下移步骤 3" })).toBeDisabled()

    fireEvent.click(screen.getByRole("button", { name: "下移步骤 1" }))
    expect(screen.getByLabelText("步骤 1")).toHaveValue("第二步")
    expect(screen.getByLabelText("步骤 2")).toHaveValue("第一步")
    expect(screen.getByLabelText("步骤 3")).toHaveValue("第三步")

    fireEvent.click(screen.getByRole("button", { name: "上移步骤 3" }))
    expect(screen.getByLabelText("步骤 2")).toHaveValue("第三步")
    expect(screen.getByLabelText("步骤 3")).toHaveValue("第一步")

    fireEvent.click(screen.getByRole("button", { name: "保存" }))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ steps: ["第二步", "第三步", "第一步"] })
    )
  })

  it("支持 Alt + ↑ / ↓ 调整顺序并保持输入框焦点", () => {
    setup(withSteps(["甲", "乙", "丙"]))
    const input2 = screen.getByLabelText("步骤 2")
    input2.focus()

    fireEvent.keyDown(input2, { key: "ArrowUp", altKey: true })
    const moved = screen.getByLabelText("步骤 1")
    expect(moved).toHaveValue("乙")
    expect(moved).toHaveFocus()

    fireEvent.keyDown(moved, { key: "ArrowUp", altKey: true })
    expect(screen.getByLabelText("步骤 1")).toHaveValue("乙")
    expect(screen.getByLabelText("步骤 2")).toHaveValue("甲")

    fireEvent.keyDown(moved, { key: "ArrowDown", altKey: true })
    expect(screen.getByLabelText("步骤 2")).toHaveValue("乙")
    expect(screen.getByLabelText("步骤 2")).toHaveFocus()
  })

  it("按 Enter 在当前步骤后插入空步骤并聚焦，不触发表单提交", () => {
    const onSubmit = setup()
    fillRequiredFields()

    fireEvent.click(screen.getByRole("button", { name: "+ 添加步骤" }))
    const step1 = screen.getByLabelText("步骤 1")
    fireEvent.change(step1, { target: { value: "准备柠檬" } })
    fireEvent.keyDown(step1, { key: "Enter", keyCode: 13 })

    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByLabelText("步骤 1")).toHaveValue("准备柠檬")
    const step2 = screen.getByLabelText("步骤 2")
    expect(step2).toHaveValue("")
    expect(step2).toHaveFocus()

    fireEvent.change(step2, { target: { value: "切片" } })
    fireEvent.keyDown(step2, { key: "Enter", isComposing: true })
    expect(screen.queryByLabelText("步骤 3")).not.toBeInTheDocument()

    fireEvent.keyDown(step2, { key: "Enter", keyCode: 229 })
    expect(screen.queryByLabelText("步骤 3")).not.toBeInTheDocument()

    fireEvent.keyDown(step2, { key: "Enter", keyCode: 13 })
    expect(screen.getByLabelText("步骤 3")).toBeInTheDocument()

    // 在中间步骤按 Enter，后续步骤顺延
    fireEvent.change(screen.getByLabelText("步骤 1"), { target: { value: "第一步" } })
    fireEvent.keyDown(screen.getByLabelText("步骤 1"), { key: "Enter", keyCode: 13 })
    expect(screen.getByLabelText("步骤 2")).toHaveValue("")
    expect(screen.getByLabelText("步骤 3")).toHaveValue("切片")
    expect(screen.getByLabelText("步骤 4")).toHaveValue("")
  })

  it("粘贴多行文本自动拆分步骤、去除序号符号并聚焦最后一行", () => {
    setup()
    fireEvent.click(screen.getByRole("button", { name: "+ 添加步骤" }))
    const input = screen.getByLabelText("步骤 1")

    fireEvent.paste(input, {
      clipboardData: { getData: () => "1. 洗柠檬\r\n\n2) 切薄片\n- 去籽\n• 泡水" },
    })

    expect(screen.getByLabelText("步骤 1")).toHaveValue("洗柠檬")
    expect(screen.getByLabelText("步骤 2")).toHaveValue("切薄片")
    expect(screen.getByLabelText("步骤 3")).toHaveValue("去籽")
    const last = screen.getByLabelText("步骤 4")
    expect(last).toHaveValue("泡水")
    expect(last).toHaveFocus()
    expect(screen.queryByLabelText("步骤 5")).not.toBeInTheDocument()
  })

  it("多行粘贴保留光标前后已有文字并限制单步 200 字长度", () => {
    setup(withSteps(["开始结束"]))
    const input = screen.getByLabelText("步骤 1")
    input.focus()
    input.setSelectionRange(2, 2)

    fireEvent.paste(input, { clipboardData: { getData: () => "甲\n乙" } })

    expect(screen.getByLabelText("步骤 1")).toHaveValue("开始甲")
    const second = screen.getByLabelText("步骤 2")
    expect(second).toHaveValue("乙结束")
    expect(second).toHaveFocus()
    expect(second.selectionStart).toBe(1)

    second.setSelectionRange(0, second.value.length)
    const longLine = "长".repeat(220)
    fireEvent.paste(second, { clipboardData: { getData: () => `${longLine}\n第二步` } })
    expect(screen.getByLabelText("步骤 2")).toHaveValue("长".repeat(200))
    expect(screen.getByLabelText("步骤 3")).toHaveValue("第二步")
  })

  it("整行复制（单行带换行）粘贴到非空步骤末尾时独立为新行", () => {
    setup(withSteps(["切片去籽"]))
    const input = screen.getByLabelText("步骤 1")
    input.focus()
    input.setSelectionRange(input.value.length, input.value.length)

    fireEvent.paste(input, { clipboardData: { getData: () => "用牙签戳洞\n" } })

    expect(screen.getByLabelText("步骤 1")).toHaveValue("切片去籽")
    const next = screen.getByLabelText("步骤 2")
    expect(next).toHaveValue("用牙签戳洞")
    expect(next).toHaveFocus()
  })

  it("单行粘贴不拦截，纯空白多行粘贴不新增空步骤", () => {
    setup()
    fireEvent.click(screen.getByRole("button", { name: "+ 添加步骤" }))
    const input = screen.getByLabelText("步骤 1")

    const notPrevented = fireEvent.paste(input, { clipboardData: { getData: () => "单行文本" } })
    expect(notPrevented).toBe(true)

    fireEvent.paste(input, { clipboardData: { getData: () => "\n  \n" } })
    expect(screen.queryByLabelText("步骤 2")).not.toBeInTheDocument()
  })
})

describe("TipForm 材料编辑增强", () => {
  const withMaterials = (materials) => ({
    id: "tip-mat",
    title: "带材料技巧",
    content: "内容",
    materials,
  })

  it("按 Enter 在当前材料后插入空行并聚焦，不触发表单提交且兼容输入法组合状态", () => {
    const onSubmit = setup()
    fillRequiredFields()

    fireEvent.click(screen.getByRole("button", { name: "+ 添加材料" }))
    const input1 = screen.getByLabelText("材料 1")
    fireEvent.change(input1, { target: { value: "柠檬 1 个" } })
    fireEvent.keyDown(input1, { key: "Enter", keyCode: 13 })

    expect(onSubmit).not.toHaveBeenCalled()
    const input2 = screen.getByLabelText("材料 2")
    expect(input2).toHaveValue("")
    expect(input2).toHaveFocus()

    fireEvent.change(input2, { target: { value: "食盐 5g" } })
    fireEvent.keyDown(input2, { key: "Enter", isComposing: true })
    fireEvent.keyDown(input2, { key: "Enter", keyCode: 229 })
    expect(screen.queryByLabelText("材料 3")).not.toBeInTheDocument()

    fireEvent.keyDown(input2, { key: "Enter", keyCode: 13 })
    expect(screen.getByLabelText("材料 3")).toHaveValue("")

    fireEvent.keyDown(screen.getByLabelText("材料 1"), { key: "Enter", keyCode: 13 })
    expect(screen.getByLabelText("材料 2")).toHaveValue("")
    expect(screen.getByLabelText("材料 3")).toHaveValue("食盐 5g")

    fireEvent.click(screen.getByRole("button", { name: "保存" }))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ materials: ["柠檬 1 个", "食盐 5g"] })
    )
  })

  it("空材料行按 Backspace 移除并聚焦相邻行，非空行不触发", () => {
    setup(withMaterials(["盐", "", "糖"]))

    fireEvent.keyDown(screen.getByLabelText("材料 2"), { key: "Backspace" })
    expect(screen.queryByLabelText("材料 3")).not.toBeInTheDocument()
    expect(screen.getByLabelText("材料 1")).toHaveValue("盐")
    expect(screen.getByLabelText("材料 1")).toHaveFocus()
    expect(screen.getByLabelText("材料 2")).toHaveValue("糖")

    const first = screen.getByLabelText("材料 1")
    fireEvent.keyDown(first, { key: "Backspace" })
    expect(first).toHaveValue("盐")
    expect(screen.getByLabelText("材料 2")).toHaveValue("糖")

    fireEvent.change(first, { target: { value: "" } })
    fireEvent.keyDown(screen.getByLabelText("材料 1"), { key: "Backspace" })
    expect(screen.getByLabelText("材料 1")).toHaveValue("糖")
    expect(screen.getByLabelText("材料 1")).toHaveFocus()
    expect(screen.queryByLabelText("材料 2")).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText("材料 1"), { target: { value: "" } })
    fireEvent.keyDown(screen.getByLabelText("材料 1"), { key: "Backspace" })
    expect(screen.queryByLabelText("材料 1")).not.toBeInTheDocument()
  })

  it("粘贴多行文本自动拆分材料、去项目符号、保留光标前后内容并限制 40 字", () => {
    setup()
    fireEvent.click(screen.getByRole("button", { name: "+ 添加材料" }))
    const input = screen.getByLabelText("材料 1")

    fireEvent.paste(input, {
      clipboardData: { getData: () => "1. 柠檬 1 个\r\n- 食盐 5g\n• 小苏打" },
    })

    expect(screen.getByLabelText("材料 1")).toHaveValue("柠檬 1 个")
    expect(screen.getByLabelText("材料 2")).toHaveValue("食盐 5g")
    const last = screen.getByLabelText("材料 3")
    expect(last).toHaveValue("小苏打")
    expect(last).toHaveFocus()
    expect(screen.queryByLabelText("材料 4")).not.toBeInTheDocument()

    const single = fireEvent.paste(last, { clipboardData: { getData: () => "单行材料" } })
    expect(single).toBe(true)
    fireEvent.paste(last, { clipboardData: { getData: () => "\n \n" } })
    expect(screen.queryByLabelText("材料 4")).not.toBeInTheDocument()

    const longText = "料".repeat(45)
    const firstInput = screen.getByLabelText("材料 1")
    fireEvent.change(firstInput, { target: { value: "" } })
    firstInput.setSelectionRange(0, 0)
    fireEvent.paste(firstInput, {
      clipboardData: { getData: () => `${longText}\n白醋` },
    })
    expect(screen.getByLabelText("材料 1")).toHaveValue("料".repeat(40))
    expect(screen.getByLabelText("材料 2")).toHaveValue("白醋")
  })

  it("上移/下移按钮与 Alt + ↑ / ↓ 调整材料顺序并保留焦点", () => {
    const onSubmit = setup(withMaterials(["甲", "乙", "丙"]))

    expect(screen.getByRole("button", { name: "上移材料 1" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "下移材料 3" })).toBeDisabled()

    fireEvent.click(screen.getByRole("button", { name: "下移材料 1" }))
    expect(screen.getByLabelText("材料 1")).toHaveValue("乙")
    expect(screen.getByLabelText("材料 2")).toHaveValue("甲")

    const third = screen.getByLabelText("材料 3")
    third.focus()
    fireEvent.keyDown(third, { key: "ArrowUp", altKey: true })
    expect(screen.getByLabelText("材料 2")).toHaveValue("丙")
    expect(screen.getByLabelText("材料 2")).toHaveFocus()

    fireEvent.click(screen.getByRole("button", { name: "保存" }))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ materials: ["乙", "丙", "甲"] })
    )
  })
})
