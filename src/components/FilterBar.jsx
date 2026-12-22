import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useApp } from "../context/useApp"
import { STALE_USAGE_DAYS } from "../utils/usageActivity"
import Select from "./Select"

const CAT_PREVIEW = 10

const chipBase =
  "inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-pill border-[1.5px] px-3.5 py-1.5 text-[13px] font-medium leading-none transition-all duration-200 max-md:shrink-0 max-[480px]:px-3 max-[480px]:py-1 max-[480px]:text-xs"
const chipIdle =
  "border-line bg-card text-ink-soft shadow-[1px_2px_0_var(--line-soft)] hover:-translate-y-px hover:border-primary hover:text-primary hover:shadow-[2px_3px_0_var(--line-soft)]"
const chipActive =
  "border-primary bg-primary text-on-primary shadow-[2px_2px_0_var(--line)]"
const chipActiveSoft =
  "border-primary bg-primary-light text-ink shadow-[1px_2px_0_var(--line-soft)]"
const chipMore =
  "cursor-pointer whitespace-nowrap rounded-pill border-[1.5px] border-dashed border-line bg-paper-deep px-3.5 py-1.5 text-[13px] leading-none text-ink-faint transition-colors duration-200 hover:border-primary hover:text-primary max-md:shrink-0 max-[480px]:px-3 max-[480px]:py-1 max-[480px]:text-xs"
const chipExtra =
  "inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-pill border-[1.5px] border-primary bg-primary-light px-3 py-1.5 text-[13px] font-medium leading-none text-ink transition-all duration-200 hover:border-primary-hover hover:text-primary max-md:shrink-0 max-[480px]:px-2.5 max-[480px]:py-1 max-[480px]:text-xs"

