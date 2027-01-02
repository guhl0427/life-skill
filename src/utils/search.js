// 分词并识别前缀类型；支持 "短语" 与中文弯引号 “短语” 包裹含空格的内容，未闭合引号按剩余文本处理
function tokenizeQuery(query) {
  const input = String(query || "")
  const tokens = []
  let i = 0

  while (i < input.length) {
    while (i < input.length && /\s/.test(input[i])) i++
    if (i >= input.length) break
    const start = i

    let type = "keyword"
    if (input.startsWith("-#", i)) {
      type = "excludeTag"
      i += 2
    } else if (input[i] === "#") {
      type = "tag"
      i += 1
    } else if (input[i] === "-") {
      type = "exclude"
      i += 1
    }

    let value = ""
    const ch = input[i]
    if (ch === '"' || ch === "“") {
      const closeChar = ch === "“" ? "”" : '"'
      let end = i + 1
      while (
        end < input.length &&
        input[end] !== closeChar &&
        !(ch === "“" && input[end] === '"')
      ) {
        end++
      }
      value = input.slice(i + 1, end)
      i = end < input.length ? end + 1 : input.length
    } else {
      while (i < input.length && !/\s/.test(input[i])) i++
      const prefixLength = type === "keyword" ? 0 : type === "excludeTag" ? 2 : 1
      value = input.slice(start + prefixLength, i)
      if (type === "tag" || type === "excludeTag") value = value.replace(/^#+/, "")
    }

    value = value.replace(/\s+/g, " ").trim().toLowerCase()
    if (value) {
      tokens.push({ type, value })
    } else {
      // 仅有 #、- 或空引号时按普通文本处理，避免空排除词把所有结果都过滤掉
      const raw = input.slice(start, i).trim().toLowerCase()
      if (raw) tokens.push({ type: "keyword", value: raw })
    }
  }
  return tokens
}

// 解析搜索语法：#标签 只匹配标签名，-词 排除包含该词的条目，-#标签 排除带对应标签的条目，"短语"/“短语” 精确匹配连续片段
export function parseQuery(query) {
  const keywords = []
  const tags = []
  const excludes = []
  const excludeTags = []
  for (const token of tokenizeQuery(query)) {
    if (token.type === "excludeTag") excludeTags.push(token.value)
    else if (token.type === "tag") tags.push(token.value)
    else if (token.type === "exclude") excludes.push(token.value)
    else keywords.push(token.value)
  }
  return { keywords, tags, excludes, excludeTags }
}

export function getKeywords(query) {
  return parseQuery(query).keywords
}

function getTagNames(tip, tagMap) {
  return (tip.tagIds || [])
    .map((id) => tagMap?.get(id)?.name || "")
    .filter(Boolean)
}

// 按展示优先级列出可搜索字段，全文匹配与摘要共用，避免两处逻辑不一致
function searchFields(tip, categoryMap, tagMap) {
  const cat = categoryMap?.get(tip.categoryId)
  const tagNames = getTagNames(tip, tagMap)
  return [
    { label: "", text: tip.content },
    { label: "步骤", text: (tip.steps || []).join("；") },
    { label: "材料", text: (tip.materials || []).join("、") },
    { label: "注意", text: tip.notes },
    { label: "场景", text: tip.scenario },
    { label: "耗时", text: tip.duration },
    { label: "难度", text: tip.difficulty },
    { label: "分类", text: cat?.name },
    { label: "标签", text: tagNames.join(" ") },
  ].filter((field) => field.text)
}

function buildHaystack(tip, categoryMap, tagMap) {
  const fields = searchFields(tip, categoryMap, tagMap).map((field) => field.text)
  return [tip.title, ...fields].filter(Boolean).join("\n").toLowerCase()
}

export function matchesTip(tip, query, categoryMap, tagMap) {
  const { keywords, tags, excludes, excludeTags } = parseQuery(query)
  if (keywords.length === 0 && tags.length === 0 && excludes.length === 0 && excludeTags.length === 0) return true
  const haystack = buildHaystack(tip, categoryMap, tagMap)
  if (!keywords.every((keyword) => haystack.includes(keyword))) return false
  if (!excludes.every((word) => !haystack.includes(word))) return false
  if (tags.length > 0 || excludeTags.length > 0) {
    const tagText = getTagNames(tip, tagMap).join(" ").toLowerCase()
    if (!tags.every((tag) => tagText.includes(tag))) return false
    // 排除标签命中任意一个即剔除，且只检查标签字段
    if (excludeTags.some((tag) => tagText.includes(tag))) return false
  }
  return true
}

// 相关度权重：标题最能代表技巧主题，其次是分类与标签，正文等长文本权重最低，
// 避免长正文里的偶然命中盖过标题命中
const RELEVANCE_FIELDS = [
  { key: "title", weight: 60 },
  { key: "category", weight: 30 },
  { key: "tags", weight: 25 },
  { key: "content", weight: 14 },
  { key: "steps", weight: 10 },
  { key: "materials", weight: 10 },
  { key: "notes", weight: 8 },
  { key: "scenario", weight: 8 },
  { key: "duration", weight: 6 },
  { key: "difficulty", weight: 6 },
]

const TITLE_EXACT_BONUS = 40
const TAG_QUERY_WEIGHT = 30

function buildScoreFields(tip, categoryMap, tagMap) {
  const cat = categoryMap?.get(tip.categoryId)
  const tagNames = getTagNames(tip, tagMap)
  return {
    title: tip.title || "",
    category: cat?.name || "",
    tags: tagNames.join(" "),
    content: tip.content || "",
    steps: (tip.steps || []).join("；"),
    materials: (tip.materials || []).join("、"),
    notes: tip.notes || "",
    scenario: tip.scenario || "",
    duration: tip.duration || "",
    difficulty: tip.difficulty || "",
  }
}

// 计算搜索相关度得分，供搜索结果按相关度排序使用；纯排除条件不产生正向得分
export function getRelevanceScore(tip, query, categoryMap, tagMap) {
  const { keywords, tags, excludes, excludeTags } = parseQuery(query)
  if (!tip || (keywords.length === 0 && tags.length === 0)) return 0

  const fields = buildScoreFields(tip, categoryMap, tagMap)
  let score = 0
  for (const field of RELEVANCE_FIELDS) {
    const text = fields[field.key].toLowerCase()
    if (!text) continue
    for (const keyword of keywords) {
      if (text.includes(keyword)) score += field.weight
    }
  }
  if (tags.length > 0) {
    const tagText = fields.tags.toLowerCase()
    for (const tag of tags) {
      if (tagText.includes(tag)) score += TAG_QUERY_WEIGHT
    }
  }
  // 标题与查询完全一致时额外加分（含单个引号短语去掉引号后的精确标题），让精确命中的技巧排在最前
  const exactQuery = keywords.length === 1 ? keywords[0] : (query || "").trim().toLowerCase()
  if (
    tags.length === 0 &&
    excludes.length === 0 &&
    excludeTags.length === 0 &&
    fields.title.trim().toLowerCase() === exactQuery
  ) {
    score += TITLE_EXACT_BONUS
  }
  return score
}

// 按相关度排序，同分时较新的技巧在前
export function sortByRelevance(tips, query, categoryMap, tagMap) {
  const scores = new Map(
    tips.map((tip) => [tip.id, getRelevanceScore(tip, query, categoryMap, tagMap)])
  )
  return tips
    .slice()
    .sort(
      (a, b) =>
        (scores.get(b.id) || 0) - (scores.get(a.id) || 0) ||
        (b.createdAt || 0) - (a.createdAt || 0)
    )
}

// 找出命中关键词最多的字段，返回字段名与摘要，用于解释卡片为何匹配
export function getMatchExcerpt(tip, query, categoryMap, tagMap, maxLength = 90) {
  const { keywords, tags } = parseQuery(query)
  const positiveCount = keywords.length + tags.length
  if (positiveCount === 0) return null

  let best = null
  for (const field of searchFields(tip, categoryMap, tagMap)) {
    const text = field.text.toLowerCase()
    let hits = keywords.filter((keyword) => text.includes(keyword)).length
    if (field.label === "标签") hits += tags.filter((tag) => text.includes(tag)).length
    if (hits === 0) continue
    if (!best || hits > best.hits) best = { label: field.label, text: field.text, hits }
    if (hits === positiveCount) break
  }

  if (!best) return null
  return { label: best.label, text: getSnippet(best.text, query, maxLength) }
}

// 摘要定位只使用正向匹配词（普通关键词与去掉 # 的标签词），排除词不用于定位
function getHighlightTerms(query) {
  const { keywords, tags } = parseQuery(query)
  return [...new Set([...keywords, ...tags])]
}

export function getSnippet(text, query, maxLength = 90) {
  if (!text) return ""
  const terms = getHighlightTerms(query)
  if (terms.length === 0) return text

  const lower = text.toLowerCase()
  let index = -1
  for (const term of terms) {
    const found = lower.indexOf(term)
    if (found !== -1 && (index === -1 || found < index)) index = found
  }
  if (index === -1 || text.length <= maxLength) return text

  const start = Math.max(0, index - Math.floor(maxLength / 3))
  const end = Math.min(text.length, start + maxLength)
  return (start > 0 ? "…" : "") + text.slice(start, end) + (end < text.length ? "…" : "")
}

export function splitByKeywords(text, query) {
  if (!text) return []
  const terms = getHighlightTerms(query)
  if (terms.length === 0) return [{ text, match: false }]

  const pattern = terms
    .slice()
    .sort((a, b) => b.length - a.length)
    .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|")

  return text
    .split(new RegExp("(" + pattern + ")", "gi"))
    .filter(Boolean)
    .map((part) => ({
      text: part,
      match: terms.includes(part.toLowerCase()),
    }))
}
