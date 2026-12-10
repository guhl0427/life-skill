const DAY_MS = 86400000

// 全部用过时，按最近使用时间在最近需要重温的若干条中轮换
export const DAILY_ROTATION = 7

// 用本地年月日构造日期序号，保证同一天推荐稳定、跨天自然轮换
function dayOrdinal(ts) {
  const d = new Date(ts)
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS)
}

function isNeverUsed(tip) {
  return (tip.usageCount || 0) === 0
}

// 复习优先级：从未使用 > 最久未使用 > 最早创建，id 兜底保证顺序稳定
export function buildReviewOrder(tips) {
  return (tips || [])
    .filter((tip) => tip && !tip.deletedAt)
    .slice()
    .sort((a, b) => {
      const neverUsedA = isNeverUsed(a) ? 1 : 0
      const neverUsedB = isNeverUsed(b) ? 1 : 0
      return (
        neverUsedB - neverUsedA ||
        (a.lastUsedAt || 0) - (b.lastUsedAt || 0) ||
        (a.createdAt || 0) - (b.createdAt || 0) ||
        (a.id || "").localeCompare(b.id || "")
      )
    })
}

// 每日推荐：优先在从未使用的技巧中按天轮换；全部用过时在最近该重温的几条中轮换
export function pickDailyTip(tips, now = Date.now()) {
  const order = buildReviewOrder(tips)
  if (order.length === 0) return null
  const unusedCount = order.filter(isNeverUsed).length
  const poolSize = Math.min(
    unusedCount > 0 ? unusedCount : DAILY_ROTATION,
    order.length
  )
  return order[dayOrdinal(now) % poolSize]
}

// 按复习优先级取下一条，末尾回到开头；当前技巧不在列表时退回每日推荐
export function nextReviewTip(tips, currentId, now = Date.now()) {
  const order = buildReviewOrder(tips)
  if (order.length === 0) return null
  const index = order.findIndex((tip) => tip.id === currentId)
  if (index < 0) return pickDailyTip(tips, now)
  return order[(index + 1) % order.length]
}
