import { useState, useMemo, useEffect } from "react"
import { useSearchParams, useLocation, Link } from "react-router-dom"
import { useApp } from "../context/useApp"
import TipCard from "../components/TipCard"
import DailyTip from "../components/DailyTip"
import FilterBar from "../components/FilterBar"
import ConfirmDialog from "../components/ConfirmDialog"
import Select from "../components/Select"
import { matchesTip, sortByRelevance } from "../utils/search"
import { readRecentTipIds, clearRecentTips } from "../utils/recentTips"
import { listPendingStepProgress, buildStepProgress } from "../utils/stepProgress"
import { isStaleUsage } from "../utils/usageActivity"
import { downloadTipsMarkdown } from "../utils/exportTip"
import Icon from "../components/Icon"
import { btnOutline, btnDanger, btnSm, btnPrimary, pageTitle, pageEyebrow, pageSubtitle } from "../components/ui"

const SORT_VALUES = ["relevance", "newest", "oldest", "title", "updated", "most", "least"]

const batchSelectTrigger =
  "cursor-pointer rounded-pill border-[1.5px] border-line bg-card py-1.5 pl-3.5 pr-3 text-[13px] text-ink-soft transition-colors duration-200 hover:border-primary hover:text-ink"

// 有关键词时默认按相关度排序；没有关键词时相关度没有意义，回退为最新
function resolveSort(sortParam, query) {
  const value = SORT_VALUES.includes(sortParam) ? sortParam : ""
  if (value === "relevance") return query.trim() ? "relevance" : "newest"
  if (value) return value
  return query.trim() ? "relevance" : "newest"
}

