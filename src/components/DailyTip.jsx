import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { useApp } from "../context/useApp"
import { nextReviewTip, pickDailyTip } from "../utils/dailyPick"
import { btnPrimary, btnOutline, btnSm } from "./ui"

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
    <section className="mb-6 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-sketch-lg border-2 border-primary/40 bg-primary-light px-5 py-4 shadow-ink max-[480px]:px-3.5 max-[480px]:py-3">
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-faint">
          <span className="font-display text-primary">今天试试这个</span>
          {category && (
            <span>
              · {category.emoji} {category.name}
            </span>
          )}
          {tip.usageCount > 0 && <span>· 已用过 {tip.usageCount} 次</span>}
        </div>
        <Link
          to={"/tips/" + tip.id}
          className="line-clamp-1 font-display text-lg text-ink transition-colors duration-200 hover:text-primary"
        >
          {tip.title}
        </Link>
        <p className="mt-0.5 line-clamp-2 text-sm leading-relaxed text-ink-soft">{tip.content}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2 max-[480px]:w-full">
        <button
          type="button"
          className={`${btnPrimary} ${btnSm}`}
          onClick={() => onUse?.(tip)}
        >
          ✅ 今天用到了
        </button>
        <button
          type="button"
          className={`${btnOutline} ${btnSm} disabled:cursor-not-allowed disabled:opacity-50`}
          onClick={handleNext}
          disabled={active.length < 2}
          title="按久未使用程度推荐下一条"
        >
          换一条
        </button>
      </div>
    </section>
  )
}
