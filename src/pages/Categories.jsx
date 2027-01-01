import { useEffect, useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { useApp } from "../context/useApp"
import ConfirmDialog from "../components/ConfirmDialog"
import Select from "../components/Select"
import TaxonomyToolbar from "../components/TaxonomyToolbar"
import {
  countUnusedTaxonomyItems,
  filterTaxonomyItems,
  normalizeTaxonomySort,
} from "../utils/taxonomyFilter"
import { btnPrimary, btnOutline, btnDanger, btnSm, field, label, pageTitle, pageEyebrow, pageSubtitle } from "../components/ui"

const colorOptions = ["#7EB8A0","#F4A261","#E8A87C","#A8D5BA","#C9B8E0","#F7C6C6","#B8D4E3","#D4C9B8"]

const emojiOptions = ["📌","🧹","📦","🍳","💡","🌿","🧺","🎨","📚","💰"]

const hexPattern = /^#[0-9a-f]{6}$/i

const miniInput =
  "rounded-sketch border-[1.5px] border-line bg-card text-center shadow-[inset_0_1px_2px_rgba(58,47,30,0.05)] focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-light)] focus:outline-none"

function EmojiControl({ value, onChange }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {emojiOptions.map((e) => (
        <button
          key={e}
          type="button"
          aria-label={"选择图标 " + e}
          aria-pressed={value === e}
          className={
            "flex h-9 w-9 cursor-pointer items-center justify-center rounded-sketch-sm border-[1.5px] text-lg leading-none transition-all duration-200 " +
            (value === e
              ? "border-primary bg-primary-light shadow-[1px_2px_0_var(--line-soft)]"
              : "border-transparent hover:-translate-y-px hover:border-line hover:bg-card")
          }
          onClick={() => onChange(e)}
        >
          {e}
        </button>
      ))}
      <input
        className={`${miniInput} w-20 px-1 py-1.5 text-base`}
        aria-label="自定义图标"
        title="也可以直接输入 emoji"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="自定义"
      />
    </div>
  )
}

function ColorControl({ value, onPick }) {
  const trimmed = value.trim()
  const pickerValue = hexPattern.test(trimmed) ? trimmed : colorOptions[0]

  return (
    <div className="flex flex-wrap items-center gap-2">
      {colorOptions.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={"选择颜色 " + c}
          aria-pressed={value === c}
          className="h-6 w-6 shrink-0 cursor-pointer rounded-sketch-sm border-2 transition-transform duration-150 hover:scale-110"
          style={{
            background: c,
            borderColor: value === c ? "var(--ink)" : "transparent",
            boxShadow: value === c ? "0 0 0 2px var(--card) inset" : undefined,
          }}
          onClick={() => onPick(c)}
        />
      ))}
      <span className="mx-0.5 h-5 w-px bg-line" aria-hidden="true" />
      <label
        className="relative flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-sketch-sm border-[1.5px] border-line bg-card text-sm transition-colors duration-200 hover:border-primary"
        title="调色盘"
      >
        <span aria-hidden="true">🎨</span>
        <input
          type="color"
          aria-label="打开调色盘选择颜色"
          value={pickerValue}
          onChange={(e) => onPick(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </label>
      <input
        className={`${miniInput} w-20 px-2 py-1.5 text-left text-sm uppercase`}
        aria-label="输入颜色色值"
        title="输入十六进制颜色值，如 #7EB8A0"
        value={value}
        spellCheck={false}
        placeholder="#7EB8A0"
        onChange={(e) => onPick(e.target.value)}
      />
    </div>
  )
}

