import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { useApp } from "../context/useApp"
import ConfirmDialog from "../components/ConfirmDialog"
import Icon from "../components/Icon"
import { formatDateTime } from "../utils/format"
import { btnOutline, btnDanger, btnSm, btnPrimary, field, pageTitle, pageEyebrow, pageSubtitle } from "../components/ui"

export default function Trash() {
  const {
    tips, restoreTip, restoreTips, restoreAllTips, updateTips, purgeTip, purgeTips, emptyTrash,
  } = useApp()
  const [purgeId, setPurgeId] = useState(null)
  const [confirmEmpty, setConfirmEmpty] = useState(false)
  const [confirmBatchPurge, setConfirmBatchPurge] = useState(false)
  const [query, setQuery] = useState("")
  const [selectMode, setSelectMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  const [notice, setNotice] = useState("")
  const [undoAction, setUndoAction] = useState(null)

  const trashed = useMemo(
    () => tips.filter((t) => t.deletedAt).sort((a, b) => b.deletedAt - a.deletedAt),
    [tips]
  )

  const keyword = query.trim().toLowerCase()
  const filteredTrashed = useMemo(() => {
    if (!keyword) return trashed
    return trashed.filter(
      (tip) =>
        (tip.title || "").toLowerCase().includes(keyword) ||
        (tip.content || "").toLowerCase().includes(keyword)
    )
  }, [trashed, keyword])

  // 搜索词变化时清空已选，避免对筛选后看不见的技巧执行批量恢复或永久删除
  const [selectionKeyword, setSelectionKeyword] = useState(keyword)
  if (selectionKeyword !== keyword) {
    setSelectionKeyword(keyword)
    setSelectedIds([])
  }

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => {
      setNotice("")
      setUndoAction(null)
    }, 6000)
    return () => clearTimeout(timer)
  }, [notice, undoAction])

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const exitSelectMode = () => {
    setSelectMode(false)
    setSelectedIds([])
  }

  const handleSelectAll = () => {
    const visibleIds = filteredTrashed.map((t) => t.id)
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id))
    setSelectedIds(allSelected ? [] : visibleIds)
  }

  // 记录恢复前的删除时间与更新时间，撤销恢复时精确还原到原位置
  const snapshotDeleted = (targets) =>
    targets.map((tip) => ({
      id: tip.id,
      deletedAt: tip.deletedAt,
      updatedAt: tip.updatedAt ?? tip.createdAt ?? Date.now(),
    }))

  const handleSingleRestore = (tip) => {
    restoreTip(tip.id)
    setUndoAction({ changes: snapshotDeleted([tip]) })
    setNotice(`已恢复「${tip.title}」`)
  }

  const handleBatchRestore = () => {
    const targets = trashed.filter((tip) => selectedIds.includes(tip.id))
    exitSelectMode()
    if (targets.length === 0) return
    restoreTips(targets.map((tip) => tip.id))
    setUndoAction({ changes: snapshotDeleted(targets) })
    setNotice(`已恢复 ${targets.length} 条技巧`)
  }

  const handleBatchPurge = () => {
    const ids = trashed.filter((tip) => selectedIds.includes(tip.id)).map((tip) => tip.id)
    purgeTips(ids)
    setUndoAction(null)
    if (ids.length > 0) setNotice(`已永久删除 ${ids.length} 条技巧`)
    setConfirmBatchPurge(false)
    exitSelectMode()
  }

  const handleRestoreAll = () => {
    restoreAllTips()
    exitSelectMode()
    setUndoAction(null)
    setNotice(`已恢复全部 ${trashed.length} 条技巧`)
  }

  const handleUndo = () => {
    if (!undoAction?.changes?.length) return
    const changes = undoAction.changes
    const patchById = new Map(
      changes.map((item) => [item.id, { deletedAt: item.deletedAt, updatedAt: item.updatedAt }])
    )
    updateTips([...patchById.keys()], (tip) => patchById.get(tip.id))
    setUndoAction(null)
    setNotice(`已撤销恢复，${changes.length} 条技巧已放回回收站`)
  }

  return (
    <div className="page-enter">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={pageEyebrow}>Recycle Bin</p>
          <h1 className={pageTitle}><span className="hand-underline">回收站</span></h1>
          <p className={pageSubtitle}>误删的技巧会先在这里歇一歇，随时可以恢复。</p>
        </div>
        {trashed.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button className={`${btnOutline} ${btnSm}`} onClick={handleRestoreAll}>
              全部恢复
            </button>
            <button className={`${btnDanger} ${btnSm}`} onClick={() => setConfirmEmpty(true)}>
              清空回收站
            </button>
          </div>
        )}
      </div>

      <div className="mx-auto max-w-[720px]">
        {notice && (
          <div
            role="status"
            className="mb-4 flex flex-wrap items-center gap-3 rounded-sketch border-[1.5px] border-primary bg-primary-light px-4 py-2.5 text-sm text-ink shadow-[2px_2px_0_var(--line-soft)]"
          >
            <span aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] text-on-primary">✓</span>
            <span>{notice}</span>
            {undoAction && (
              <button
                type="button"
                className="ml-auto font-display text-primary underline decoration-dashed underline-offset-4 hover:text-primary-hover"
                onClick={handleUndo}
              >
                撤销
              </button>
            )}
          </div>
        )}

        {trashed.length === 0 ? (
          <div className="rounded-sketch-lg border-2 border-dashed border-line bg-card/60 px-5 py-16 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 -rotate-3 items-center justify-center rounded-full border-2 border-dashed border-line bg-paper-deep text-3xl shadow-[2px_3px_0_var(--line-soft)]">🗑️</div>
            <h3 className="mb-2 font-display text-xl text-ink">回收站是空的</h3>
            <p className="mx-auto mb-5 max-w-[34ch] text-sm leading-relaxed text-ink-soft">
              这里空空如也，说明手账里的技巧都还安好。
            </p>
            <Link to="/" className={btnPrimary}>回到首页</Link>
          </div>
        ) : (
          <>
            <div className="mb-4 flex flex-col gap-3">
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-ink-faint">
                  <Icon name="search" className="h-4 w-4" />
                </span>
                <input
                  type="text"
                  aria-label="搜索回收站"
                  className={`${field} pl-10 ${query ? "pr-10" : ""}`}
                  placeholder="搜索标题或内容，快速找到误删的技巧"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                {query && (
                  <button
                    type="button"
                    aria-label="清空回收站搜索"
                    className="absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-xs text-ink-faint transition-colors duration-200 hover:bg-paper-deep hover:text-primary"
                    onClick={() => setQuery("")}
                  >
                    ✕
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm tabular-nums text-ink-soft">
                  {keyword ? `匹配 ${filteredTrashed.length} / ${trashed.length} 条` : `共 ${trashed.length} 条`}
                </span>
                <button
                  type="button"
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

            {selectMode && (
              <div className="mb-4 flex flex-wrap items-center gap-2 rounded-sketch-lg border-[1.5px] border-primary bg-card p-3.5 shadow-ink">
                <span className="mr-1 rounded-full bg-primary-light px-2.5 py-1 text-sm font-medium tabular-nums text-primary">
                  已选 {selectedIds.length} 条
                </span>
                <button type="button" className={`${btnOutline} ${btnSm}`} onClick={handleSelectAll}>
                  全选 / 取消全选
                </button>
                <button
                  type="button"
                  className={`${btnOutline} ${btnSm}`}
                  disabled={selectedIds.length === 0}
                  onClick={handleBatchRestore}
                >
                  恢复所选
                </button>
                <button
                  type="button"
                  className={`${btnDanger} ${btnSm}`}
                  disabled={selectedIds.length === 0}
                  onClick={() => setConfirmBatchPurge(true)}
                >
                  永久删除所选
                </button>
              </div>
            )}

            {filteredTrashed.length === 0 ? (
              <div className="rounded-sketch-lg border-2 border-dashed border-line bg-card/60 px-5 py-12 text-center">
                <h3 className="mb-2 font-display text-lg text-ink">没有匹配的已删除技巧</h3>
                <p className="mb-4 text-sm text-ink-soft">换个关键词，或清除搜索查看全部回收站内容。</p>
                <button type="button" className={`${btnOutline} ${btnSm}`} onClick={() => setQuery("")}>
                  清除搜索
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {filteredTrashed.map((tip) => {
                  const selected = selectedIds.includes(tip.id)
                  return (
                    <div
                      key={tip.id}
                      onClick={selectMode ? () => toggleSelect(tip.id) : undefined}
                      className={
                        "rounded-sketch border-[1.5px] p-4 transition-colors duration-200 " +
                        (selected
                          ? "border-primary bg-card ring-2 ring-primary/25"
                          : "border-dashed border-line bg-card/70 hover:border-line hover:bg-card") +
                        (selectMode ? " cursor-pointer" : "")
                      }
                    >
                      <div className="mb-1 flex items-center gap-2.5">
                        {selectMode && (
                          <button
                            type="button"
                            className={
                              "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-[1.5px] text-[10px] leading-none transition-all duration-200 " +
                              (selected
                                ? "border-primary bg-primary text-on-primary"
                                : "border-line bg-card text-ink-faint hover:border-primary")
                            }
                            aria-label={(selected ? "取消选择 " : "选择 ") + tip.title}
                            aria-pressed={selected}
                            onClick={(e) => {
                              e.stopPropagation()
                              toggleSelect(tip.id)
                            }}
                          >
                            {selected ? "✓" : "○"}
                          </button>
                        )}
                        <div className="min-w-0 flex-1 font-display text-[15.5px] text-ink">{tip.title}</div>
                      </div>
                      <p className="mb-3 line-clamp-2 text-sm leading-relaxed text-ink-soft">{tip.content}</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs tabular-nums text-ink-faint">
                          删除于 {formatDateTime(tip.deletedAt)}
                        </span>
                        {!selectMode && (
                          <div className="ml-auto flex gap-2">
                            <button className={`${btnOutline} ${btnSm}`} onClick={() => handleSingleRestore(tip)}>
                              恢复
                            </button>
                            <button className={`${btnDanger} ${btnSm}`} onClick={() => setPurgeId(tip.id)}>
                              永久删除
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}

        {purgeId && (
          <ConfirmDialog
            title="永久删除"
            message="这条技巧将被永久删除，无法恢复。"
            onConfirm={() => { purgeTip(purgeId); setPurgeId(null) }}
            onCancel={() => setPurgeId(null)}
          />
        )}

        {confirmBatchPurge && (
          <ConfirmDialog
            title="批量永久删除"
            message={`将永久删除选中的 ${selectedIds.length} 条技巧，无法恢复。`}
            onConfirm={handleBatchPurge}
            onCancel={() => setConfirmBatchPurge(false)}
          />
        )}

        {confirmEmpty && (
          <ConfirmDialog
            title="清空回收站"
            message={`将永久删除 ${trashed.length} 条技巧，无法恢复。`}
            confirmText="清空"
            onConfirm={() => { emptyTrash(); setConfirmEmpty(false); exitSelectMode(); setUndoAction(null) }}
            onCancel={() => setConfirmEmpty(false)}
          />
        )}
      </div>
    </div>
  )
}
