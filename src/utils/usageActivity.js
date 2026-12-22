import { formatDate, formatMonthDay } from "./format"

// 每条技巧最多保留的使用时间点，避免 localStorage 无限增长
export const USAGE_LOG_LIMIT = 60

// 超过该天数没有使用记录的技巧视为“久未使用”
export const STALE_USAGE_DAYS = 30
const DAY_MS = 86400000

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

// 清洗外部导入的使用时间点：过滤非法值并按时间升序，超出上限时保留最近的记录
export function sanitizeUsageLog(log) {
  if (!Array.isArray(log)) return []
  return log
    .filter((ts) => typeof ts === "number" && Number.isFinite(ts) && ts > 0)
    .sort((a, b) => a - b)
    .slice(-USAGE_LOG_LIMIT)
}

// 用过但超过阈值天数没再使用的技巧；从未使用的技巧由“未用过”筛选负责
export function isStaleUsage(tip, now = Date.now(), days = STALE_USAGE_DAYS) {
  if (!tip || (tip.usageCount || 0) <= 0) return false
  const last = typeof tip.lastUsedAt === "number" && tip.lastUsedAt > 0 ? tip.lastUsedAt : null
  // 有使用次数却缺少最近使用时间时无法判断新鲜度，按久未使用处理
  if (last === null) return true
  return now - last >= days * DAY_MS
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

const WEEKDAY_LABELS = ["日", "一", "二", "三", "四", "五", "六"]

// 汇总最近 weeks 周的活动热力图：按周分列、按星期分行，每格统计当天的新增与使用次数
export function buildActivityHeatmap(tips, now = Date.now(), weeks = 12) {
  if (!Number.isInteger(weeks) || weeks <= 0) {
    return { columns: [], activeDays: 0, total: 0, max: 0 }
  }

  const today = new Date(now)
  // 从本周日往回推，保证最后一列包含今天，且每列都对齐到一个自然周
  const first = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay() - (weeks - 1) * 7)
  const firstOrdinal = dayOrdinal(first.getTime())
  const todayOrdinal = dayOrdinal(now)

  const counts = new Map()
  const bump = (ordinal, field) => {
    if (ordinal < firstOrdinal || ordinal > todayOrdinal) return
    const bucket = counts.get(ordinal) || { created: 0, used: 0 }
    bucket[field] += 1
    counts.set(ordinal, bucket)
  }

  const list = Array.isArray(tips) ? tips : []
  for (const tip of list) {
    if (!tip || tip.deletedAt) continue
    if (tip.createdAt) bump(dayOrdinal(tip.createdAt), "created")
    for (const ts of usageTimestamps(tip)) bump(dayOrdinal(ts), "used")
  }

  let activeDays = 0
  let total = 0
  let max = 0
  const columns = []

  for (let week = 0; week < weeks; week++) {
    const days = []
    let monthLabel = ""
    for (let index = 0; index < 7; index++) {
      const day = new Date(first.getFullYear(), first.getMonth(), first.getDate() + week * 7 + index)
      const ts = day.getTime()
      const ordinal = dayOrdinal(ts)
      const future = ordinal > todayOrdinal
      const bucket = counts.get(ordinal) || { created: 0, used: 0 }
      const count = future ? 0 : bucket.created + bucket.used

      if (!future) {
        total += count
        if (count > 0) activeDays += 1
        if (count > max) max = count
      }
      // 用每月 1 日标记月份，避免月份标签挤在一起
      if (day.getDate() === 1) monthLabel = day.getMonth() + 1 + "月"

      days.push({
        ts,
        label: formatDate(ts),
        weekday: WEEKDAY_LABELS[day.getDay()],
        created: future ? 0 : bucket.created,
        used: future ? 0 : bucket.used,
        count,
        level: 0,
        future,
      })
    }
    if (week === 0 && !monthLabel) monthLabel = new Date(days[0].ts).getMonth() + 1 + "月"
    columns.push({ ts: days[0].ts, monthLabel, days })
  }

  // 按窗口内的单日最高活动量换算 1-4 级强度
  if (max > 0) {
    for (const column of columns) {
      for (const day of column.days) {
        if (day.count > 0) day.level = Math.min(4, Math.ceil((day.count / max) * 4))
      }
    }
  }

  return { columns, activeDays, total, max }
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

// 按分类汇总技巧数与累计使用次数，已删除技巧不计入，失效分类归入未分类
export function buildCategoryUsage(tips, categories) {
  const active = Array.isArray(tips) ? tips.filter((tip) => tip && !tip.deletedAt) : []
  const categoryList = Array.isArray(categories) ? categories.filter((cat) => cat && cat.id) : []
  const knownIds = new Set(categoryList.map((cat) => cat.id))
  const counts = new Map(
    categoryList.map((cat) => [cat.id, { tipCount: 0, usageCount: 0 }])
  )
  let uncategorizedTips = 0
  let uncategorizedUsage = 0
  let totalUsage = 0

  for (const tip of active) {
    const usage =
      typeof tip.usageCount === "number" && tip.usageCount > 0 ? tip.usageCount : 0
    totalUsage += usage
    if (tip.categoryId && knownIds.has(tip.categoryId)) {
      const bucket = counts.get(tip.categoryId)
      bucket.tipCount += 1
      bucket.usageCount += usage
    } else {
      uncategorizedTips += 1
      uncategorizedUsage += usage
    }
  }

  const items = categoryList.map((cat) => {
    const bucket = counts.get(cat.id) || { tipCount: 0, usageCount: 0 }
    return { ...cat, tipCount: bucket.tipCount, usageCount: bucket.usageCount }
  })

  return {
    items,
    uncategorized: { tipCount: uncategorizedTips, usageCount: uncategorizedUsage },
    totalTips: active.length,
    totalUsage,
  }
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
