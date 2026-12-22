import { beforeEach, describe, expect, it } from "vitest"
import {
  backupAgeDays,
  buildBackup,
  LAST_BACKUP_KEY,
  mergeBackup,
  parseBackup,
  readLastBackupAt,
  readSnapshot,
  rememberLastBackup,
  saveSnapshot,
  SNAPSHOT_KEY,
} from "./backup"
import { USAGE_LOG_LIMIT } from "./usageActivity"

beforeEach(() => {
  localStorage.clear()
})

describe("parseBackup", () => {
  it("清理失效的引用并补齐缺失字段", () => {
    const result = parseBackup(
      JSON.stringify({
        tips: [
          {
            id: "tip-1",
            title: "标题",
            content: "内容",
            categoryId: "missing-cat",
            tagIds: ["tag-1", "missing-tag"],
            starred: 1,
          },
        ],
        categories: [{ id: "cat-1", name: "分类" }],
        tags: [{ id: "tag-1", name: "标签" }],
      })
    )

    expect(result.tips[0].categoryId).toBe(null)
    expect(result.tips[0].tagIds).toEqual(["tag-1"])
    expect(result.tips[0].starred).toBe(true)
    expect(result.categories[0].emoji).toBe("📌")
    expect(result.categories[0].color).toBeTruthy()
  })

  it("保留使用记录、步骤与回收站状态", () => {
    const result = parseBackup(
      JSON.stringify({
        tips: [
          {
            id: "tip-1",
            title: "标题",
            content: "内容",
            steps: ["第一步", " ", "第二步"],
            usageCount: 3,
            lastUsedAt: 1234,
            deletedAt: 5678,
          },
        ],
        categories: [],
        tags: [],
      })
    )

    expect(result.tips[0].steps).toEqual(["第一步", "第二步"])
    expect(result.tips[0].usageCount).toBe(3)
    expect(result.tips[0].lastUsedAt).toBe(1234)
    expect(result.tips[0].deletedAt).toBe(5678)
  })

  it("拒绝非法内容", () => {
    expect(() => parseBackup("not json")).toThrow("合法的 JSON")
    expect(() => parseBackup(JSON.stringify({ tips: [] }))).toThrow("格式不正确")
    expect(() =>
      parseBackup(JSON.stringify({ tips: [], categories: [], tags: [] }))
    ).toThrow("没有可导入的数据")
  })
})

describe("parseBackup 使用时间线", () => {
  const rawWithTip = (tip) =>
    JSON.stringify({ tips: [{ id: "tip-1", title: "标题", ...tip }], categories: [], tags: [] })

  it("保留合法的使用时间点，过滤非法值并按时间升序排列", () => {
    const result = parseBackup(
      rawWithTip({
        usageCount: 2,
        lastUsedAt: 2000,
        usageLog: [2000, "1000", null, -5, 0, 1000],
      })
    )

    expect(result.tips[0].usageLog).toEqual([1000, 2000])
    expect(result.tips[0].usageCount).toBe(2)
    expect(result.tips[0].lastUsedAt).toBe(2000)
  })

  it("缺少使用次数与最近使用时间时按时间线补齐", () => {
    const result = parseBackup(rawWithTip({ usageLog: [3000, 1000, 2000] }))

    expect(result.tips[0].usageCount).toBe(3)
    expect(result.tips[0].lastUsedAt).toBe(3000)
  })

  it("旧备份没有使用时间线时保留原有计数", () => {
    const result = parseBackup(rawWithTip({ usageCount: 4, lastUsedAt: 5000 }))

    expect(result.tips[0].usageLog).toEqual([])
    expect(result.tips[0].usageCount).toBe(4)
    expect(result.tips[0].lastUsedAt).toBe(5000)
  })

  it("超长使用时间线只保留最近的记录", () => {
    const log = Array.from({ length: USAGE_LOG_LIMIT + 3 }, (_, index) => index + 1)
    const result = parseBackup(rawWithTip({ usageLog: log }))

    expect(result.tips[0].usageLog).toHaveLength(USAGE_LOG_LIMIT)
    expect(result.tips[0].usageLog[0]).toBe(4)
    expect(result.tips[0].usageLog[result.tips[0].usageLog.length - 1]).toBe(log[log.length - 1])
  })

  it("导出后再解析可完整还原使用时间线", () => {
    const backup = buildBackup({
      tips: [
        {
          id: "tip-1",
          title: "标题",
          content: "",
          categoryId: null,
          tagIds: [],
          starred: false,
          usageCount: 2,
          lastUsedAt: 2000,
          usageLog: [1000, 2000],
          createdAt: 1,
          updatedAt: 1,
        },
      ],
      categories: [],
      tags: [],
    })

    const result = parseBackup(JSON.stringify(backup))

    expect(result.tips[0].usageLog).toEqual([1000, 2000])
    expect(result.tips[0].usageCount).toBe(2)
    expect(result.tips[0].lastUsedAt).toBe(2000)
  })
})

