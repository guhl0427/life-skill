import { describe, expect, it } from "vitest"
import {
  getKeywords,
  getMatchExcerpt,
  getRelevanceScore,
  getSnippet,
  matchesTip,
  parseQuery,
  sortByRelevance,
  splitByKeywords,
} from "./search"

const categoryMap = new Map([["cat-1", { id: "cat-1", name: "清洁妙招" }]])
const tagMap = new Map([["tag-1", { id: "tag-1", name: "省钱" }]])
const tip = {
  id: "tip-1",
  title: "厨房收纳",
  content: "用旧盒子整理抽屉",
  categoryId: "cat-1",
  tagIds: ["tag-1"],
}

describe("getKeywords", () => {
  it("按空白拆分并忽略大小写", () => {
    expect(getKeywords("  厨房  DIY ")).toEqual(["厨房", "diy"])
    expect(getKeywords("   ")).toEqual([])
  })
})

const richTip = {
  id: "tip-2",
  title: "厨房去油",
  content: "适用于灶台和墙面",
  steps: ["撒上小苏打静置十分钟", "用湿布擦净"],
  materials: ["小苏打", "白醋"],
  notes: "避免使用钢丝球",
  scenario: "厨房重油污",
  duration: "10 分钟",
  difficulty: "简单",
  categoryId: "cat-1",
  tagIds: ["tag-1"],
}

describe("matchesTip", () => {
  it("多个关键词需要全部命中，且可跨标题、分类和标签匹配", () => {
    expect(matchesTip(tip, "厨房 省钱", categoryMap, tagMap)).toBe(true)
    expect(matchesTip(tip, "清洁妙招", categoryMap, tagMap)).toBe(true)
    expect(matchesTip(tip, "厨房 环保", categoryMap, tagMap)).toBe(false)
  })

  it("可以搜索到仅出现在步骤中的关键词", () => {
    expect(matchesTip(richTip, "静置十分钟", categoryMap, tagMap)).toBe(true)
    expect(matchesTip(richTip, "不存在的步骤", categoryMap, tagMap)).toBe(false)
  })
})

describe("getRelevanceScore", () => {
  it("标题命中的权重高于标签与正文命中", () => {
    const byTitle = { id: "a", title: "省钱小窍门", content: "", categoryId: null, tagIds: [] }
    const byTag = { id: "b", title: "收纳盒子", content: "", categoryId: null, tagIds: ["tag-1"] }
    const byContent = { id: "c", title: "冰箱除味", content: "省钱又省事", categoryId: null, tagIds: [] }

    const titleScore = getRelevanceScore(byTitle, "省钱", categoryMap, tagMap)
    const tagScore = getRelevanceScore(byTag, "省钱", categoryMap, tagMap)
    const contentScore = getRelevanceScore(byContent, "省钱", categoryMap, tagMap)

    expect(titleScore).toBeGreaterThan(tagScore)
    expect(tagScore).toBeGreaterThan(contentScore)
    expect(contentScore).toBeGreaterThan(0)
  })

  it("标题与查询完全一致时额外加分", () => {
    const exact = { id: "a", title: "厨房收纳", content: "", categoryId: null, tagIds: [] }
    const partial = { id: "b", title: "厨房收纳小技巧", content: "", categoryId: null, tagIds: [] }

    expect(getRelevanceScore(exact, "厨房收纳", categoryMap, tagMap)).toBeGreaterThan(
      getRelevanceScore(partial, "厨房收纳", categoryMap, tagMap)
    )
  })

  it("多个关键词分别命中不同字段时得分累加", () => {
    const score = getRelevanceScore(richTip, "厨房 省钱", categoryMap, tagMap)

    expect(score).toBeGreaterThan(getRelevanceScore(richTip, "厨房", categoryMap, tagMap))
  })

  it("没有命中或查询为空时返回 0", () => {
    expect(getRelevanceScore(tip, "不存在", categoryMap, tagMap)).toBe(0)
    expect(getRelevanceScore(tip, "   ", categoryMap, tagMap)).toBe(0)
  })
})

