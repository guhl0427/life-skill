const STEP_PROGRESS_KEY = "ls_step_progress"

// 读取全部技巧的步骤进度，格式为 { [tipId]: number[] }
function readStore() {
  let raw = null
  try {
    raw = localStorage.getItem(STEP_PROGRESS_KEY)
  } catch {
    return {}
  }
  if (!raw) return {}

  let parsed = null
  try {
    parsed = JSON.parse(raw)
  } catch {
    return {}
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {}
  return parsed
}

function persistStore(store) {
  try {
    if (Object.keys(store).length > 0) {
      localStorage.setItem(STEP_PROGRESS_KEY, JSON.stringify(store))
    } else {
      localStorage.removeItem(STEP_PROGRESS_KEY)
    }
  } catch {
    // 存储不可用时忽略，不影响勾选交互
  }
}

// 只保留当前步骤范围内的有效下标，步骤被删减后旧进度自动失效
export function sanitizeIndices(indices, total) {
  if (!Array.isArray(indices) || !Number.isInteger(total) || total <= 0) return []
  const valid = []
  for (const index of indices) {
    if (!Number.isInteger(index) || index < 0 || index >= total) continue
    if (!valid.includes(index)) valid.push(index)
  }
  return valid.sort((a, b) => a - b)
}

export function readStepProgress(tipId, total) {
  if (!tipId) return []
  return sanitizeIndices(readStore()[tipId], total)
}

// 切换某一步的完成状态，返回最新进度
export function toggleStepProgress(tipId, index, total) {
  if (
    !tipId ||
    !Number.isInteger(index) ||
    !Number.isInteger(total) ||
    index < 0 ||
    index >= total
  ) {
    return readStepProgress(tipId, total)
  }

  const current = readStepProgress(tipId, total)
  const next = current.includes(index)
    ? current.filter((item) => item !== index)
    : [...current, index].sort((a, b) => a - b)

  const store = readStore()
  if (next.length > 0) store[tipId] = next
  else delete store[tipId]
  persistStore(store)
  return next
}

export function clearStepProgress(tipId) {
  if (!tipId) return
  const store = readStore()
  if (!(tipId in store)) return
  delete store[tipId]
  persistStore(store)
}

// 汇总所有已勾选过步骤的技巧进度，供列表展示与筛选；未开始或无步骤的技巧不返回
export function buildStepProgress(tips) {
  const progress = new Map()
  if (!Array.isArray(tips)) return progress

  const store = readStore()
  for (const tip of tips) {
    if (!tip || !tip.id || tip.deletedAt) continue
    const total = (tip.steps || []).length
    if (total === 0) continue
    const done = sanitizeIndices(store[tip.id], total).length
    if (done === 0) continue
    progress.set(tip.id, { done, total, ratio: done / total })
  }
  return progress
}

// 汇总勾选了部分步骤但还没做完的技巧，按完成度从高到低排列，供首页提示继续
export function listPendingStepProgress(tips) {
  const pending = []
  for (const [id, item] of buildStepProgress(tips)) {
    if (item.done >= item.total) continue
    pending.push({ id, ...item })
  }
  return pending.sort((a, b) => b.ratio - a.ratio)
}

// 导出全部步骤进度，供备份使用；只保留当前技巧列表里依然有效的条目
export function readStepProgressMap(tips) {
  const map = {}
  if (!Array.isArray(tips)) return map

  const store = readStore()
  for (const tip of tips) {
    if (!tip || !tip.id) continue
    const indices = sanitizeIndices(store[tip.id], (tip.steps || []).length)
    if (indices.length > 0) map[tip.id] = indices
  }
  return map
}

// 用备份里的进度覆盖对应技巧，其余技巧的进度保持不变，返回实际恢复的技巧数
export function applyStepProgress(progress, tips) {
  if (!progress || typeof progress !== "object" || Array.isArray(progress)) return 0
  if (!Array.isArray(tips)) return 0

  const stepsById = new Map(
    tips.filter((tip) => tip && tip.id).map((tip) => [tip.id, (tip.steps || []).length])
  )
  const store = readStore()
  let applied = 0

  for (const [tipId, indices] of Object.entries(progress)) {
    if (!stepsById.has(tipId)) continue
    const next = sanitizeIndices(indices, stepsById.get(tipId))
    if (next.length > 0) {
      store[tipId] = next
      applied++
    } else {
      delete store[tipId]
    }
  }

  persistStore(store)
  return applied
}