export default function Home() {
  const {
    tips, categories, tags, categoryMap, tagMap,
    deleteTip, updateTips, restoreTip, markUsed, undoLastUse,
  } = useApp()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeCat = searchParams.get("cat") || ""
  const search = searchParams.get("q") || ""
  const activeStarred = searchParams.get("starred") === "1"
  const pinnedOnly = searchParams.get("pinned") === "1"
  const activeTags = useMemo(
    () => [...new Set(searchParams.getAll("tag"))].filter((id) => tagMap.has(id)),
    [searchParams, tagMap]
  )
  const tagMode = searchParams.get("tagMode") === "any" ? "any" : "all"
  const untaggedOnly = searchParams.get("untagged") === "1"
  const usageParam = searchParams.get("usage") || ""
  const neverUsedOnly = usageParam === "never"
  const staleOnly = usageParam === "stale"
  const inProgressOnly = searchParams.get("steps") === "active"
  const sortParam = searchParams.get("sort")
  const sort = useMemo(() => resolveSort(sortParam, search), [sortParam, search])
  const [deleteId, setDeleteId] = useState(null)
  const [notice, setNotice] = useState(() =>
    location.state?.deletedId ? "已移入回收站，可点击撤销" : ""
  )
  const [undoAction, setUndoAction] = useState(() =>
    location.state?.deletedId ? { type: "delete", id: location.state.deletedId } : null
  )
  const [selectMode, setSelectMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  const [batchCat, setBatchCat] = useState("")
  const [batchTag, setBatchTag] = useState("")
  const [confirmBatchDelete, setConfirmBatchDelete] = useState(false)
  const [recentIds, setRecentIds] = useState(() => readRecentTipIds())

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => { setNotice(""); setUndoAction(null) }, 4000)
    return () => clearTimeout(timer)
  }, [notice, undoAction])

  const handleUndo = () => {
    if (!undoAction) return
    if (undoAction.type === "use") {
      undoLastUse(undoAction.id)
      setNotice("已撤销使用记录")
    } else if (undoAction.type === "batch") {
      const patchById = new Map(undoAction.changes.map((item) => [item.id, item.patch]))
      updateTips([...patchById.keys()], (tip) => patchById.get(tip.id))
      setNotice(`已撤销对 ${undoAction.changes.length} 条技巧的修改`)
    } else if (undoAction.type === "batchDelete") {
      undoAction.ids.forEach((id) => restoreTip(id))
      setNotice(`已恢复 ${undoAction.ids.length} 条技巧`)
    } else {
      restoreTip(undoAction.id)
      setNotice("已恢复技巧")
    }
    setUndoAction(null)
  }

  // 记录批量修改前的字段与更新时间，撤销时逐条还原
  const snapshotChanges = (targets, pickPatch) =>
    targets.map((tip) => ({
      id: tip.id,
      patch: {
        ...pickPatch(tip),
        updatedAt: tip.updatedAt ?? tip.createdAt ?? Date.now(),
      },
    }))

  // 在首页直接记录一次使用，并保留撤销入口
  const handleQuickUse = (tip) => {
    markUsed(tip.id)
    setUndoAction({ type: "use", id: tip.id })
    setNotice(`已记录「${tip.title}」的使用`)
  }

  // 卡片上展示步骤进度，与首页提示共用同一份本地记录
  const stepProgress = useMemo(() => buildStepProgress(tips), [tips])

  const filtered = useMemo(() => {
    let result = tips.filter((t) => !t.deletedAt)
    if (activeStarred) result = result.filter((t) => t.starred)
    if (pinnedOnly) result = result.filter((t) => t.pinned)
    if (activeCat === "__none__") result = result.filter((t) => !t.categoryId)
    else if (activeCat) result = result.filter((t) => t.categoryId === activeCat)
    if (activeTags.length > 0) {
      result = result.filter((t) =>
        tagMode === "any"
          ? activeTags.some((id) => (t.tagIds || []).includes(id))
          : activeTags.every((id) => (t.tagIds || []).includes(id))
      )
    }
    if (untaggedOnly) result = result.filter((t) => !(t.tagIds || []).length)
    if (neverUsedOnly) result = result.filter((t) => !(t.usageCount || 0))
    if (staleOnly) {
      result = result.filter((t) => isStaleUsage(t))
    }
    // 只看勾选了部分步骤、还没做完的技巧
    if (inProgressOnly) {
      result = result.filter((t) => {
        const progress = stepProgress.get(t.id)
        return Boolean(progress) && progress.done < progress.total
      })
    }
    if (search) {
      result = result.filter((t) => matchesTip(t, search, categoryMap, tagMap))
    }
    if (sort === "relevance") {
      result = sortByRelevance(result, search, categoryMap, tagMap)
    } else if (sort === "newest") result.sort((a, b) => b.createdAt - a.createdAt)
    else if (sort === "oldest") result.sort((a, b) => a.createdAt - b.createdAt)
    else if (sort === "updated") result.sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt))
    else if (sort === "most") result.sort((a, b) => (b.usageCount || 0) - (a.usageCount || 0) || (b.lastUsedAt || 0) - (a.lastUsedAt || 0))
    else if (sort === "least") result.sort((a, b) => (a.usageCount || 0) - (b.usageCount || 0) || (a.lastUsedAt || 0) - (b.lastUsedAt || 0) || a.createdAt - b.createdAt)
    else if (sort === "title") result.sort((a, b) => a.title.localeCompare(b.title, "zh"))
    // 置顶的技巧始终排在最前，其余保持当前排序
    result.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0))
    return result
  }, [tips, activeCat, activeTags, tagMode, untaggedOnly, neverUsedOnly, staleOnly, inProgressOnly, stepProgress, search, sort, activeStarred, pinnedOnly, categoryMap, tagMap])

  // 最近浏览按记录顺序取出仍存在的技巧，过滤已删除或已失效的条目
  const recentTips = useMemo(
    () =>
      recentIds
        .map((id) => tips.find((t) => t.id === id && !t.deletedAt))
        .filter(Boolean),
    [recentIds, tips]
  )

  const handleClearRecent = () => {
    clearRecentTips()
    setRecentIds([])
  }

  // 勾选了部分步骤的技巧集中展示，避免中途离开后找不到入口
  const pendingSteps = useMemo(() => listPendingStepProgress(tips), [tips])
  const visiblePendingSteps = pendingSteps.slice(0, 3)

  // 统计用过但很久没再用的技巧数量，供筛选芯片展示
  const staleCount = useMemo(
    () => tips.filter((t) => !t.deletedAt && isStaleUsage(t)).length,
    [tips]
  )

  // 筛选条件变化时清空选中项，避免误删看不见的技巧
  const selectionKey = [activeCat, activeTags.join(","), tagMode, untaggedOnly, activeStarred, pinnedOnly, usageParam, inProgressOnly, search].join("|")
  const [selectionFilter, setSelectionFilter] = useState(selectionKey)
  if (selectionFilter !== selectionKey) {
    setSelectionFilter(selectionKey)
    setSelectedIds([])
  }

  const handleStarredChange = () => {
    const params = new URLSearchParams(searchParams)
    if (activeStarred) params.delete("starred")
    else params.set("starred", "1")
    setSearchParams(params)
  }

  const handlePinnedChange = () => {
    const params = new URLSearchParams(searchParams)
    if (pinnedOnly) params.delete("pinned")
    else params.set("pinned", "1")
    setSearchParams(params)
  }

  // 切换“从未使用”筛选，便于集中复习还没实践过的技巧
  const handleUsageChange = () => {
    const params = new URLSearchParams(searchParams)
    if (neverUsedOnly) params.delete("usage")
    else params.set("usage", "never")
    setSearchParams(params)
  }

  // 切换“久未使用”筛选，集中复习用过但很久没再用的技巧
  const handleStaleChange = () => {
    const params = new URLSearchParams(searchParams)
    if (staleOnly) params.delete("usage")
    else params.set("usage", "stale")
    setSearchParams(params)
  }

  // 切换“进行中”筛选，集中查看勾选了部分步骤的清单
  const handleStepsChange = () => {
    const params = new URLSearchParams(searchParams)
    if (inProgressOnly) params.delete("steps")
    else params.set("steps", "active")
    setSearchParams(params)
  }

  const handleCatChange = (id) => {
    const params = new URLSearchParams(searchParams)
    if (id) params.set("cat", id)
    else params.delete("cat")
    setSearchParams(params)
  }

  const handleTagToggle = (id) => {
    const params = new URLSearchParams(searchParams)
    const current = params.getAll("tag")
    const next = current.includes(id)
      ? current.filter((tagId) => tagId !== id)
      : [...current, id]
    params.delete("tag")
    next.forEach((tagId) => params.append("tag", tagId))
    // 少于两个标签时匹配方式没有意义，顺手清理掉
    if (next.length < 2) params.delete("tagMode")
    setSearchParams(params)
  }

  const handleTagModeChange = (mode) => {
    const params = new URLSearchParams(searchParams)
    if (mode === "any") params.set("tagMode", "any")
    else params.delete("tagMode")
    setSearchParams(params)
  }

  const handleClearTag = (id) => {
    const params = new URLSearchParams(searchParams)
    const next = params.getAll("tag").filter((tagId) => tagId !== id)
    params.delete("tag")
    next.forEach((tagId) => params.append("tag", tagId))
    if (next.length < 2) params.delete("tagMode")
    setSearchParams(params)
  }

  const handleClearTags = () => {
    const params = new URLSearchParams(searchParams)
    params.delete("tag")
    params.delete("tagMode")
    setSearchParams(params)
  }

  const handleResetFilters = () => {
    const params = new URLSearchParams(searchParams)
    params.delete("cat")
    params.delete("starred")
    params.delete("pinned")
    params.delete("tag")
    params.delete("tagMode")
    params.delete("untagged")
    params.delete("usage")
    params.delete("steps")
    params.delete("q")
    setSearchParams(params)
  }

  const handleClearQuery = (...keys) => {
    const params = new URLSearchParams(searchParams)
    keys.forEach((key) => params.delete(key))
    setSearchParams(params)
  }

  const handleResetAll = () => {
    const params = new URLSearchParams(searchParams)
    ;["cat", "starred", "pinned", "tag", "tagMode", "untagged", "usage", "steps", "q"].forEach((key) => params.delete(key))
    setSearchParams(params)
  }

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const exitSelectMode = () => {
    setSelectMode(false)
    setSelectedIds([])
    setBatchCat("")
    setBatchTag("")
  }

  const handleSelectAll = () => {
    const visibleIds = filtered.map((t) => t.id)
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id))
    setSelectedIds(allSelected ? [] : visibleIds)
  }

  const selectedTips = () =>
    selectedIds
      .map((id) => tips.find((t) => t.id === id))
      .filter(Boolean)

  const handleBatchCategory = () => {
    if (!batchCat || selectedIds.length === 0) return
    const categoryId = batchCat === "__none__" ? null : batchCat
    const targets = selectedTips().filter((tip) => (tip.categoryId ?? null) !== categoryId)
    if (targets.length === 0) {
      setUndoAction(null)
      setNotice("选中的技巧分类没有变化")
      return
    }
    const changes = snapshotChanges(targets, (tip) => ({ categoryId: tip.categoryId ?? null }))
    updateTips(targets.map((tip) => tip.id), { categoryId })
    setUndoAction({ type: "batch", changes })
    setNotice(`已更新 ${targets.length} 条技巧的分类`)
    exitSelectMode()
  }

  const handleBatchTag = () => {
    if (!batchTag || selectedIds.length === 0) return
    const targets = selectedTips().filter((tip) => !(tip.tagIds || []).includes(batchTag))
    if (targets.length === 0) {
      setUndoAction(null)
      setNotice("选中的技巧都已添加过该标签")
      return
    }
    const changes = snapshotChanges(targets, (tip) => ({ tagIds: [...(tip.tagIds || [])] }))
    updateTips(targets.map((tip) => tip.id), (tip) => ({
      tagIds: [...(tip.tagIds || []), batchTag],
    }))
    setUndoAction({ type: "batch", changes })
    setNotice(`已为 ${targets.length} 条技巧添加标签`)
    exitSelectMode()
  }

  const handleBatchRemoveTag = () => {
    if (!batchTag || selectedIds.length === 0) return
    const targets = selectedTips().filter((tip) => (tip.tagIds || []).includes(batchTag))
    if (targets.length === 0) {
      setUndoAction(null)
      setNotice("选中的技巧都没有该标签")
      return
    }
    const changes = snapshotChanges(targets, (tip) => ({ tagIds: [...(tip.tagIds || [])] }))
    updateTips(targets.map((tip) => tip.id), (tip) => ({
      tagIds: (tip.tagIds || []).filter((id) => id !== batchTag),
    }))
    setUndoAction({ type: "batch", changes })
    setNotice(`已为 ${targets.length} 条技巧移除标签`)
    exitSelectMode()
  }

  const handleBatchStar = (starred) => {
    if (selectedIds.length === 0) return
    const targets = selectedTips().filter((tip) => Boolean(tip.starred) !== starred)
    if (targets.length === 0) {
      setUndoAction(null)
      setNotice(starred ? "选中的技巧都已收藏" : "选中的技巧都未收藏")
      return
    }
    const changes = snapshotChanges(targets, (tip) => ({ starred: Boolean(tip.starred) }))
    updateTips(targets.map((tip) => tip.id), { starred })
    setUndoAction({ type: "batch", changes })
    setNotice(`已${starred ? "收藏" : "取消收藏"} ${targets.length} 条技巧`)
    exitSelectMode()
  }

  const handleBatchDelete = () => {
    const ids = [...selectedIds]
    ids.forEach((id) => deleteTip(id))
    setUndoAction({ type: "batchDelete", ids })
    setNotice(`已将 ${ids.length} 条技巧移入回收站`)
    setConfirmBatchDelete(false)
    exitSelectMode()
  }

  const handleSortChange = (value) => {
    const params = new URLSearchParams(searchParams)
    const defaultValue = search.trim() ? "relevance" : "newest"
    // 与当前默认排序一致时不写参数，保持地址栏简洁
    if (value === defaultValue) params.delete("sort")
    else params.set("sort", value)
    setSearchParams(params)
  }

  const handleExportMarkdown = () => {
    if (filtered.length === 0) return
    downloadTipsMarkdown(filtered, categoryMap, tagMap)
    setUndoAction(null)
    setNotice(`已导出 ${filtered.length} 条技巧为 Markdown`)
  }

  const hasFilters = Boolean(search || activeCat || activeStarred || pinnedOnly || neverUsedOnly || staleOnly || inProgressOnly || activeTags.length || untaggedOnly)

  return (
    <div className="page-enter">
      <div className="mb-6">
        <p className={pageEyebrow}>My Life Handbook</p>
        <h1 className={pageTitle}>
          <span className="hand-underline">生活小技巧</span>
        </h1>
        <p className={pageSubtitle}>把日子里的小聪明一条条攒进手账，随手翻翻，总有一条用得上。</p>
      </div>

      {!hasFilters && !selectMode && <DailyTip onUse={handleQuickUse} />}

      {!hasFilters && !selectMode && pendingSteps.length > 0 && (
        <section
          aria-labelledby="pending-steps-heading"
          className="mb-5 rounded-sketch-lg border-[1.5px] border-line bg-card px-4 py-3.5 shadow-ink max-[480px]:px-3.5"
        >
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <h2 id="pending-steps-heading" className="font-display text-[15px] text-ink">
              继续未完成的步骤
            </h2>
            <span className="rounded-full bg-primary-light px-2 py-0.5 text-[11px] tabular-nums leading-relaxed text-primary">
              {pendingSteps.length} 条进行中
            </span>
          </div>
          <div className="flex flex-col gap-2">
            {visiblePendingSteps.map((item) => {
              const pendingTip = tips.find((tip) => tip.id === item.id)
              if (!pendingTip) return null
              return (
                <Link
                  key={item.id}
                  to={"/tips/" + item.id}
                  className="flex items-center gap-3 rounded-sketch border-[1.5px] border-line-soft bg-paper-deep px-3.5 py-2 text-sm transition-all duration-200 hover:-translate-y-px hover:border-primary hover:shadow-[2px_3px_0_var(--line-soft)]"
                >
                  <span className="min-w-0 flex-1 truncate text-ink">{pendingTip.title}</span>
                  <span className="shrink-0 text-xs tabular-nums text-ink-faint">
                    {item.done}/{item.total} 步
                  </span>
                  <span
                    aria-hidden="true"
                    className="relative h-1.5 w-16 shrink-0 overflow-hidden rounded-full border border-line-soft bg-card"
                  >
                    <span
                      className="absolute inset-y-0 left-0 rounded-full bg-primary"
                      style={{ width: item.ratio * 100 + "%" }}
                    />
                  </span>
                </Link>
              )
            })}
          </div>
          {pendingSteps.length > visiblePendingSteps.length && (
            <p className="mt-2.5 text-xs text-ink-faint">
              还有 {pendingSteps.length - visiblePendingSteps.length} 条未完成，
              <Link to="/?steps=active" className="font-medium text-primary hover:underline">
                查看全部进行中 →
              </Link>
            </p>
          )}
        </section>
      )}

      {!hasFilters && !selectMode && recentTips.length > 0 && (
        <section
          aria-labelledby="recent-tips-heading"
          className="mb-5 rounded-sketch-lg border border-dashed border-line bg-paper-deep/70 px-4 py-3.5 max-[480px]:px-3.5"
        >
          <div className="mb-2.5 flex items-center justify-between gap-3">
            <h2 id="recent-tips-heading" className="font-display text-[15px] text-ink-soft">
              最近浏览
            </h2>
            <button
              type="button"
              className="rounded-md px-1.5 text-xs text-ink-faint transition-colors duration-200 hover:bg-card hover:text-primary"
              onClick={handleClearRecent}
            >
              清空
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {recentTips.map((tip) => {
              const cat = categoryMap.get(tip.categoryId)
              return (
                <Link
                  key={tip.id}
                  to={"/tips/" + tip.id}
                  className="flex max-w-full items-center gap-1.5 rounded-full border-[1.5px] border-line bg-card px-3 py-1 text-[13px] text-ink-soft shadow-[1px_2px_0_var(--line-soft)] transition-all duration-200 hover:-translate-y-px hover:border-primary hover:text-primary"
                >
                  {cat && <span aria-hidden="true">{cat.emoji}</span>}
                  <span className="max-w-[180px] truncate">{tip.title}</span>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      <FilterBar
        activeCat={activeCat}
        onCatChange={handleCatChange}
        activeStarred={activeStarred}
        onStarredChange={handleStarredChange}
        pinned={pinnedOnly}
        onPinnedChange={handlePinnedChange}
        neverUsed={neverUsedOnly}
        onNeverUsedChange={handleUsageChange}
        stale={staleOnly}
        onStaleChange={handleStaleChange}
        staleCount={staleCount}
        inProgress={inProgressOnly}
        onInProgressChange={handleStepsChange}
        inProgressCount={pendingSteps.length}
        activeTags={activeTags}
        tagMode={tagMode}
        onTagModeChange={handleTagModeChange}
        untagged={untaggedOnly}
        uncategorized={activeCat === "__none__"}
        search={search}
        onClearSearch={() => handleClearQuery("q")}
        onClearTag={handleClearTag}
        onClearTags={handleClearTags}
        onTagToggle={handleTagToggle}
        onClearExtra={() => handleClearQuery("cat", "untagged")}
        onReset={handleResetFilters}
        sort={sort}
        onSortChange={handleSortChange}
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-sm tabular-nums text-ink-soft">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />
          共 {filtered.length} 条
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className={`${btnOutline} ${btnSm} disabled:cursor-not-allowed disabled:opacity-50`}
            onClick={handleExportMarkdown}
            disabled={filtered.length === 0}
            title="将当前筛选结果导出为 Markdown"
          >
            <Icon name="download" className="h-4 w-4" />
            导出 MD
          </button>
          <button
            className={`${selectMode ? btnDanger : btnOutline} ${btnSm}`}
            onClick={() => (selectMode ? exitSelectMode() : setSelectMode(true))}
          >
            {selectMode ? "退出多选" : (
              <>
                <Icon name="checkbox" className="h-4 w-4" />
                批量选择
              </>
            )}
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="mb-4 flex flex-wrap items-center gap-3 rounded-sketch border-[1.5px] border-primary bg-primary-light px-4 py-2.5 text-sm text-ink shadow-[2px_2px_0_var(--line-soft)]"
        >
          <span aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] text-on-primary">✓</span>
          <span>{notice}</span>
          {undoAction && (
            <button type="button" className="font-display text-primary underline decoration-dashed underline-offset-4 hover:text-primary-hover" onClick={handleUndo}>
              撤销
            </button>
          )}
        </div>
      )}

      {selectMode && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-sketch-lg border-[1.5px] border-primary bg-card p-3.5 shadow-ink">
          <span className="mr-1 rounded-full bg-primary-light px-2.5 py-1 text-sm font-medium tabular-nums text-primary">已选 {selectedIds.length} 条</span>
          <button type="button" className={`${btnOutline} ${btnSm}`} onClick={handleSelectAll}>
            全选 / 取消全选
          </button>
          <Select
            ariaLabel="批量设置分类"
            triggerClassName={batchSelectTrigger}
            value={batchCat}
            onChange={setBatchCat}
            options={[
              { value: "", label: "选择分类" },
              { value: "__none__", label: "未分类" },
              ...categories.map((cat) => ({ value: cat.id, label: `${cat.emoji} ${cat.name}` })),
            ]}
          />
          <button
            type="button"
            className={`${btnOutline} ${btnSm}`}
            disabled={!batchCat || selectedIds.length === 0}
            onClick={handleBatchCategory}
          >
            应用分类
          </button>
          <Select
            ariaLabel="批量选择标签"
            triggerClassName={batchSelectTrigger}
            value={batchTag}
            onChange={setBatchTag}
            options={[
              { value: "", label: "选择标签" },
              ...tags.map((tag) => ({ value: tag.id, label: "#" + tag.name })),
            ]}
          />
          <button
            type="button"
            className={`${btnOutline} ${btnSm}`}
            disabled={!batchTag || selectedIds.length === 0}
            onClick={handleBatchTag}
          >
            添加标签
          </button>
          <button
            type="button"
            className={`${btnOutline} ${btnSm}`}
            disabled={!batchTag || selectedIds.length === 0}
            onClick={handleBatchRemoveTag}
          >
            移除标签
          </button>
          <button
            type="button"
            className={`${btnOutline} ${btnSm}`}
            disabled={selectedIds.length === 0}
            onClick={() => handleBatchStar(true)}
          >
            收藏
          </button>
          <button
            type="button"
            className={`${btnOutline} ${btnSm}`}
            disabled={selectedIds.length === 0}
            onClick={() => handleBatchStar(false)}
          >
            取消收藏
          </button>
          <button
            type="button"
            className={`${btnDanger} ${btnSm}`}
            disabled={selectedIds.length === 0}
            onClick={() => setConfirmBatchDelete(true)}
          >
            批量删除
          </button>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-sketch-lg border-2 border-dashed border-line bg-card/60 px-5 py-16 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 -rotate-3 items-center justify-center rounded-full border-2 border-dashed border-line bg-paper-deep text-3xl shadow-[2px_3px_0_var(--line-soft)]">
            {hasFilters ? "🔍" : "📖"}
          </div>
          <h3 className="mb-2 font-display text-xl text-ink">
            {hasFilters ? "没有匹配的技巧" : "还没有技巧"}
          </h3>
          <p className="mx-auto mb-5 max-w-[36ch] text-sm leading-relaxed text-ink-soft">
            {hasFilters ? "换个关键词或放宽筛选条件，再找找看。" : "把第一条生活小聪明记下来吧。"}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {hasFilters && (
              <button type="button" className={btnOutline} onClick={handleResetAll}>
                清除筛选
              </button>
            )}
            <Link to="/tips/new" className={btnPrimary}>
              新建技巧
            </Link>
          </div>
        </div>
      ) : (
        <div className="tip-grid">
          {filtered.map((tip) => (
            <TipCard
              key={tip.id}
              tip={tip}
              search={search}
              showActions={!selectMode}
              onDelete={setDeleteId}
              onUse={handleQuickUse}
              selectable={selectMode}
              selected={selectedIds.includes(tip.id)}
              onSelect={toggleSelect}
              stepProgress={stepProgress.get(tip.id)}
            />
          ))}
        </div>
      )}

      {confirmBatchDelete && (
        <ConfirmDialog
          title="批量删除"
          message={`将把选中的 ${selectedIds.length} 条技巧移入回收站，可在回收站恢复。`}
          onConfirm={handleBatchDelete}
          onCancel={() => setConfirmBatchDelete(false)}
        />
      )}

      {deleteId && (
        <ConfirmDialog
          title="删除技巧"
          message="删除后会移入回收站，可在回收站恢复或永久删除。"
          onConfirm={() => {
            deleteTip(deleteId)
            setDeleteId(null)
            setUndoAction({ type: "delete", id: deleteId })
            setNotice("已移入回收站，可点击撤销")
          }}
          onCancel={() => setDeleteId(null)}
        />
      )}
    </div>
  )
}
