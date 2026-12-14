import { describe, expect, it } from "vitest"
import { parseTipsMarkdown, splitImportedTips } from "./markdownImport"
import { buildTipMarkdown, buildTipsMarkdown } from "./exportTip"

const categoryMap = new Map([
  ["cat-1", { id: "cat-1", name: "厨房清洁", emoji: "🧼" }],
])
const tagMap = new Map([
  ["tag-1", { id: "tag-1", name: "省钱" }],
  ["tag-2", { id: "tag-2", name: "除味" }],
])

const tip = {
  id: "t1",
  title: "柠檬除水垢",
  content: "用柠檬酸浸泡水壶。\n静置半小时。",
  categoryId: "cat-1",
  tagIds: ["tag-1", "tag-2"],
  duration: "10 分钟",
  difficulty: "简单",
  scenario: "厨房清洁",
  materials: ["柠檬", "水壶"],
  steps: ["切片", "浸泡"],
  notes: "不要用热水。",
}

describe("parseTipsMarkdown", () => {
  it("空内容或非字符串返回空数组", () => {
    expect(parseTipsMarkdown("")).toEqual([])
    expect(parseTipsMarkdown("   \n\n")).toEqual([])
    expect(parseTipsMarkdown(null)).toEqual([])
  })

  it("可还原单条技巧的完整字段", () => {
    const parsed = parseTipsMarkdown(
      buildTipMarkdown(tip, categoryMap.get("cat-1"), [tagMap.get("tag-1"), tagMap.get("tag-2")])
    )

    expect(parsed).toHaveLength(1)
    expect(parsed[0]).toMatchObject({
      title: "柠檬除水垢",
      content: "用柠檬酸浸泡水壶。\n静置半小时。",
      categoryName: "厨房清洁",
      duration: "10 分钟",
      difficulty: "简单",
      scenario: "厨房清洁",
      materials: ["柠檬", "水壶"],
      steps: ["切片", "浸泡"],
      notes: "不要用热水。",
      tagNames: ["省钱", "除味"],
    })
  })

  it("可还原 Markdown 合集并按顺序拆分", () => {
    const second = { id: "t2", title: "香蕉保鲜", content: "包住香蕉把柄。", tagIds: [] }
    const parsed = parseTipsMarkdown(
      buildTipsMarkdown([tip, second], categoryMap, tagMap)
    )

    expect(parsed.map((item) => item.title)).toEqual(["柠檬除水垢", "香蕉保鲜"])
    expect(parsed[0].steps).toEqual(["切片", "浸泡"])
    expect(parsed[1].materials).toEqual([])
  })

  it("忽略导出页脚与分隔线", () => {
    const parsed = parseTipsMarkdown(buildTipMarkdown(tip))

    expect(parsed[0].content).not.toContain("来自 LifeSkill")
    expect(parsed[0].content).not.toContain("---")
  })

  it("支持普通 Markdown 笔记，无章节时整段作为内容", () => {
    const parsed = parseTipsMarkdown("## 冰箱除味\n\n放一卷卫生纸吸附异味。\n\n#标签 #保鲜")

    expect(parsed).toHaveLength(1)
    expect(parsed[0].title).toBe("冰箱除味")
    expect(parsed[0].content).toBe("放一卷卫生纸吸附异味。\n\n#标签 #保鲜")
    expect(parsed[0].tagNames).toEqual([])
  })

  it("没有标题时用首行作为标题", () => {
    const parsed = parseTipsMarkdown("白醋去水垢\n\n1. 倒入白醋\n2. 静置")

    expect(parsed).toHaveLength(1)
    expect(parsed[0].title).toBe("白醋去水垢")
    expect(parsed[0].content).toBe("1. 倒入白醋\n2. 静置")
  })

  it("标签支持顿号与空格分隔", () => {
    const parsed = parseTipsMarkdown("# 测试\n\n## 标签\n\n省钱、除味 环保")

    expect(parsed[0].tagNames).toEqual(["省钱", "除味", "环保"])
  })

  it("同一次导入中的重复条目只保留一条", () => {
    const markdown = "# 重复标题\n\n同样内容\n\n# 重复标题\n\n同样内容"
    const parsed = parseTipsMarkdown(markdown)

    expect(parsed).toHaveLength(1)
  })

  it("单条导出的标题保留自带序号，合集导出的编号被去掉", () => {
    expect(parseTipsMarkdown("# 1. 煮蛋\n\n水开后再放蛋")[0].title).toBe("1. 煮蛋")
    expect(
      parseTipsMarkdown("# LifeSkill 技巧集\n\n---\n\n## 1. 1. 煮蛋\n\n水开后再放蛋")[0].title
    ).toBe("1. 煮蛋")
  })
})

describe("splitImportedTips", () => {
  const existing = [
    { id: "e1", title: "柠檬除水垢", content: "用柠檬酸浸泡水壶。" },
    { id: "e2", title: "已删除的技巧", content: "回收站里的内容", deletedAt: 100 },
  ]

  it("标题与正文都相同的条目视为重复", () => {
    const items = parseTipsMarkdown("# 柠檬除水垢\n\n用柠檬酸浸泡水壶。")
    const { fresh, duplicates } = splitImportedTips(items, existing)

    expect(fresh).toHaveLength(0)
    expect(duplicates.map((item) => item.title)).toEqual(["柠檬除水垢"])
  })

  it("标题相同但正文不同时仍会导入", () => {
    const items = parseTipsMarkdown("# 柠檬除水垢\n\n换成白醋同样有效。")
    const { fresh, duplicates } = splitImportedTips(items, existing)

    expect(duplicates).toHaveLength(0)
    expect(fresh).toHaveLength(1)
  })

  it("正文的换行与多余空白不影响查重", () => {
    const multiLine = [{ id: "e3", title: "多行内容", content: "第一行\n第二行" }]
    const items = parseTipsMarkdown("# 多行内容\n\n第一行\n\n第二行")
    const { duplicates } = splitImportedTips(items, multiLine)

    expect(duplicates).toHaveLength(1)
  })

  it("回收站中的技巧不参与查重", () => {
    const items = parseTipsMarkdown("# 已删除的技巧\n\n回收站里的内容")
    const { fresh, duplicates } = splitImportedTips(items, existing)

    expect(duplicates).toHaveLength(0)
    expect(fresh).toHaveLength(1)
  })

  it("没有现有技巧时全部保留", () => {
    const items = parseTipsMarkdown("# 新技巧\n\n新内容")
    const { fresh, duplicates } = splitImportedTips(items, [])

    expect(fresh).toHaveLength(1)
    expect(duplicates).toHaveLength(0)
  })
})