describe("mergeBackup", () => {
  const tip = (id, title, updatedAt) => ({
    id,
    title,
    content: "",
    categoryId: null,
    tagIds: [],
    starred: false,
    createdAt: updatedAt,
    updatedAt,
  })

  it("按 id 去重，技巧保留更新时间较新的版本", () => {
    const merged = mergeBackup(
      {
        categories: [{ id: "cat-1", name: "本地分类" }],
        tags: [{ id: "tag-1", name: "本地标签" }],
        tips: [tip("tip-1", "本地旧标题", 1), tip("tip-local", "本地独有", 10)],
      },
      {
        categories: [{ id: "cat-1", name: "导入分类" }, { id: "cat-3", name: "导入分类3" }],
        tags: [{ id: "tag-1", name: "导入标签" }, { id: "tag-2", name: "导入标签2" }],
        tips: [tip("tip-1", "导入新标题", 5), tip("tip-2", "导入独有", 20)],
      }
    )

    expect(merged.tips).toHaveLength(3)
    expect(merged.tips.find((t) => t.id === "tip-1").title).toBe("导入新标题")
    expect(merged.tips.find((t) => t.id === "tip-local")).toBeTruthy()
    expect(merged.tips.find((t) => t.id === "tip-2")).toBeTruthy()
    expect(merged.categories.map((c) => c.name)).toEqual(["本地分类", "导入分类3"])
    expect(merged.tags.map((t) => t.name)).toEqual(["本地标签", "导入标签2"])
  })

  it("导入版本较旧时保留本地技巧", () => {
    const merged = mergeBackup(
      { categories: [], tags: [], tips: [tip("tip-1", "本地版本", 10)] },
      { categories: [], tags: [], tips: [tip("tip-1", "导入旧版本", 1)] }
    )

    expect(merged.tips).toHaveLength(1)
    expect(merged.tips[0].title).toBe("本地版本")
  })
})

describe("自动备份快照", () => {
  it("保存后可读取，损坏时返回 null", () => {
    expect(readSnapshot()).toBeNull()

    expect(
      saveSnapshot({
        categories: [],
        tags: [],
        tips: [
          {
            id: "tip-1",
            title: "快照技巧",
            content: "",
            categoryId: null,
            tagIds: [],
            starred: false,
            createdAt: 1,
            updatedAt: 1,
          },
        ],
      })
    ).toBe(true)

    expect(localStorage.getItem(SNAPSHOT_KEY)).toContain("lifeskill")
    expect(readSnapshot().tips[0].title).toBe("快照技巧")

    localStorage.setItem(SNAPSHOT_KEY, "not json")
    expect(readSnapshot()).toBeNull()
  })
})

describe("buildBackup", () => {
  it("包含数据、步骤进度与版本信息", () => {
    const data = buildBackup({
      tips: [],
      categories: [],
      tags: [],
      stepProgress: { "tip-1": [0] },
    })
    expect(data.app).toBe("lifeskill")
    expect(data.version).toBe(2)
    expect(data.stepProgress).toEqual({ "tip-1": [0] })
    expect(typeof data.exportedAt).toBe("string")
  })

  it("没有步骤进度时导出空对象", () => {
    expect(buildBackup({ tips: [], categories: [], tags: [] }).stepProgress).toEqual({})
  })
})

describe("parseBackup 步骤进度", () => {
  const rawWith = (stepProgress) =>
    JSON.stringify({
      tips: [{ id: "tip-1", title: "标题", content: "", steps: ["一", "二"] }],
      categories: [],
      tags: [],
      stepProgress,
    })

  it("保留有效进度并清洗非法下标", () => {
    const result = parseBackup(rawWith({ "tip-1": [0, 5, 0, "1"], gone: [0] }))

    expect(result.stepProgress).toEqual({ "tip-1": [0] })
  })

  it("旧备份没有该字段时返回空对象", () => {
    expect(parseBackup(rawWith(undefined)).stepProgress).toEqual({})
    expect(parseBackup(rawWith([])).stepProgress).toEqual({})
  })

  it("技巧不存在或没有步骤时跳过对应进度", () => {
    const result = parseBackup(
      JSON.stringify({
        tips: [{ id: "tip-1", title: "无步骤技巧", content: "" }],
        categories: [],
        tags: [],
        stepProgress: { "tip-1": [0], "tip-2": [0] },
      })
    )

    expect(result.stepProgress).toEqual({})
  })
})

describe("上次备份时间", () => {
  it("记录后可读取，非法值视为从未备份", () => {
    expect(readLastBackupAt()).toBeNull()

    rememberLastBackup(1000)
    expect(readLastBackupAt()).toBe(1000)
    expect(localStorage.getItem(LAST_BACKUP_KEY)).toBe("1000")

    localStorage.setItem(LAST_BACKUP_KEY, "not-a-time")
    expect(readLastBackupAt()).toBeNull()
  })

  it("按天计算距上次备份的天数", () => {
    const now = Date.UTC(2026, 11, 19, 12, 0, 0)

    expect(backupAgeDays(null, now)).toBeNull()
    expect(backupAgeDays(now - 86400000 * 3, now)).toBe(3)
    expect(backupAgeDays(now - 1000, now)).toBe(0)
    // 时间在未来时按 0 处理，避免出现负数天数
    expect(backupAgeDays(now + 86400000, now)).toBe(0)
  })
})