describe("sortByRelevance", () => {
  it("按得分降序排列，同分时较新的在前且不修改原数组", () => {
    const older = { id: "older", title: "省钱妙招", content: "", categoryId: null, tagIds: [], createdAt: 1 }
    const newer = { id: "newer", title: "省钱窍门", content: "", categoryId: null, tagIds: [], createdAt: 2 }
    const weak = { id: "weak", title: "收纳盒子", content: "顺便省点钱", categoryId: null, tagIds: [], createdAt: 3 }
    const tips = [weak, older, newer]

    const sorted = sortByRelevance(tips, "省钱", categoryMap, tagMap)

    expect(sorted.map((item) => item.id)).toEqual(["newer", "older", "weak"])
    expect(tips.map((item) => item.id)).toEqual(["weak", "older", "newer"])
  })
})

describe("getMatchExcerpt", () => {
  it("正文命中时展示正文摘要且不带字段名", () => {
    const excerpt = getMatchExcerpt(richTip, "灶台", categoryMap, tagMap)

    expect(excerpt.label).toBe("")
    expect(excerpt.text).toContain("灶台")
  })

  it("正文未命中时展示命中步骤并标注字段", () => {
    const excerpt = getMatchExcerpt(richTip, "静置", categoryMap, tagMap)

    expect(excerpt.label).toBe("步骤")
    expect(excerpt.text).toContain("静置")
  })

  it("仅标签命中时展示标签字段", () => {
    const excerpt = getMatchExcerpt(tip, "省钱", categoryMap, tagMap)

    expect(excerpt.label).toBe("标签")
    expect(excerpt.text).toBe("省钱")
  })

  it("没有命中任何字段时返回 null", () => {
    expect(getMatchExcerpt(tip, "不存在", categoryMap, tagMap)).toBeNull()
    expect(getMatchExcerpt(tip, "  ", categoryMap, tagMap)).toBeNull()
  })
})

describe("getSnippet", () => {
  it("截取命中位置附近的正文并加省略号", () => {
    const text = "前".repeat(100) + "关键词" + "后".repeat(100)
    const snippet = getSnippet(text, "关键词", 60)

    expect(snippet).toContain("关键词")
    expect(snippet.startsWith("…")).toBe(true)
    expect(snippet.endsWith("…")).toBe(true)
    expect(snippet.length).toBeLessThanOrEqual(62)
  })

  it("没有命中或文本较短时原样返回", () => {
    expect(getSnippet("短文本", "关键词")).toBe("短文本")
    expect(getSnippet("一段没有命中的文字", "关键词")).toBe("一段没有命中的文字")
  })
})

describe("splitByKeywords", () => {
  it("同时标记多个关键词且不丢失原文", () => {
    const parts = splitByKeywords("厨房与省钱", "厨房 省钱")
    const matches = parts.filter((part) => part.match).map((part) => part.text)

    expect(matches).toEqual(["厨房", "省钱"])
    expect(parts.map((part) => part.text).join("")).toBe("厨房与省钱")
  })
})

