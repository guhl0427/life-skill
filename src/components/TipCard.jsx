import { useEffect, useRef, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useApp } from "../context/useApp"
import { formatDate } from "../utils/format"
import { getMatchExcerpt, getSnippet, splitByKeywords } from "../utils/search"

function highlightText(text, query) {
  const parts = splitByKeywords(text, query)
  if (parts.length === 0) return text
  return parts.map((part, i) =>
    part.match
      ? <mark key={i} className="rounded-[3px] bg-accent/25 px-0.5 text-inherit">{part.text}</mark>
      : part.text
  )
}

const menuItem =
  "rounded-sketch-sm px-2.5 py-1.5 text-left text-[13px] text-ink-soft transition-colors duration-150 hover:bg-primary-light hover:text-ink"

export default function TipCard({ tip, search, showActions, onDelete, onUse, selectable, selected, onSelect, stepProgress }) {
  const { categoryMap, tagMap, toggleStar, togglePin, duplicateTip } = useApp()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)
  const cat = categoryMap.get(tip.categoryId)
  const tipTags = (tip.tagIds || []).map((id) => tagMap.get(id)).filter(Boolean)
  const searchExcerpt = search ? getMatchExcerpt(tip, search, categoryMap, tagMap) : null

  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (e) => {
      if (!menuRef.current?.contains(e.target)) setMenuOpen(false)
    }
    const onKeyDown = (e) => {
      if (e.key === "Escape") setMenuOpen(false)
    }
    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [menuOpen])

  const handleStar = (e) => {
    e.preventDefault()
    e.stopPropagation()
    toggleStar(tip.id)
  }

  const handleCardClick = (e) => {
    if (e.target.closest("button, a")) return
    if (selectable) onSelect?.(tip.id)
    else navigate("/tips/" + tip.id)
  }

  const cardBody = (
    <>
      <h3 className="line-clamp-2 font-display text-[17.5px] leading-snug tracking-[0.01em] text-ink max-[480px]:text-base">
        {search ? highlightText(tip.title, search) : tip.title}
      </h3>
      <p className="mt-1.5 line-clamp-3 flex-1 text-[13.5px] leading-relaxed text-ink-soft max-md:line-clamp-2">
        {search && searchExcerpt ? (
          <>
            {searchExcerpt.label && (
              <span className="mr-1.5 rounded-[3px] bg-paper-deep px-1 py-0.5 text-[11px] text-ink-faint">
                {searchExcerpt.label}
              </span>
            )}
            {highlightText(searchExcerpt.text, search)}
          </>
        ) : search ? (
          highlightText(getSnippet(tip.content, search), search)
        ) : (
          tip.content
        )}
      </p>
    </>
  )

  return (
    <div
      onClick={handleCardClick}
      className={
        "tip-card group relative flex cursor-pointer flex-col gap-3 rounded-sketch-lg border-[1.5px] bg-card p-5 pb-4 hover:shadow-ink-hover max-[480px]:p-4 " +
        (tip.starred ? "border-accent/70" : "border-line hover:border-primary") +
        (selected ? " border-primary ring-2 ring-primary/25" : "")
      }
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-5 right-5 top-0 h-[3px] rounded-b-full opacity-60 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background: cat
            ? `linear-gradient(90deg, ${cat.color}, transparent 85%)`
            : "linear-gradient(90deg, var(--line), transparent 85%)",
        }}
      />

      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {selectable && (
            <button
              type="button"
              className={
                "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-[1.5px] text-[10px] leading-none transition-all duration-200 " +
                (selected
                  ? "border-primary bg-primary text-on-primary"
                  : "border-line bg-card text-ink-faint hover:border-primary")
              }
              aria-label={(selected ? "取消选择 " : "选择 ") + tip.title}
              aria-pressed={!!selected}
              onClick={() => onSelect?.(tip.id)}
            >
              {selected ? "✓" : "○"}
            </button>
          )}
          {cat && (
            <span
              className="flex min-w-0 items-center gap-1 whitespace-nowrap rounded-full border border-line-soft border-l-[3px] bg-paper-deep px-2.5 py-0.5 text-xs text-ink-soft"
              style={{ borderLeftColor: cat.color }}
            >
              <span aria-hidden="true">{cat.emoji}</span>
              <span className="truncate">{search ? highlightText(cat.name, search) : cat.name}</span>
            </span>
          )}
          {tip.pinned && (
            <span className="shrink-0 text-sm leading-none" aria-label="已置顶" title="已置顶">
              📌
            </span>
          )}
        </div>
        <button
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-transparent text-[17px] leading-none text-ink-faint transition-all duration-200 hover:scale-110 hover:border-line hover:bg-paper-deep"
          onClick={handleStar}
          aria-label={tip.starred ? "取消收藏" : "收藏"}
          aria-pressed={!!tip.starred}
        >
          {tip.starred ? "⭐" : "☆"}
        </button>
      </div>

      {selectable ? (
        <div className="text-inherit">{cardBody}</div>
      ) : (
        <Link to={"/tips/" + tip.id} className="text-inherit">
          {cardBody}
        </Link>
      )}

      {(tipTags.length > 0 || stepProgress) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {tipTags.map((t) =>
            selectable ? (
              <span
                key={t.id}
                className="rounded-full bg-paper-deep px-2 py-0.5 text-[11.5px] leading-snug text-ink-faint"
              >
                #{search ? highlightText(t.name, search) : t.name}
              </span>
            ) : (
              <Link
                key={t.id}
                to={"/?tag=" + encodeURIComponent(t.id)}
                className="rounded-full bg-paper-deep px-2 py-0.5 text-[11.5px] leading-snug text-ink-soft transition-colors duration-200 hover:bg-primary-light hover:text-primary"
              >
                #{search ? highlightText(t.name, search) : t.name}
              </Link>
            )
          )}
          {stepProgress && (
            <span
              title={`步骤已完成 ${stepProgress.done}/${stepProgress.total}`}
              className={
                "flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[11.5px] leading-snug tabular-nums " +
                (stepProgress.done >= stepProgress.total
                  ? "bg-primary-light text-primary"
                  : "bg-paper-deep text-ink-faint")
              }
            >
              <span aria-hidden="true">🧩</span>
              步骤 {stepProgress.done}/{stepProgress.total}
            </span>
          )}
        </div>
      )}

      <div className="mt-auto flex items-end justify-between gap-2 border-t border-dashed border-line-soft pt-2.5">
        <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-[11.5px] leading-relaxed tabular-nums text-ink-faint">
          {formatDate(tip.createdAt)}
          {tip.duration && <span>· {tip.duration}</span>}
          {tip.usageCount > 0 && (
            <span className="text-primary">· 用过 {tip.usageCount} 次</span>
          )}
        </span>
        {showActions && (
          <div ref={menuRef} className="relative shrink-0">
            <button
              type="button"
              aria-label="更多操作"
              aria-expanded={menuOpen}
              onClick={(e) => {
                e.stopPropagation()
                setMenuOpen((v) => !v)
              }}
              className="flex h-7 w-7 items-center justify-center rounded-full border border-transparent text-base leading-none text-ink-faint transition-all duration-200 hover:border-line hover:bg-paper-deep hover:text-ink"
            >
              ⋯
            </button>
            {menuOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-full right-0 z-20 mb-1.5 flex w-36 flex-col gap-0.5 rounded-sketch border-[1.5px] border-line bg-card p-1.5 shadow-ink-hover"
              >
                <button
                  type="button"
                  className={menuItem}
                  onClick={() => {
                    setMenuOpen(false)
                    onUse?.(tip)
                  }}
                >
                  今天用到了
                </button>
                <button
                  type="button"
                  className={menuItem}
                  onClick={() => {
                    setMenuOpen(false)
                    togglePin(tip.id)
                  }}
                >
                  {tip.pinned ? "取消置顶" : "置顶"}
                </button>
                <Link
                  to={"/tips/" + tip.id + "/edit"}
                  className={menuItem}
                >
                  编辑
                </Link>
                <button
                  type="button"
                  className={menuItem}
                  onClick={() => {
                    setMenuOpen(false)
                    const newId = duplicateTip(tip.id)
                    if (newId) navigate("/tips/" + newId)
                  }}
                >
                  创建副本
                </button>
                <button
                  type="button"
                  className="rounded-sketch-sm px-2.5 py-1.5 text-left text-[13px] text-danger transition-colors duration-150 hover:bg-accent-light"
                  onClick={() => {
                    setMenuOpen(false)
                    onDelete?.(tip.id)
                  }}
                >
                  删除
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
