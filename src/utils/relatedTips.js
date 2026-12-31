// 共享标签是更具体的主题信号，权重高于宽泛的同分类匹配
const SHARED_TAG_WEIGHT = 4
const SAME_CATEGORY_WEIGHT = 3

// 推荐相关技巧：按共享标签数与同分类打分排序，附带匹配到的标签供详情页展示推荐理由
export function getRelatedTips(tip, tips, tagMap, limit = 3) {
  if (!tip || !Array.isArray(tips) || !Number.isFinite(limit) || limit <= 0) return []

  const ownTagIds = []
  const seenTagIds = new Set()
  for (const id of tip.tagIds || []) {
    if (seenTagIds.has(id)) continue
    // 忽略已被删除的标签残留 id，避免推荐出无法解释的标签
    if (tagMap && !tagMap.has(id)) continue
    seenTagIds.add(id)
    ownTagIds.push(id)
  }
  const hasCategory = Boolean(tip.categoryId)

  const scored = []
  for (const other of tips) {
    if (!other || other.id === tip.id || other.deletedAt) continue
    const otherTagIds = new Set(other.tagIds || [])
    const sharedTagIds = ownTagIds.filter((id) => otherTagIds.has(id))
    const sameCategory = hasCategory && other.categoryId === tip.categoryId
    if (sharedTagIds.length === 0 && !sameCategory) continue

    const score =
      sharedTagIds.length * SHARED_TAG_WEIGHT + (sameCategory ? SAME_CATEGORY_WEIGHT : 0)
    const sharedTags = sharedTagIds.map((id) => tagMap?.get(id) || { id, name: id })
    scored.push({ ...other, sameCategory, sharedTags, score })
  }

  return scored
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.sharedTags.length - a.sharedTags.length ||
        (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0) ||
        (b.createdAt || 0) - (a.createdAt || 0)
    )
    .slice(0, limit)
}
