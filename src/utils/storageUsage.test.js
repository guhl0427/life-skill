import { beforeEach, describe, expect, it } from "vitest"
import { collectStorageUsage, formatBytes } from "./storageUsage"

beforeEach(() => {
  localStorage.clear()
})

describe("formatBytes", () => {
  it("按字节、KB、MB 展示并保留一位小数", () => {
    expect(formatBytes(0)).toBe("0 B")
    expect(formatBytes(512)).toBe("512 B")
    expect(formatBytes(1024)).toBe("1 KB")
    expect(formatBytes(1536)).toBe("1.5 KB")
    expect(formatBytes(128 * 1024)).toBe("128 KB")
    expect(formatBytes(3.5 * 1024 * 1024)).toBe("3.5 MB")
  })

  it("非法值按 0 处理", () => {
    expect(formatBytes(-1)).toBe("0 B")
    expect(formatBytes(undefined)).toBe("0 B")
    expect(formatBytes(Number.NaN)).toBe("0 B")
  })
})

describe("collectStorageUsage", () => {
  it("空存储时返回 0", () => {
    expect(collectStorageUsage()).toEqual({ totalBytes: 0, keyCount: 0, entries: [] })
  })

  it("只统计本应用写入的键，并包含键名长度", () => {
    localStorage.setItem("ls_tips", "[]")
    localStorage.setItem("other_app", "xxxxxxxx")

    const usage = collectStorageUsage()

    expect(usage.keyCount).toBe(1)
    expect(usage.entries).toEqual([{ key: "ls_tips", bytes: "ls_tips".length + 2 }])
    expect(usage.totalBytes).toBe("ls_tips".length + 2)
  })

  it("累计多个键的占用", () => {
    localStorage.setItem("ls_tips", "12345")
    localStorage.setItem("ls_tags", "123")

    const usage = collectStorageUsage()

    expect(usage.keyCount).toBe(2)
    expect(usage.totalBytes).toBe("ls_tips".length + "ls_tags".length + 8)
  })
})