export default function FilterBar({
  activeCat,
  onCatChange,
  activeStarred,
  onStarredChange,
  pinned,
  onPinnedChange,
  neverUsed,
  onNeverUsedChange,
  stale,
  onStaleChange,
  staleCount = 0,
  inProgress,
  onInProgressChange,
  inProgressCount = 0,
  activeTags,
  tagMode = "all",
  onTagModeChange,
  untagged,
  uncategorized,
  search,
  onClearSearch,
  onClearTag,
  onClearTags,
  onTagToggle,
  onClearExtra,
  onReset,
  sort,
  onSortChange,
}) {
  const { categories, tags, tips, tagMap } = useApp()
  const [showAllCats, setShowAllCats] = useState(false)
  const [stuck, setStuck] = useState(false)
  const [tagOpen, setTagOpen] = useState(false)
  const barRef = useRef(null)
  const tagButtonRef = useRef(null)
  const tagPanelRef = useRef(null)
  const isAll = !activeCat && !activeStarred && !pinned && !neverUsed && !stale && !inProgress && activeTags.length === 0 && !untagged && !uncategorized && !search

  // 吸顶状态：吸附到顶部时切换为单行 + 横向滚动，并显示磨砂底框
  useLayoutEffect(() => {
    const bar = barRef.current
    if (!bar) return
    let offset = 0
    let lastStuck = false
    let rafId = 0
    const timers = []

    const measure = () => {
      offset = parseFloat(getComputedStyle(bar).top) || 0
    }
    const update = () => {
      const next = bar.getBoundingClientRect().top <= offset + 1
      if (next !== lastStuck) {
        lastStuck = next
        setStuck(next)
      }
    }
    const onResize = () => {
      measure()
      update()
    }

    measure()
    update()
    // 返回或刷新时滚动位置可能在挂载后才恢复，多校准几次避免吸顶状态漏判
    if (typeof requestAnimationFrame === "function") {
      rafId = requestAnimationFrame(update)
    }
    ;[120, 350, 800].forEach((ms) => timers.push(window.setTimeout(update, ms)))
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", onResize)
    window.addEventListener("pageshow", update)
    window.addEventListener("load", update)
    document.addEventListener("animationend", update)
    return () => {
      if (rafId && typeof cancelAnimationFrame === "function") cancelAnimationFrame(rafId)
      timers.forEach((id) => window.clearTimeout(id))
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", onResize)
      window.removeEventListener("pageshow", update)
      window.removeEventListener("load", update)
      document.removeEventListener("animationend", update)
    }
  }, [])

  const visibleCategories = useMemo(() => {
    if (showAllCats || categories.length <= CAT_PREVIEW) return categories
    const preview = categories.slice(0, CAT_PREVIEW)
    if (activeCat && activeCat !== "__none__" && !preview.some((cat) => cat.id === activeCat)) {
      const active = categories.find((cat) => cat.id === activeCat)
      if (active) preview.push(active)
    }
    return preview
  }, [showAllCats, categories, activeCat])

  const tipsByCategory = useMemo(() => {
    const counts = new Map()
    for (const tip of tips) {
      if (tip.deletedAt || !tip.categoryId) continue
      counts.set(tip.categoryId, (counts.get(tip.categoryId) || 0) + 1)
    }
    return counts
  }, [tips])

  const tipsByTag = useMemo(() => {
    const counts = new Map()
    for (const tip of tips) {
      if (tip.deletedAt) continue
      for (const id of tip.tagIds || []) {
        counts.set(id, (counts.get(id) || 0) + 1)
      }
    }
    return counts
  }, [tips])

  useEffect(() => {
    if (!tagOpen) return
    const onPointerDown = (e) => {
      if (tagButtonRef.current?.contains(e.target) || tagPanelRef.current?.contains(e.target)) return
      setTagOpen(false)
    }
    const onKeyDown = (e) => {
      if (e.key === "Escape") setTagOpen(false)
    }
    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [tagOpen])

  return (
    <div
      ref={barRef}
      className={
        "sticky top-[var(--header-height)] z-[9] -mx-8 mb-5 flex flex-wrap items-center gap-3 border-b border-dashed px-8 py-2.5 transition-[border-color,box-shadow,background-color] duration-200 max-md:-mx-4 max-md:px-4 max-md:py-2 max-[480px]:-mx-3.5 max-[480px]:px-3.5 " +
        (stuck ? "max-md:flex-nowrap " : "") +
        (stuck
          ? "border-line-soft bg-paper/90 shadow-[0_12px_18px_-16px_rgba(38,36,30,0.55)] backdrop-blur-md"
          : "border-line-soft")
      }
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <div
          className={
            "flex min-w-0 flex-wrap gap-2 " +
            (stuck ? "max-md:flex-nowrap max-md:overflow-x-auto max-md:scrollbar-none" : "")
          }
        >
          <button
            type="button"
            className={`${chipBase} ${isAll ? chipActive : chipIdle}`}
            onClick={() => onReset?.()}
            aria-pressed={isAll}
          >
            全部
          </button>
          <button
            type="button"
            className={`${chipBase} ${activeStarred ? chipActive : chipIdle}`}
            onClick={() => onStarredChange?.()}
            aria-pressed={!!activeStarred}
          >
            ⭐ 已收藏
          </button>
          <button
            type="button"
            className={`${chipBase} ${pinned ? chipActive : chipIdle}`}
            onClick={() => onPinnedChange?.()}
            aria-pressed={!!pinned}
          >
            📌 置顶
          </button>
          <button
            type="button"
            className={`${chipBase} ${neverUsed ? chipActive : chipIdle}`}
            onClick={() => onNeverUsedChange?.()}
            aria-pressed={!!neverUsed}
            title="只看还没有记录过使用的技巧"
          >
            🌱 未用过
          </button>
          <button
            type="button"
            className={`${chipBase} ${stale ? chipActive : chipIdle}`}
            onClick={() => onStaleChange?.()}
            aria-pressed={!!stale}
            title={`只看用过但超过 ${STALE_USAGE_DAYS} 天没再使用的技巧`}
          >
            ⏰ 久未使用
            {staleCount > 0 && (
              <span className="ml-0.5 text-[11px] tabular-nums opacity-60">{staleCount}</span>
            )}
          </button>
          <button
            type="button"
            className={`${chipBase} ${inProgress ? chipActive : chipIdle}`}
            onClick={() => onInProgressChange?.()}
            aria-pressed={!!inProgress}
            title="只看勾选了部分步骤、还没做完的技巧"
          >
            🧩 进行中
            {inProgressCount > 0 && (
              <span className="ml-0.5 text-[11px] tabular-nums opacity-60">{inProgressCount}</span>
            )}
          </button>
          <button
            type="button"
            ref={tagButtonRef}
            className={`${chipBase} ${tagOpen || activeTags.length > 0 ? chipActiveSoft : chipIdle}`}
            onClick={() => setTagOpen((v) => !v)}
            aria-expanded={tagOpen}
          >
            🏷️ 标签
            {activeTags.length > 0 && (
              <span className="ml-1 rounded-full bg-primary px-1.5 text-[10px] leading-4 tabular-nums text-on-primary">
                {activeTags.length}
              </span>
            )}
          </button>
          {search && (
            <button
              type="button"
              className={chipExtra}
              onClick={onClearSearch}
              aria-label={`清除搜索：${search}`}
            >
              <span className="max-w-[160px] truncate">搜索「{search}」</span>
              <span aria-hidden="true" className="text-[11px]">✕</span>
            </button>
          )}
          {activeTags.map((id) => {
            const name = tagMap.get(id)?.name || ""
            return (
              <button
                key={id}
                type="button"
                className={chipExtra}
                onClick={() => onClearTag?.(id)}
                aria-label={`清除标签筛选：${name}`}
              >
                #{name}
                <span aria-hidden="true" className="text-[11px]">✕</span>
              </button>
            )
          })}
          {(untagged || uncategorized) && (
            <button
              type="button"
              className={chipExtra}
              onClick={onClearExtra}
              aria-label={`清除${untagged ? "无标签" : "未分类"}筛选`}
            >
              {untagged ? "无标签" : "未分类"}
              <span aria-hidden="true" className="text-[11px]">✕</span>
            </button>
          )}
          {visibleCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`${chipBase} ${activeCat === cat.id ? chipActiveSoft : chipIdle}`}
              style={activeCat === cat.id ? { background: cat.color + "2E", borderColor: cat.color } : undefined}
              onClick={() => onCatChange(activeCat === cat.id ? "" : cat.id)}
              aria-pressed={activeCat === cat.id}
            >
              {cat.emoji} {cat.name}
              {tipsByCategory.get(cat.id) > 0 && (
                <span className="ml-0.5 text-[11px] tabular-nums opacity-60">
                  {tipsByCategory.get(cat.id)}
                </span>
              )}
            </button>
          ))}
          {categories.length > CAT_PREVIEW && (
            <button
              type="button"
              className={chipMore}
              aria-expanded={showAllCats}
              onClick={() => setShowAllCats((v) => !v)}
            >
              {showAllCats ? "收起分类" : `更多分类 +${categories.length - CAT_PREVIEW}`}
            </button>
          )}
        </div>
      </div>

      <Select
        ariaLabel="排序方式"
        className={"shrink-0 " + (stuck ? "" : "max-md:w-full")}
        triggerClassName="cursor-pointer rounded-pill border-[1.5px] border-line bg-card py-1.5 pl-3.5 pr-3 text-[13px] font-medium text-ink-soft shadow-[1px_2px_0_var(--line-soft)] transition-all duration-200 hover:border-primary hover:text-ink max-[480px]:py-1 max-[480px]:pl-2.5 max-[480px]:text-xs"
        value={sort}
        onChange={onSortChange}
        options={[
          // 只有搜索时相关度才有意义，避免无关键词时出现无用的排序项
          ...(search ? [{ value: "relevance", label: "相关度" }] : []),
          { value: "newest", label: "最新" },
          { value: "updated", label: "最近更新" },
          { value: "most", label: "最常用" },
          { value: "least", label: "最少使用" },
          { value: "oldest", label: "最早" },
          { value: "title", label: "标题 A-Z" },
        ]}
      />

      {tagOpen && (
        <div
          ref={tagPanelRef}
          className="absolute left-0 right-0 top-full z-30 mt-2 animate-[slideUp_0.18s_ease-out] rounded-sketch border-[1.5px] border-line bg-card p-4 shadow-ink-hover"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <span className="font-display text-sm text-ink">
              按标签筛选
              {activeTags.length > 0 && (
                <span className="ml-1 text-xs font-normal text-ink-faint">已选 {activeTags.length} 个</span>
              )}
            </span>
            <div className="flex items-center gap-3">
              {activeTags.length > 1 && (
                <div
                  role="group"
                  aria-label="标签匹配方式"
                  className="flex overflow-hidden rounded-pill border-[1.5px] border-line"
                >
                  <button
                    type="button"
                    className={
                      "px-3 py-1 text-[11px] leading-none transition-colors duration-200 " +
                      (tagMode === "all"
                        ? "bg-primary text-on-primary"
                        : "bg-card text-ink-soft hover:bg-primary-light hover:text-ink")
                    }
                    aria-pressed={tagMode === "all"}
                    onClick={() => onTagModeChange?.("all")}
                  >
                    全部满足
                  </button>
                  <button
                    type="button"
                    className={
                      "border-l-[1.5px] border-line px-3 py-1 text-[11px] leading-none transition-colors duration-200 " +
                      (tagMode === "any"
                        ? "bg-primary text-on-primary"
                        : "bg-card text-ink-soft hover:bg-primary-light hover:text-ink")
                    }
                    aria-pressed={tagMode === "any"}
                    onClick={() => onTagModeChange?.("any")}
                  >
                    任一满足
                  </button>
                </div>
              )}
              {activeTags.length > 0 && (
                <button
                  type="button"
                  className="text-xs text-primary hover:underline"
                  onClick={onClearTags}
                >
                  清除
                </button>
              )}
              <button
                type="button"
                aria-label="关闭标签筛选"
                className="flex h-6 w-6 items-center justify-center rounded-full text-sm text-ink-faint transition-colors hover:bg-paper-deep hover:text-ink"
                onClick={() => setTagOpen(false)}
              >
                ✕
              </button>
            </div>
          </div>
          <div
            role="group"
            aria-label="标签筛选"
            className="flex max-h-[45vh] flex-wrap gap-2 overflow-y-auto"
          >
            {tags.map((tag) => {
              const active = activeTags.includes(tag.id)
              const count = tipsByTag.get(tag.id) || 0
              return (
                <button
                  key={tag.id}
                  type="button"
                  className={`${chipBase} ${active ? chipActive : chipIdle}`}
                  onClick={() => onTagToggle?.(tag.id)}
                  aria-pressed={active}
                >
                  #{tag.name}
                  {count > 0 && (
                    <span className="ml-0.5 text-[11px] tabular-nums opacity-60">{count}</span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
