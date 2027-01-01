export const TAXONOMY_SORT_VALUES = ["default", "count", "count-asc", "name"]

export function normalizeTaxonomySort(value) {
  return TAXONOMY_SORT_VALUES.includes(value) ? value : "default"
}

function getCount(countById, id) {
  if (!countById) return 0
  if (typeof countById.get === "function") return countById.get(id) || 0
  return countById[id] || 0
}

// 统计未关联任何未删除技巧的分类/标签数量
export function countUnusedTaxonomyItems(items, countById) {
  if (!Array.isArray(items)) return 0
  return items.filter((item) => item && getCount(countById, item.id) === 0).length
}

// 按名称关键词、是否未使用筛选分类或标签，并按指定方式排序；不修改原数组
export function filterTaxonomyItems(
  items,
  countById,
  { keyword = "", sort = "default", unusedOnly = false } = {}
) {
  if (!Array.isArray(items)) return []
  const kw = (keyword || "").trim().toLowerCase()
  const mode = normalizeTaxonomySort(sort)

  const result = items.filter((item) => {
    if (!item) return false
    if (kw && !(item.name || "").toLowerCase().includes(kw)) return false
    if (unusedOnly && getCount(countById, item.id) !== 0) return false
    return true
  })

  if (mode === "count") {
    result.sort((a, b) => getCount(countById, b.id) - getCount(countById, a.id))
  } else if (mode === "count-asc") {
    result.sort((a, b) => getCount(countById, a.id) - getCount(countById, b.id))
  } else if (mode === "name") {
    result.sort((a, b) => (a.name || "").localeCompare(b.name || "", "zh"))
  }

  return result
}