describe("搜索语法（#标签 与 -排除词）", () => {
  const taggedTips = [
    { id: "t1", title: "旧盒改造", content: "收纳抽屉", categoryId: null, tagIds: ["tag-1"] },
    { id: "t2", title: "省钱妙招", content: "厨房清洁别用钢丝球", categoryId: null, tagIds: [] },
    { id: "t3", title: "白醋清洁", content: "省钱又省事", categoryId: null, tagIds: [] },
  ]

  it("parseQuery 区分普通关键词、#标签、-排除词与 -#排除标签，单独的符号按普通字符处理", () => {
    expect(parseQuery(" 厨房 #省钱 -钢丝球 -#清洁 #DIY ")).toEqual({
      keywords: ["厨房"],
      tags: ["省钱", "diy"],
      excludes: ["钢丝球"],
      excludeTags: ["清洁"],
    })
    expect(parseQuery("# - -#")).toEqual({
      keywords: ["#", "-", "-#"],
      tags: [],
      excludes: [],
      excludeTags: [],
    })
    expect(parseQuery("   ")).toEqual({ keywords: [], tags: [], excludes: [], excludeTags: [] })
  })

  it("#标签 只匹配标签字段，正文或标题出现同名词不算命中", () => {
    expect(matchesTip(taggedTips[0], "#省钱", categoryMap, tagMap)).toBe(true)
    expect(matchesTip(taggedTips[1], "#省钱", categoryMap, tagMap)).toBe(false)
    expect(matchesTip(taggedTips[2], "#省钱", categoryMap, tagMap)).toBe(false)
  })

  it("#标签 支持大小写不敏感与部分标签名匹配", () => {
    const upperTagMap = new Map([["tag-diy", { id: "tag-diy", name: "DIY手工" }]])
    const item = { id: "t", title: "折纸", content: "", categoryId: null, tagIds: ["tag-diy"] }

    expect(matchesTip(item, "#diy", categoryMap, upperTagMap)).toBe(true)
    expect(matchesTip(item, "#手工", categoryMap, upperTagMap)).toBe(true)
    expect(matchesTip(item, "#编织", categoryMap, upperTagMap)).toBe(false)
  })

  it("-排除词 剔除任意字段包含该词的技巧，也可单独使用", () => {
    expect(matchesTip(taggedTips[1], "省钱 -钢丝球", categoryMap, tagMap)).toBe(false)
    expect(matchesTip(taggedTips[2], "省钱 -钢丝球", categoryMap, tagMap)).toBe(true)
    expect(matchesTip(taggedTips[1], "-钢丝球", categoryMap, tagMap)).toBe(false)
    expect(matchesTip(taggedTips[0], "-钢丝球", categoryMap, tagMap)).toBe(true)
  })

  it("#标签 与普通关键词、排除词组合时需同时满足", () => {
    const taggedClean = { ...taggedTips[0], content: "厨房收纳，别用钢丝球" }
    expect(matchesTip(taggedClean, "厨房 #省钱 -白醋", categoryMap, tagMap)).toBe(true)
    expect(matchesTip(taggedClean, "厨房 #省钱 -钢丝球", categoryMap, tagMap)).toBe(false)
    expect(matchesTip(taggedClean, "厨房 #清洁", categoryMap, tagMap)).toBe(false)
  })

  it("#标签 命中标签字段时参与相关度计分并生成标签摘要", () => {
    const byTag = taggedTips[0]
    const byContent = { ...taggedTips[1], title: "生活窍门" }

    expect(getRelevanceScore(byTag, "#省钱", categoryMap, tagMap)).toBeGreaterThan(0)
    expect(getRelevanceScore(byContent, "#省钱", categoryMap, tagMap)).toBe(0)
    expect(getRelevanceScore(byTag, "-钢丝球", categoryMap, tagMap)).toBe(0)

    expect(getMatchExcerpt(byTag, "#省钱", categoryMap, tagMap)).toEqual({
      label: "标签",
      text: "省钱",
    })
    expect(getMatchExcerpt(byTag, "-钢丝球", categoryMap, tagMap)).toBeNull()
  })

  it("高亮与摘要只使用正向词，不带 # 前缀也不标记排除词", () => {
    const parts = splitByKeywords("省钱收纳，钢丝球", "#省钱 -钢丝球")
    expect(parts.filter((part) => part.match).map((part) => part.text)).toEqual(["省钱"])
    expect(splitByKeywords("省钱收纳", "-省钱")).toEqual([{ text: "省钱收纳", match: false }])
  })

  it("-#标签 只按标签字段排除，正文或标题含同名词但无该标签时不误剔除", () => {
    expect(matchesTip(taggedTips[0], "-#省钱", categoryMap, tagMap)).toBe(false)
    expect(matchesTip(taggedTips[1], "-#省钱", categoryMap, tagMap)).toBe(true)
    expect(matchesTip(taggedTips[2], "-#省钱", categoryMap, tagMap)).toBe(true)
  })

  it("-#标签 支持大小写不敏感与部分标签名匹配", () => {
    const upperTagMap = new Map([["tag-diy", { id: "tag-diy", name: "DIY手工" }]])
    const item = { id: "t", title: "折纸", content: "", categoryId: null, tagIds: ["tag-diy"] }

    expect(matchesTip(item, "-#DIY", categoryMap, upperTagMap)).toBe(false)
    expect(matchesTip(item, "-#手工", categoryMap, upperTagMap)).toBe(false)
    expect(matchesTip(item, "-#编织", categoryMap, upperTagMap)).toBe(true)
  })

  it("多个 -#标签 命中任意一个即剔除，并可与 #标签、关键词、-排除词 组合", () => {
    const multiTagMap = new Map([...tagMap, ["tag-clean", { id: "tag-clean", name: "清洁" }]])
    const cleanTip = { ...taggedTips[1], tagIds: ["tag-clean"] }

    expect(matchesTip(taggedTips[0], "-#清洁 -#省钱", categoryMap, multiTagMap)).toBe(false)
    expect(matchesTip(cleanTip, "-#清洁 -#省钱", categoryMap, multiTagMap)).toBe(false)
    expect(matchesTip(taggedTips[1], "-#清洁 -#省钱", categoryMap, multiTagMap)).toBe(true)

    const taggedClean = { ...taggedTips[0], content: "厨房收纳，别用钢丝球" }
    expect(matchesTip(taggedClean, "厨房 -#清洁", categoryMap, tagMap)).toBe(true)
    expect(matchesTip(taggedClean, "厨房 -#省钱", categoryMap, tagMap)).toBe(false)
    expect(matchesTip(taggedClean, "#省钱 -#清洁 -白醋", categoryMap, tagMap)).toBe(true)
    expect(matchesTip(taggedClean, "#省钱 -#清洁 -钢丝球", categoryMap, tagMap)).toBe(false)
  })

  it("纯 -#标签 不产生相关度得分，也不参与摘要定位与高亮", () => {
    expect(getRelevanceScore(taggedTips[1], "-#省钱", categoryMap, tagMap)).toBe(0)
    expect(getMatchExcerpt(taggedTips[0], "-#省钱", categoryMap, tagMap)).toBeNull()
    expect(splitByKeywords("省钱收纳", "-#省钱")).toEqual([{ text: "省钱收纳", match: false }])
  })
})

