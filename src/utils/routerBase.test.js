import { describe, expect, it } from "vitest"
import { resolveBasename } from "./routerBase"

describe("resolveBasename", () => {
  it("根路径部署直接使用根 basename", () => {
    expect(resolveBasename("/", "/")).toBe("/")
    expect(resolveBasename("/", "/stats")).toBe("/")
  })

  it("页面确实位于构建基路径下时使用该前缀", () => {
    expect(resolveBasename("/life-skill/", "/life-skill/")).toBe("/life-skill")
    expect(resolveBasename("/life-skill/", "/life-skill/stats")).toBe("/life-skill")
    expect(resolveBasename("/life-skill", "/life-skill/tips/1")).toBe("/life-skill")
  })

  it("资源挂载路径与页面路径不一致时退回根路径", () => {
    expect(resolveBasename("/_assets/abc123/", "/")).toBe("/")
    expect(resolveBasename("/_assets/abc123/", "/stats")).toBe("/")
  })

  it("仅前缀相同但路径边界不一致时不匹配", () => {
    expect(resolveBasename("/life-skill/", "/life-skill-other")).toBe("/")
  })

  it("空值与缺少结尾斜杠时都能正确归一化", () => {
    expect(resolveBasename("", "/anything")).toBe("/")
    expect(resolveBasename("./", "/")).toBe("/")
  })
})
