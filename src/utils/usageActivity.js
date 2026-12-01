import { formatMonthDay } from "./format"

// 每条技巧最多保留的使用时间点，避免 localStorage 无限增长
export const USAGE_LOG_LIMIT = 60

function dayKey(ts) {
  const d = new Date(ts)
  return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate()
}

// 追加一次使用时间点，超出上限时丢弃最早的记录
export function appendUsageLog(log, ts) {
  const list = Array.isArray(log) ? log : []
  return [...list, ts].slice(-USAGE_LOG_LIMIT)
}

// 优先使用完整的使用时间点；旧数据只有 lastUsedAt 时按一次使用计入
function usageTimestamps(tip) {
  if (Array.isArray(tip.usageLog) && tip.usageLog.length > 0) {
    return tip.usageLog.filter((ts) => typeof ts === "number" && ts > 0)
  }
  return typeof tip.lastUsedAt === "number" && tip.lastUsedAt > 0 ? [tip.lastUsedAt] : []
}

// 按本地日期汇总最近 days 天的新增与使用次数，未发生的日期补 0
export function buildWeekActivity(tips, now = Date.now(), days = 7) {
  const anchor = new Date(now)
  const buckets = Array.from({ length: days }, (_, index) => {
    const day = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - (days - 1 - index))
    return {
      day: day.getTime(),
      label: formatMonthDay(day.getTime()),
      created: 0,
      used: 0,
    }
  })

  const indexByDay = new Map(buckets.map((bucket, index) => [dayKey(bucket.day), index]))
  const bucketOf = (ts) => {
    const index = indexByDay.get(dayKey(ts))
    return index === undefined ? -1 : index
  }

  for (const tip of tips) {
    if (tip.deletedAt) continue
    const createdIndex = tip.createdAt ? bucketOf(tip.createdAt) : -1
    if (createdIndex >= 0) buckets[createdIndex].created += 1
    for (const ts of usageTimestamps(tip)) {
      const usedIndex = bucketOf(ts)
      if (usedIndex >= 0) buckets[usedIndex].used += 1
    }
  }

  let createdTotal = 0
  let usedTotal = 0
  let activeDays = 0
  for (const bucket of buckets) {
    createdTotal += bucket.created
    usedTotal += bucket.used
    if (bucket.created + bucket.used > 0) activeDays += 1
  }

  return { days: buckets, createdTotal, usedTotal, activeDays }
}