describe("搜索语法（引号短语）", () => {
  it("parseQuery 支持英文直引号与中文弯引号短语，并兼容组合操作符", () => {
    expect(parseQuery('厨房 "10 分钟" “小苏打 白醋” -"钢丝球 清洁" #"厨房 收纳" -#"厨房 收纳"')).toEqual({
      keywords: ["厨房", "10 分钟", "小苏打 白醋"],
      tags: ["厨房 收纳"],
      excludes: ["钢丝球 清洁"],
      excludeTags: ["厨房 收纳"],
    })
  })

  it("短语内部多余空白会折叠，未闭合引号按剩余内容匹配，弯引号可接受直引号收尾", () => {
    expect(parseQuery('"小苏打   白醋"').keywords).toEqual(["小苏打 白醋"])
    expect(parseQuery('"10 分').keywords).toEqual(["10 分"])
    expect(parseQuery('“10 分"').keywords).toEqual(["10 分"])
  })

  it("空引号或单独引号不会生成空排除词，也不会把所有结果过滤掉", () => {
    const parsed = parseQuery('-"" #"" -#""')
    expect(parsed.excludes).toEqual([])
    expect(parsed.excludeTags).toEqual([])
    expect(parsed.tags).toEqual([])
    expect(parsed.keywords).not.toContain("")
    expect(parsed.keywords.length).toBeGreaterThan(0)

    expect(parseQuery('"').keywords).toEqual(['"'])
    expect(matchesTip(richTip, '-""', categoryMap, tagMap)).toBe(false)
  })

  it("引号短语只匹配连续片段，不跨字段也不匹配分散出现的词", () => {
    const contiguous = { id: "p1", title: "水垢清洁", content: "倒入后静置 10 分钟即可", categoryId: null, tagIds: [] }
    const scattered = { id: "p2", title: "煮蛋计时", content: "准备 10 个鸡蛋，再静置 5 分钟", categoryId: null, tagIds: [] }
    const crossLine = { id: "p3", title: "混合配方", content: "小苏打\n白醋", categoryId: null, tagIds: [] }

    expect(matchesTip(contiguous, "10 分钟", categoryMap, tagMap)).toBe(true)
    expect(matchesTip(scattered, "10 分钟", categoryMap, tagMap)).toBe(true)
    expect(matchesTip(contiguous, '"10 分钟"', categoryMap, tagMap)).toBe(true)
    expect(matchesTip(contiguous, "“10 分钟”", categoryMap, tagMap)).toBe(true)
    expect(matchesTip(scattered, '"10 分钟"', categoryMap, tagMap)).toBe(false)

    expect(matchesTip(crossLine, "小苏打 白醋", categoryMap, tagMap)).toBe(true)
    expect(matchesTip(crossLine, '"小苏打 白醋"', categoryMap, tagMap)).toBe(false)
  })

  it("引号短语可匹配耗时等元信息字段", () => {
    const otherDuration = { ...richTip, id: "p4", content: "十分钟后擦净", duration: "10 分钟左右" }
    expect(matchesTip(richTip, '"10 分钟"', categoryMap, tagMap)).toBe(true)
    expect(matchesTip(otherDuration, '"10 分钟"', categoryMap, tagMap)).toBe(true)
    expect(matchesTip({ ...richTip, duration: "20 分钟" }, '"10 分钟"', categoryMap, tagMap)).toBe(false)
  })

  it('-"短语" 只排除包含连续短语的条目，分散出现相同词时不误剔除', () => {
    const contiguous = { id: "e1", title: "清洁提醒", content: "钢丝球 清洁容易刮花表面", categoryId: null, tagIds: [] }
    const scattered = { id: "e2", title: "清洁提醒", content: "别用钢丝球，清洁后冲净即可", categoryId: null, tagIds: [] }

    expect(matchesTip(contiguous, '-"钢丝球 清洁"', categoryMap, tagMap)).toBe(false)
    expect(matchesTip(scattered, '-"钢丝球 清洁"', categoryMap, tagMap)).toBe(true)
    expect(matchesTip(scattered, "-钢丝球 -清洁", categoryMap, tagMap)).toBe(false)
  })

  it('#"短语" 与 -#"短语" 只按标签字段匹配含空格或标签名片段', () => {
    const spacedTagMap = new Map([...tagMap, ["tag-space", { id: "tag-space", name: "厨房 收纳" }]])
    const withTag = { id: "s1", title: "抽屉整理", content: "利用分隔盒", categoryId: null, tagIds: ["tag-space"] }
    const withoutTag = { id: "s2", title: "厨房 收纳心得", content: "利用分隔盒", categoryId: null, tagIds: [] }

    expect(matchesTip(withTag, '#"厨房 收纳"', categoryMap, spacedTagMap)).toBe(true)
    expect(matchesTip(withoutTag, '#"厨房 收纳"', categoryMap, spacedTagMap)).toBe(false)
    expect(matchesTip(withTag, '-#"厨房 收纳"', categoryMap, spacedTagMap)).toBe(false)
    expect(matchesTip(withoutTag, '-#"厨房 收纳"', categoryMap, spacedTagMap)).toBe(true)
  })

  it("短语命中参与摘要与高亮，整段短语作为一个高亮片段", () => {
    const longContent = "前".repeat(60) + "静置 10 分钟后擦干" + "后".repeat(60)
    const item = { ...richTip, content: longContent }
    const excerpt = getMatchExcerpt(item, '"10 分钟"', categoryMap, tagMap)

    expect(excerpt).not.toBeNull()
    expect(excerpt.label).toBe("")
    expect(excerpt.text).toContain("10 分钟")

    const parts = splitByKeywords("浸泡 10 分钟后擦净", '"10 分钟"')
    expect(parts.filter((part) => part.match)).toEqual([{ text: "10 分钟", match: true }])
  })

  it("带引号的精确标题获得额外相关度加分，纯排除短语得分为 0", () => {
    const exact = { id: "a", title: "厨房收纳", content: "", categoryId: null, tagIds: [], createdAt: 1 }
    const partial = { id: "b", title: "厨房收纳小技巧", content: "", categoryId: null, tagIds: [], createdAt: 2 }

    expect(getRelevanceScore(exact, '"厨房收纳"', categoryMap, tagMap)).toBe(
      getRelevanceScore(exact, "厨房收纳", categoryMap, tagMap)
    )
    expect(sortByRelevance([partial, exact], '"厨房收纳"', categoryMap, tagMap).map((item) => item.id)).toEqual(["a", "b"])
    expect(getRelevanceScore(richTip, '-"静置十分钟"', categoryMap, tagMap)).toBe(0)
  })
})