export default function Categories() {
  const {
    categories, tips, addCategory, updateCategory, deleteCategory, mergeCategories, undoCategorySnapshot,
  } = useApp()
  const [name, setName] = useState("")
  const [emoji, setEmoji] = useState("📌")
  const [color, setColor] = useState(colorOptions[0])
  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState("")
  const [editEmoji, setEditEmoji] = useState("")
  const [editColor, setEditColor] = useState("")
  const [deleteId, setDeleteId] = useState(null)
  const [error, setError] = useState("")
  const [mergeSourceId, setMergeSourceId] = useState(null)
  const [mergeTargetId, setMergeTargetId] = useState("")
  const [notice, setNotice] = useState("")
  const [undoSnapshot, setUndoSnapshot] = useState(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const keyword = searchParams.get("q") || ""
  const sort = normalizeTaxonomySort(searchParams.get("sort"))
  const unusedOnly = searchParams.get("unused") === "1"

  // 提示条保留一段时间供点击撤销，超时自动收起
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => {
      setNotice("")
      setUndoSnapshot(null)
    }, 6000)
    return () => clearTimeout(timer)
  }, [notice, undoSnapshot])

  const countByCat = useMemo(() => {
    const counts = new Map()
    for (const tip of tips) {
      if (tip.deletedAt) continue
      if (tip.categoryId) counts.set(tip.categoryId, (counts.get(tip.categoryId) || 0) + 1)
    }
    return counts
  }, [tips])

  const unusedCount = useMemo(
    () => countUnusedTaxonomyItems(categories, countByCat),
    [categories, countByCat]
  )
  const visibleCategories = useMemo(
    () => filterTaxonomyItems(categories, countByCat, { keyword, sort, unusedOnly }),
    [categories, countByCat, keyword, sort, unusedOnly]
  )

  const updateParams = (mutate) => {
    const next = new URLSearchParams(searchParams)
    mutate(next)
    setSearchParams(next, { replace: true })
  }

  const handleKeywordChange = (value) => {
    updateParams((params) => {
      if (value) params.set("q", value)
      else params.delete("q")
    })
  }

  const handleSortChange = (value) => {
    updateParams((params) => {
      if (value === "default") params.delete("sort")
      else params.set("sort", value)
    })
  }

  const handleUnusedToggle = () => {
    updateParams((params) => {
      if (unusedOnly) params.delete("unused")
      else params.set("unused", "1")
    })
  }

  const handleResetFilters = () => {
    updateParams((params) => {
      params.delete("q")
      params.delete("unused")
    })
  }

  const isDuplicate = (value, excludeId) =>
    categories.some(
      (c) => c.id !== excludeId && c.name.trim().toLowerCase() === value.trim().toLowerCase()
    )

  const handleAdd = () => {
    const trimmed = name.trim()
    if (!trimmed) { setError("请输入分类名称"); return }
    if (isDuplicate(trimmed)) { setError("已有同名分类"); return }
    setError("")
    addCategory({ name: trimmed, emoji: emoji.trim() || "📌", color: color.trim() || colorOptions[0] })
    setName("")
    setEmoji("📌")
    // 新建或改名后不再提供旧撤销快照，避免恢复出同名分类
    setUndoSnapshot(null)
  }

  const startEdit = (cat) => {
    setEditingId(cat.id)
    setEditName(cat.name)
    setEditEmoji(cat.emoji)
    setEditColor(cat.color)
    setError("")
    setMergeSourceId(null)
    setMergeTargetId("")
    setUndoSnapshot(null)
  }

  const mergeSource = categories.find((cat) => cat.id === mergeSourceId) || null
  const mergeTargets = mergeSource ? categories.filter((cat) => cat.id !== mergeSource.id) : []
  const mergeCount = mergeSource
    ? tips.filter((tip) => tip.categoryId === mergeSource.id).length
    : 0

  const startMerge = (cat) => {
    setMergeSourceId(cat.id)
    setMergeTargetId("")
    setEditingId(null)
    setError("")
    setNotice("")
    setUndoSnapshot(null)
  }

  const cancelMerge = () => {
    setMergeSourceId(null)
    setMergeTargetId("")
  }

  const handleMerge = () => {
    const target = categories.find((cat) => cat.id === mergeTargetId)
    if (!mergeSource || !target) return
    const sourceName = mergeSource.name
    const targetName = target.name
    const snapshot = mergeCategories(mergeSource.id, target.id)
    setUndoSnapshot(snapshot)
    setNotice(`已将「${sourceName}」合并到「${targetName}」，共迁移 ${mergeCount} 条技巧`)
    cancelMerge()
  }

  const handleUndo = () => {
    if (!undoSnapshot) return
    undoCategorySnapshot(undoSnapshot)
    setUndoSnapshot(null)
    setNotice("已撤销操作，恢复原分类与技巧归属")
  }

  const handleUpdate = () => {
    const trimmed = editName.trim()
    if (!trimmed) { setError("请输入分类名称"); return }
    if (isDuplicate(trimmed, editingId)) { setError("已有同名分类"); return }
    setError("")
    updateCategory(editingId, {
      name: trimmed,
      emoji: editEmoji.trim() || "📌",
      color: editColor.trim() || colorOptions[0],
    })
    setEditingId(null)
    setUndoSnapshot(null)
  }

  return (
    <div className="page-enter">
      <div className="mb-6">
        <p className={pageEyebrow}>Category Index</p>
        <h1 className={pageTitle}><span className="hand-underline">分类管理</span></h1>
        <p className={pageSubtitle}>给手账分几个抽屉，找起来更顺手。</p>
      </div>

      <div className="mx-auto max-w-[660px]">
        <form
          className="mb-5 rounded-sketch-lg border-[1.5px] border-line bg-card p-5 shadow-ink max-[480px]:p-4"
          onSubmit={(e) => { e.preventDefault(); handleAdd() }}
        >
          <div className="mb-4 flex items-center gap-2.5">
            <span aria-hidden="true" className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-light text-xs font-bold text-primary">+</span>
            <h2 className="font-display text-base text-ink">新增分类</h2>
          </div>
          <div className="mb-4">
            <label htmlFor="cat-name" className={label}>分类名称</label>
            <input
              id="cat-name"
              className={field}
              placeholder="例如：清洁妙招"
              maxLength={12}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="mb-4 flex flex-col gap-3 rounded-sketch border border-dashed border-line bg-paper-deep/60 p-3.5">
            <div className="flex items-start gap-3">
              <span className="w-9 shrink-0 pt-2 text-[13px] text-ink-soft">图标</span>
              <div className="min-w-0 flex-1">
                <EmojiControl value={emoji} onChange={setEmoji} />
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="w-9 shrink-0 pt-1.5 text-[13px] text-ink-soft">颜色</span>
              <div className="min-w-0 flex-1">
                <ColorControl value={color} onPick={setColor} />
              </div>
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" className={`${btnPrimary} ${btnSm}`}>
              添加分类
            </button>
          </div>
        </form>

        {error && <p role="alert" className="mb-3 text-sm text-danger">{error}</p>}

        {notice && (
          <div
            role="status"
            className="mb-4 flex flex-wrap items-center gap-2.5 rounded-sketch border-[1.5px] border-primary bg-primary-light px-4 py-2.5 text-sm text-ink"
          >
            <span aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] text-on-primary">✓</span>
            <span>{notice}</span>
            {undoSnapshot && (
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

        {mergeSource && (
          <div className="mb-4 rounded-sketch-lg border-[1.5px] border-primary bg-card p-5 shadow-ink">
            <div className="mb-1 font-display text-[16px] text-ink">
              合并分类「{mergeSource.name}」
            </div>
            <p className="mb-3.5 text-[13px] leading-relaxed text-ink-soft">
              该分类下 {mergeCount} 条技巧（含回收站），合并后会改归目标分类，原分类将被删除，完成后可在提示条中撤销。
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <Select
                ariaLabel="合并目标分类"
                className="min-w-[160px] flex-1"
                triggerClassName={`${field} cursor-pointer`}
                value={mergeTargetId}
                onChange={setMergeTargetId}
                options={[
                  { value: "", label: "选择目标分类" },
                  ...mergeTargets.map((cat) => ({ value: cat.id, label: `${cat.emoji} ${cat.name}` })),
                ]}
              />
              <button
                type="button"
                className={`${btnPrimary} ${btnSm} disabled:cursor-not-allowed disabled:opacity-50`}
                disabled={!mergeTargetId}
                onClick={handleMerge}
              >
                确认合并
              </button>
              <button type="button" className={`${btnOutline} ${btnSm}`} onClick={cancelMerge}>
                取消
              </button>
            </div>
          </div>
        )}

        <TaxonomyToolbar
          kind="分类"
          keyword={keyword}
          onKeywordChange={handleKeywordChange}
          sort={sort}
          onSortChange={handleSortChange}
          unusedOnly={unusedOnly}
          onUnusedToggle={handleUnusedToggle}
          unusedCount={unusedCount}
          visibleCount={visibleCategories.length}
          totalCount={categories.length}
          onReset={handleResetFilters}
        />

        {visibleCategories.length === 0 ? (
          <div className="rounded-sketch-lg border-2 border-dashed border-line bg-card/60 px-5 py-12 text-center">
            <h3 className="mb-2 font-display text-lg text-ink">
              {keyword.trim()
                ? "没有匹配的分类"
                : unusedOnly
                  ? "没有未使用的分类"
                  : "还没有分类"}
            </h3>
            <p className="mb-4 text-sm text-ink-soft">
              {keyword.trim()
                ? "换个关键词，或清除筛选查看全部分类。"
                : unusedOnly
                  ? "每个分类下都有技巧，不需要清理空分类。"
                  : "先在上面添加一个分类吧。"}
            </p>
            {(keyword.trim() || unusedOnly) && (
              <button type="button" className={`${btnOutline} ${btnSm}`} onClick={handleResetFilters}>
                清除筛选
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {visibleCategories.map((cat) => (
              <div
                key={cat.id}
                className="mgmt-item group relative flex items-center gap-3 overflow-hidden rounded-sketch border-[1.5px] border-line bg-card px-4 py-3 pl-5 shadow-ink transition-all duration-200 hover:-translate-y-px hover:border-primary hover:shadow-ink-hover max-[480px]:p-3 max-[480px]:pl-4"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 w-1.5"
                  style={{ background: cat.color }}
                />
                {editingId === cat.id ? (
                  <div className="flex w-full flex-col gap-3">
                    <input
                      className={field}
                      aria-label="分类名称"
                      value={editName}
                      maxLength={12}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleUpdate()}
                    />
                    <div>
                      <div className="mb-2 text-sm text-ink-soft">图标</div>
                      <EmojiControl value={editEmoji} onChange={setEditEmoji} />
                    </div>
                    <div>
                      <div className="mb-2 text-sm text-ink-soft">颜色</div>
                      <ColorControl value={editColor} onPick={setEditColor} />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button type="button" className={`${btnPrimary} ${btnSm}`} onClick={handleUpdate}>保存</button>
                      <button type="button" className={`${btnOutline} ${btnSm}`} onClick={() => { setEditingId(null); setError("") }}>取消</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sketch-sm border-[1.5px] border-line text-xl shadow-[1px_2px_0_var(--line-soft)]"
                      style={{ background: cat.color + "33" }}
                    >
                      <span aria-hidden="true">{cat.emoji}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <Link
                        to={"/?cat=" + encodeURIComponent(cat.id)}
                        title={`查看「${cat.name}」下的技巧`}
                        className="font-display text-[15.5px] text-ink transition-colors duration-200 hover:text-primary hover:underline"
                      >
                        {cat.name}
                      </Link>
                      <div className="text-[13px] tabular-nums text-ink-faint">{countByCat.get(cat.id) || 0} 个技巧</div>
                    </div>
                    <div className="flex gap-1.5 opacity-50 transition-opacity duration-200 group-hover:opacity-100 max-md:opacity-100">
                      <button className={`${btnOutline} ${btnSm}`} onClick={() => startEdit(cat)}>编辑</button>
                      <button
                        className={`${btnOutline} ${btnSm} disabled:cursor-not-allowed disabled:opacity-40`}
                        aria-label={"合并分类 " + cat.name}
                        title={categories.length < 2 ? "至少需要两个分类才能合并" : undefined}
                        disabled={categories.length < 2}
                        onClick={() => startMerge(cat)}
                      >
                        合并
                      </button>
                      <button className={`${btnDanger} ${btnSm}`} onClick={() => setDeleteId(cat.id)}>删除</button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}

        {deleteId && (
          <ConfirmDialog
            title="删除分类"
            message="删除后该分类下的技巧将变为未分类，可在提示条中撤销。确定删除吗？"
            onConfirm={() => {
              const target = categories.find((cat) => cat.id === deleteId)
              if (deleteId === mergeSourceId) cancelMerge()
              if (deleteId === editingId) setEditingId(null)
              const snapshot = deleteCategory(deleteId)
              setUndoSnapshot(snapshot)
              setNotice(
                target
                  ? `已删除分类「${target.name}」，相关技巧已变为未分类`
                  : "已删除分类"
              )
              setDeleteId(null)
            }}
            onCancel={() => setDeleteId(null)}
          />
        )}
      </div>
    </div>
  )
}
