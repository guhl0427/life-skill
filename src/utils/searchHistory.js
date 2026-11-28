const SEARCH_HISTORY_KEY = "ls_search_history"
export const SEARCH_HISTORY_LIMIT = 8

// 读取最近搜索词，过滤非法值并去重
export function readSearchHistory() {
  let raw = null
  try {
    raw = localStorage.getItem(SEARCH_HISTORY_KEY)
  } catch {
    return []
  }
  if (!raw) return []

  let parsed = null
  try {
    parsed = JSON.parse(raw)
  } catch {
    return []
  }
  if (!Array.isArray(parsed)) return []

  const queries = []
  for (const item of parsed) {
    if (typeof item !== "string") continue
    const query = item.trim()
    if (!query || queries.includes(query)) continue
    queries.push(query)
    if (queries.length >= SEARCH_HISTORY_LIMIT) break
  }
  return queries
}

// 记录一次搜索，相同关键词去重并前移，最多保留 SEARCH_HISTORY_LIMIT 条
export function rememberSearch(query) {
  const trimmed = (query || "").trim()
  if (!trimmed) return readSearchHistory()
  const next = [
    trimmed,
    ...readSearchHistory().filter((item) => item !== trimmed),
  ].slice(0, SEARCH_HISTORY_LIMIT)
  try {
    localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next))
  } catch {
    // 存储不可用时忽略，不影响正常搜索
  }
  return next
}

export function clearSearchHistory() {
  try {
    localStorage.removeItem(SEARCH_HISTORY_KEY)
  } catch {
    // 存储不可用时忽略
  }
}
