// 本地存储占用统计：只统计本应用写入的键，避免把同源的其他数据算进来
const STORAGE_PREFIX = "ls_"

function byteLength(text) {
  if (!text) return 0
  if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(text).length
  return encodeURIComponent(text).replace(/%[0-9A-F]{2}/g, "x").length
}

// 以 1024 为进制展示占用，小于 1 KB 时按字节展示
export function formatBytes(bytes) {
  const value = Number.isFinite(bytes) && bytes > 0 ? bytes : 0
  if (value < 1024) return value + " B"
  const kb = value / 1024
  if (kb < 1024) return Math.round(kb * 10) / 10 + " KB"
  return Math.round((kb / 1024) * 10) / 10 + " MB"
}

// 汇总本应用在 localStorage 中的键数量与占用，键名与内容都计入
export function collectStorageUsage() {
  const result = { totalBytes: 0, keyCount: 0, entries: [] }
  let storage = null
  try {
    storage = localStorage
  } catch {
    return result
  }
  if (!storage) return result

  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index)
    if (!key || !key.startsWith(STORAGE_PREFIX)) continue
    const value = storage.getItem(key) || ""
    const bytes = byteLength(key) + byteLength(value)
    result.totalBytes += bytes
    result.keyCount += 1
    result.entries.push({ key, bytes })
  }
  return result
}
