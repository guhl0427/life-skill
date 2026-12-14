// 解析从本应用导出（单条或合集）的 Markdown，还原成可写回数据层的技巧结构
const SECTION_HEADINGS = new Set(["内容", "材料", "步骤", "注意事项", "标签", "适用场景"])
const COLLECTION_TITLES = new Set(["LifeSkill 技巧集"])
const DIFFICULTIES = ["简单", "适中", "较难"]

const TITLE_HEADING = /^(#{1,2})\s+(.+?)\s*$/
const SECTION_HEADING = /^##\s+(.+?)\s*$/
const SCENARIO_LINE = /^\*\*适用场景\*\*[:：]\s*(.+)$/
const RULE_LINE = /^-{3,}$/
const FOOTER_LINE = /^来自 LifeSkill/
const META_KEY_LINE = /(分类|耗时|难度)[:：]/
const BULLET_LINE = /^(?:[-*+]|\d+[.)、])\s+(.*)$/
const EMPTY_BULLET_LINE = /^[-*+]+\s*$/

function emptyTip(title) {
  return {
    title,
    content: "",
    scenario: "",
    duration: "",
    difficulty: "",
    materials: [],
    steps: [],
    notes: "",
    categoryName: "",
    tagNames: [],
  }
}

// 分类名称可能带 emoji 前缀，如“🧼 厨房清洁”，去掉前缀符号
function stripLeadingDecoration(value) {
  return value.replace(/^[^\p{L}\p{N}]+/u, "").trim()
}

function uniqueByName(names) {
  const seen = new Set()
  const result = []
  for (const name of names) {
    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push(name)
  }
  return result
}

// 解析形如“> 分类：🧼 厨房清洁 · 耗时：10 分钟 · 难度：简单”的元信息行
function parseMetaLine(line) {
  const content = line.replace(/^>\s?/, "")
  const meta = {}
  for (const part of content.split("·")) {
    const index = part.search(/[:：]/)
    if (index === -1) continue
    const key = part.slice(0, index).trim()
    const value = part.slice(index + 1).trim()
    if (!value) continue
    if (key === "分类") meta.categoryName = stripLeadingDecoration(value)
    else if (key === "耗时") meta.duration = value
    else if (key === "难度" && DIFFICULTIES.includes(value)) meta.difficulty = value
  }
  return meta
}

// 材料与步骤都按列表项解析，未带符号的续行并入上一条
function parseListItems(lines) {
  const items = []
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || EMPTY_BULLET_LINE.test(trimmed)) continue
    const bullet = trimmed.match(BULLET_LINE)
    if (bullet) {
      items.push(bullet[1].trim())
      continue
    }
    if (items.length > 0) items[items.length - 1] += " " + trimmed
    else items.push(trimmed)
  }
  return items.filter(Boolean)
}

