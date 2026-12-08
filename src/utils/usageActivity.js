import { formatDate, formatMonthDay } from "./format"

// 每条技巧最多保留的使用时间点，避免 localStorage 无限增长
export const USAGE_LOG_LIMIT = 60

function dayKey(ts) {
  const d = new Date(ts)
  return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate()
}

// 用本地年月日构造日期序号，跨夏令时也能稳定地按天比较
function dayOrdinal(ts) {
  const d = new Date(ts)
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000)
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

// 活跃强度分档，用于热力图的色阶
function activityLevel(total) {
  if (total <= 0) return 0
  if (total === 1) return 1
  if (total === 2) return 2
  if (total <= 4) return 3
  return 4
}

// 生成近 weeks 周的活跃热力图，按周一对齐，未来日期以 future 占位
export function buildActivityHeatmap(tips, now = Date.now(), weeks = 5) {
  const anchor = new Date(now)
  const today = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate())
  const todayOrdinal = dayOrdinal(today.getTime())
  const weekday = (today.getDay() + 6) % 7
  const startOrdinal = todayOrdinal - weekday - (weeks - 1) * 7

  const counts = new Map()
  const add = (ts, field) => {
    const key = dayKey(ts)
    const entry = counts.get(key) || { created: 0, used: 0 }
    entry[field] += 1
    counts.set(key, entry)
  }

  for (const tip of tips) {
    if (tip.deletedAt) continue
    if (typeof tip.createdAt === "number" && tip.createdAt > 0) add(tip.createdAt, "created")
    for (const ts of usageTimestamps(tip)) add(ts, "used")
  }

  const days = []
  for (let index = 0; index < weeks * 7; index++) {
    const ordinal = startOrdinal + index
    const utc = new Date(ordinal * 86400000)
    const local = new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate())
    const bucket = counts.get(dayKey(local.getTime())) || { created: 0, used: 0 }
    const future = ordinal > todayOrdinal
    const total = future ? 0 : bucket.created + bucket.used
    days.push({
      key: dayKey(local.getTime()),
      label: formatMonthDay(local.getTime()),
      weekday: index % 7,
      today: ordinal === todayOrdinal,
      future,
      created: future ? 0 : bucket.created,
      used: future ? 0 : bucket.used,
      total,
      level: activityLevel(total),
    })
  }

  let createdTotal = 0
  let usedTotal = 0
  let activeDays = 0
  for (const day of days) {
    createdTotal += day.created
    usedTotal += day.used
    if (day.total > 0) activeDays += 1
  }

  return { days, weeks, createdTotal, usedTotal, activeDays }
}

// 汇总出现过新增或使用记录的本地日期序号，已删除的技巧不计入
function activityOrdinals(tips) {
  const ordinals = new Set()
  for (const tip of tips) {
    if (tip.deletedAt) continue
    if (typeof tip.createdAt === "number" && tip.createdAt > 0) {
      ordinals.add(dayOrdinal(tip.createdAt))
    }
    for (const ts of usageTimestamps(tip)) ordinals.add(dayOrdinal(ts))
  }
  return ordinals
}

// 按本地日期聚合使用记录，返回最近 limit 天及每天的使用次数（新的在前）
export function buildUsageHistory(tip, limit = 5) {
  const timestamps = usageTimestamps(tip)
    .slice()
    .sort((a, b) => b - a)
  const groups = []
  for (const ts of timestamps) {
    const key = dayKey(ts)
    const last = groups[groups.length - 1]
    if (last && last.key === key) {
      last.count += 1
      continue
    }
    groups.push({
      key,
      label: formatDate(ts),
      count: 1,
    })
  }
  return groups.slice(0, limit)
}

// 连续活跃天数：今天（或昨天）有活动即视为连续未中断，同时返回历史最长连续天数
export function buildActivityStreak(tips, now = Date.now()) {
  const ordinals = activityOrdinals(tips)
  if (ordinals.size === 0) return { current: 0, best: 0 }

  const today = dayOrdinal(now)
  let cursor = ordinals.has(today) ? today : ordinals.has(today - 1) ? today - 1 : null
  let current = 0
  while (cursor !== null && ordinals.has(cursor)) {
    current += 1
    cursor -= 1
  }

  let best = 0
  let run = 0
  let prev = null
  for (const day of [...ordinals].sort((a, b) => a - b)) {
    run = prev !== null && day === prev + 1 ? run + 1 : 1
    if (run > best) best = run
    prev = day
  }

  return { current, best }
}
