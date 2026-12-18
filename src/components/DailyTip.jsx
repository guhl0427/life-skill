import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { useApp } from "../context/useApp"
import { nextReviewTip, pickDailyTip } from "../utils/dailyPick"

const heroBtnPrimary =
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-sketch border-[1.5px] border-accent-hover bg-accent px-4 py-1.5 text-[13px] font-medium leading-tight text-[#2A1A0C] shadow-[2px_2px_0_var(--hero-deep)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-accent-hover active:translate-y-0 active:shadow-none"

const heroBtnGhost =
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-sketch border-[1.5px] border-hero-faint/50 bg-transparent px-4 py-1.5 text-[13px] font-medium leading-tight text-hero-ink transition-all duration-200 hover:-translate-y-0.5 hover:border-hero-ink/70 hover:bg-hero-deep/60 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"

export default function DailyTip({ onUse }) {
  const { tips, categoryMap } = useApp()
  const active = useMemo(() => tips.filter((tip) => !tip.deletedAt), [tips])
  const [pickId, setPickId] = useState(() => pickDailyTip(active)?.id || null)
  const tip = active.find((item) => item.id === pickId) || pickDailyTip(active) || active[0]

  if (!tip) return null
  const category = categoryMap.get(tip.categoryId)

  // 按复习优先级切换下一条，优先展示还没用过或最久没用的技巧
  const handleNext = () => {
    const next = nextReviewTip(active, tip.id)
    if (next && next.id !== tip.id) setPickId(next.id)
  }

  return (
    <div className="relative mb-7">
      <span aria-hidden="true" className="paper-tape -left-3 -top-3 z-10 w-[92px] -rotate-6" />
      <section className="hero-panel rounded-sketch-lg px-6 py-5 max-md:px-4 max-md:py-4 max-[480px]:px-4 max-[480px]:py-4">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-1 -top-7 select-none font-display text-[118px] leading-none text-white/[0.06]"
        >
          “
        </span>

        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:gap-8">
          <div className="min-w-0 flex-1">
            <div className="mb-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-hero-muted">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-hero-faint/40 bg-hero-deep/70 px-2.5 py-1 font-medium leading-none tracking-[0.08em] text-hero-ink">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_0_2px_rgba(217,122,62,0.25)]" />
                今天试试这个
              </span>
              {category && (
                <span className="inline-flex items-center gap-1">
                  · {category.emoji} {category.name}
                </span>
              )}
              {tip.usageCount > 0 && <span>· 已用过 {tip.usageCount} 次</span>}
            </div>
            <Link
              to={"/tips/" + tip.id}
              className="line-clamp-1 font-display text-[23px] leading-snug tracking-wide text-hero-ink transition-colors duration-200 hover:text-white max-[480px]:text-[19px]"
            >
              {tip.title}
            </Link>
            <p className="mt-1.5 line-clamp-2 max-w-[62ch] text-sm leading-relaxed text-hero-muted max-[480px]:text-[13px]">
              {tip.content}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2.5 max-[480px]:w-full">
            <button
              type="button"
              className={heroBtnPrimary}
              onClick={() => onUse?.(tip)}
            >
              ✅ 今天用到了
            </button>
            <button
              type="button"
              className={heroBtnGhost}
              onClick={handleNext}
              disabled={active.length < 2}
              title="按久未使用程度推荐下一条"
            >
              换一条
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