// 标签支持“#省钱 #省时”与“省钱、省时”两种写法
function parseTagNames(lines) {
  const names = []
  for (const line of lines) {
    const hashed = line.match(/#[^\s#、,，;；]+/g)
    if (hashed) {
      hashed.forEach((token) => names.push(token.slice(1)))
      continue
    }
    line
      .split(/[\s、,，;；]+/)
      .forEach((part) => names.push(part.replace(/^#+/, "")))
  }
  return uniqueByName(names.map((name) => name.trim()).filter(Boolean))
}

function trimText(lines) {
  return lines.join("\n").trim()
}

function parseBlock(block) {
  const tip = emptyTip(block.title.trim())
  const sections = new Map([
    ["", []],
    ["内容", []],
    ["材料", []],
    ["步骤", []],
    ["注意事项", []],
    ["标签", []],
    ["适用场景", []],
  ])
  let currentSection = ""

  for (const raw of block.lines) {
    const line = raw.trim()
    if (RULE_LINE.test(line) || FOOTER_LINE.test(line)) continue
    if (!line) {
      sections.get(currentSection).push("")
      continue
    }

    const heading = line.match(SECTION_HEADING)
    if (heading && SECTION_HEADINGS.has(heading[1].trim())) {
      currentSection = heading[1].trim()
      continue
    }

    // 元信息与适用场景只出现在正文之前，正文中的引用保持原样
    if (currentSection === "" && line.startsWith(">") && META_KEY_LINE.test(line)) {
      Object.assign(tip, parseMetaLine(line))
      continue
    }
    const scenario = line.match(SCENARIO_LINE)
    if (scenario) {
      if (!tip.scenario) tip.scenario = scenario[1].trim()
      continue
    }

    sections.get(currentSection).push(line)
  }

  tip.content = trimText([...sections.get(""), ...sections.get("内容")])
  tip.materials = parseListItems(sections.get("材料"))
  tip.steps = parseListItems(sections.get("步骤"))
  tip.notes = trimText(sections.get("注意事项"))
  tip.tagNames = parseTagNames(sections.get("标签"))
  if (!tip.scenario) tip.scenario = trimText(sections.get("适用场景"))
  return tip
}

function splitBlocks(text) {
  const lines = text.replace(/\r\n?/g, "\n").split("\n")
  const blocks = []
  let current = null
  let inFence = false

  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence
      if (current) current.lines.push(line)
      continue
    }
    if (inFence) {
      if (current) current.lines.push(line)
      continue
    }

    const heading = line.match(TITLE_HEADING)
    if (heading) {
      const label = heading[2].trim()
      // 合集里的“## 1. 标题”需要去掉序号，单条的“# 标题”保持原样
      const name = heading[1] === "##" ? label.replace(/^\d+[.)、]\s*/, "") : label
      if (SECTION_HEADINGS.has(name)) {
        if (current) current.lines.push("## " + name)
        continue
      }
      // 合集大标题不是技巧，忽略其后的说明与分隔线
      if (COLLECTION_TITLES.has(name)) {
        current = null
        continue
      }
      current = { title: name, lines: [] }
      blocks.push(current)
      continue
    }

    if (current) current.lines.push(line)
  }

  // 没有任何标题时退化为“首行标题 + 其余正文”，方便直接粘贴普通笔记
  if (blocks.length === 0) {
    const titleIndex = lines.findIndex(
      (line) => line.trim() && !RULE_LINE.test(line.trim()) && !FOOTER_LINE.test(line.trim())
    )
    if (titleIndex !== -1) {
      const title = lines[titleIndex].trim().replace(/^#{1,6}\s*/, "")
      if (title) blocks.push({ title, lines: lines.slice(titleIndex + 1) })
    }
  }

  return blocks
}

// 标题与正文都一致视为同一条技巧，判断是否已存在时忽略大小写与多余空白
function contentKey(item) {
  const normalize = (value) =>
    String(value || "").replace(/\s+/g, " ").trim().toLowerCase()
  return normalize(item.title) + "\n" + normalize(item.content)
}

// 拆分出与现有技巧重复的条目，回收站中的技巧不参与比较，避免恢复后出现两份
export function splitImportedTips(items, existingTips = []) {
  const existing = new Set(
    (Array.isArray(existingTips) ? existingTips : [])
      .filter((tip) => tip && !tip.deletedAt)
      .map(contentKey)
  )
  const fresh = []
  const duplicates = []
  for (const item of Array.isArray(items) ? items : []) {
    if (existing.has(contentKey(item))) duplicates.push(item)
    else fresh.push(item)
  }
  return { fresh, duplicates }
}

export function parseTipsMarkdown(text) {
  if (typeof text !== "string" || !text.trim()) return []
  const tips = []
  const seen = new Set()
  for (const block of splitBlocks(text)) {
    const tip = parseBlock(block)
    if (!tip.title) continue
    // 同一次导入里重复粘贴的同名同内容条目只保留一条
    const key = tip.title + "\n" + tip.content
    if (seen.has(key)) continue
    seen.add(key)
    tips.push(tip)
  }
  return tips
}
