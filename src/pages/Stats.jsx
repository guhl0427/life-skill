import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { useApp } from "../context/useApp"
import { pageTitle, pageEyebrow, pageSubtitle, btnPrimary } from "../components/ui"
import { formatDate } from "../utils/format"
import {
  buildActivityStreak,
  buildActivityHeatmap,
  buildCategoryUsage,
  buildWeekActivity,
  isStaleUsage,
} from "../utils/usageActivity"

// 热力图色阶：0 为无记录，1-4 表示当天活动量由少到多
const HEAT_LEVELS = [
  "border border-line-soft bg-paper-deep",
  "bg-primary/25",
  "bg-primary/45",
  "bg-primary/70",
  "bg-primary",
]

const rankCard =
  "group flex items-center justify-between gap-3 rounded-sketch border-[1.5px] border-line bg-card px-4 py-2.5 text-sm shadow-[2px_3px_0_var(--line-soft)] transition-all duration-200 hover:-translate-y-px hover:border-primary hover:shadow-ink"

function StatCard({ value, label, note, accent = "bg-primary", hero = false }) {
  return (
    <div
      className={
        "relative overflow-hidden rounded-sketch-lg border-[1.5px] px-4 py-4 text-center " +
        (hero
          ? "hero-panel border-hero-deep"
          : "border-line bg-card shadow-ink")
      }
    >
      {!hero && (
        <span aria-hidden="true" className={"absolute left-4 right-4 top-0 h-[3px] rounded-b-full opacity-70 " + accent} />
      )}
      <div
        className={
          "font-display text-[30px] leading-tight tabular-nums max-[480px]:text-[24px] " +
          (hero ? "text-hero-ink" : "text-primary")
        }
      >
        {value}
      </div>
      <div className={"mt-1 text-xs tracking-wider " + (hero ? "text-hero-muted" : "text-ink-soft")}>{label}</div>
      {note && (
        <div className={"mt-0.5 text-[11px] tabular-nums " + (hero ? "text-hero-faint" : "text-ink-faint")}>{note}</div>
      )}
    </div>
  )
}

const quickLink =
  "group flex items-center justify-between gap-3 rounded-sketch border-[1.5px] border-line bg-card px-4 py-3 shadow-[2px_3px_0_var(--line-soft)] transition-all duration-200 hover:-translate-y-px hover:border-primary hover:shadow-ink"

const modeButtonBase =
  "px-3 py-1 text-[11px] leading-none transition-colors duration-200"
const modeButtonActive = "bg-primary text-on-primary"
const modeButtonIdle = "bg-card text-ink-soft hover:bg-primary-light hover:text-ink"

export default function Stats() {
  const { tips, categories, tags } = useApp()
  const [distributionMode, setDistributionMode] = useState("tips")

  const stats = useMemo(() => {
    const active = tips.filter((t) => !t.deletedAt)
    const total = active.length
    const starred = active.filter((t) => t.starred).length

    const catCount = new Map()
    const tagCount = new Map()
    const categoryIds = new Set(categories.map((cat) => cat.id))
    let uncategorized = 0
    let totalUsage = 0
    let usedTips = 0

    for (const tip of active) {
      const usageCount = tip.usageCount || 0
      totalUsage += usageCount
      if (usageCount > 0) usedTips++
      if (tip.categoryId && categoryIds.has(tip.categoryId)) {
        catCount.set(tip.categoryId, (catCount.get(tip.categoryId) || 0) + 1)
      } else {
        uncategorized++
      }
      for (const id of tip.tagIds || []) tagCount.set(id, (tagCount.get(id) || 0) + 1)
    }

    const catCounts = categories
      .map((cat) => {
        const count = catCount.get(cat.id) || 0
        return {
          ...cat,
          count,
          percentage: total > 0 ? Math.round((count / total) * 100) : 0,
        }
      })
      .sort((a, b) => b.count - a.count)

    const usedCats = catCounts.filter((cat) => cat.count > 0)
    const unusedCats = catCounts.filter((cat) => cat.count === 0)
    const uncategorizedStat = {
      count: uncategorized,
      percentage: total > 0 ? Math.round((uncategorized / total) * 100) : 0,
    }

    const tagCounts = tags
      .map((tag) => ({ ...tag, count: tagCount.get(tag.id) || 0 }))
      .filter((t) => t.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)

    const untagged = active.filter((t) => !(t.tagIds || []).length).length
    const unusedTagsCount = tags.filter((tag) => (tagCount.get(tag.id) || 0) === 0).length
    const trashedCount = tips.filter((t) => t.deletedAt).length
    const neverUsed = total - usedTips
    const staleUsageCount = active.filter((tip) => isStaleUsage(tip)).length
    const topUsed = active
      .filter((tip) => (tip.usageCount || 0) > 0)
      .sort(
        (a, b) =>
          (b.usageCount || 0) - (a.usageCount || 0) ||
          (b.lastUsedAt || 0) - (a.lastUsedAt || 0)
      )
      .slice(0, 5)
    const staleTips = [...active]
      .sort(
        (a, b) =>
          (a.lastUsedAt || 0) - (b.lastUsedAt || 0) ||
          a.createdAt - b.createdAt
      )
      .slice(0, 5)

    const week = buildWeekActivity(active)
    const weekMax = Math.max(
      1,
      ...week.days.map((day) => Math.max(day.created, day.used))
    )
    const streak = buildActivityStreak(active)
    const heatmap = buildActivityHeatmap(active)
    const categoryUsage = buildCategoryUsage(active, categories)

    return {
      total, starred, usedCats, unusedCats, uncategorizedStat,
      tagCounts, untagged, unusedTagsCount, trashedCount,
      totalUsage, usedTips, neverUsed, staleUsageCount, topUsed, staleTips,
      week, weekMax, streak, heatmap, categoryUsage,
    }
  }, [tips, categories, tags])

  if (stats.total === 0) {
    return (
      <div className="page-enter">
        <div className="mb-6">
          <p className={pageEyebrow}>Activity Ledger</p>
          <h1 className={pageTitle}><span className="hand-underline">统计看板</span></h1>
        </div>
        <div className="rounded-sketch-lg border-2 border-dashed border-line bg-card/60 px-5 py-16 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 -rotate-3 items-center justify-center rounded-full border-2 border-dashed border-line bg-paper-deep text-3xl shadow-[2px_3px_0_var(--line-soft)]">📊</div>
          <h3 className="mb-4 font-display text-xl text-ink">还没有技巧</h3>
          <Link to="/tips/new" className={btnPrimary}>新建技巧</Link>
        </div>
      </div>
    )
  }

  const barHeight = (count) =>
    count > 0 ? Math.max(6, Math.round((count / stats.weekMax) * 100)) + "%" : "2px"
  const weekdayLabels = stats.heatmap.columns[0]?.days.map((day) => day.weekday) || []
  const usageMode = distributionMode === "usage"
  const usageTotal = stats.categoryUsage.totalUsage
  const usageCats = stats.categoryUsage.items
    .filter((cat) => cat.usageCount > 0)
    .sort(
      (a, b) =>
        b.usageCount - a.usageCount ||
        b.tipCount - a.tipCount ||
        a.name.localeCompare(b.name, "zh")
    )
    .map((cat) => ({
      ...cat,
      percentage: usageTotal > 0 ? Math.round((cat.usageCount / usageTotal) * 100) : 0,
    }))
  const uncategorizedUsage = stats.categoryUsage.uncategorized
  const uncategorizedUsagePercentage =
    usageTotal > 0 ? Math.round((uncategorizedUsage.usageCount / usageTotal) * 100) : 0

  return (
    <div className="page-enter">
      <div className="mb-6">
        <p className={pageEyebrow}>Activity Ledger</p>
        <h1 className={pageTitle}><span className="hand-underline">统计看板</span></h1>
        <p className={pageSubtitle}>看看这段时间攒下了多少小聪明，又真正用上了多少。</p>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard value={stats.total} label="总技巧数" hero />
        <StatCard value={categories.length} label="分类数" accent="bg-accent" />
        <StatCard value={tags.length} label="标签数" accent="bg-accent" />
        <StatCard value={stats.starred} label="已收藏" accent="bg-primary" />
      </div>

      <h2 className="mb-3.5 font-display text-lg text-ink">使用情况</h2>
      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard value={stats.totalUsage} label="累计使用次数" accent="bg-accent" />
        <StatCard value={stats.usedTips} label="用过的技巧" accent="bg-primary" />
        <StatCard value={stats.neverUsed} label="从未使用" accent="bg-primary" />
        <StatCard
          value={stats.streak.current}
          label="连续活跃天数"
          note={`历史最长 ${stats.streak.best} 天`}
          accent="bg-accent"
        />
      </div>

      <h2 className="mb-3.5 font-display text-lg text-ink">最近 7 天</h2>
      <div className="mb-8 rounded-sketch-lg border-[1.5px] border-line bg-card p-5 shadow-ink max-[480px]:p-3.5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="text-sm text-ink-soft">
            新增 {stats.week.createdTotal} 条 · 使用 {stats.week.usedTotal} 次
          </p>
          <p className="rounded-full bg-paper-deep px-2.5 py-0.5 text-xs tabular-nums text-ink-faint">
            活跃 {stats.week.activeDays} / 7 天
          </p>
        </div>
        {stats.week.createdTotal + stats.week.usedTotal === 0 && (
          <p className="mb-3 text-xs text-ink-faint">最近 7 天还没有新增或使用记录。</p>
        )}
        <div className="flex items-end gap-2 max-[480px]:gap-1">
          {stats.week.days.map((day) => (
            <div
              key={day.day}
              role="group"
              aria-label={`${day.label}：新增 ${day.created} 条，使用 ${day.used} 次`}
              title={`${day.label}：新增 ${day.created} 条，使用 ${day.used} 次`}
              className="flex min-w-0 flex-1 flex-col items-center gap-1.5"
            >
              <div className="flex h-24 w-full items-end justify-center gap-1 rounded-sketch-sm border border-line-soft bg-paper-deep px-1 pb-1 max-[480px]:h-20">
                <span
                  aria-hidden="true"
                  className={
                    "w-2 rounded-t-full transition-[height] duration-500 ease-spring " +
                    (day.created > 0 ? "bg-primary" : "bg-line-soft")
                  }
                  style={{ height: barHeight(day.created) }}
                />
                <span
                  aria-hidden="true"
                  className={
                    "w-2 rounded-t-full transition-[height] duration-500 ease-spring " +
                    (day.used > 0 ? "bg-accent" : "bg-line-soft")
                  }
                  style={{ height: barHeight(day.used) }}
                />
              </div>
              <span className="whitespace-nowrap text-[11px] tabular-nums text-ink-faint">{day.label}</span>
            </div>
          ))}
        </div>
        <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-faint">
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-primary" />
            新增
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-accent" />
            使用
          </span>
        </div>
      </div>

      <h2 className="mb-3.5 font-display text-lg text-ink">近 12 周活跃</h2>
      <div className="mb-8 rounded-sketch-lg border-[1.5px] border-line bg-card p-5 shadow-ink max-[480px]:p-3.5">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="text-sm text-ink-soft">
            活跃 {stats.heatmap.activeDays} 天 · 累计 {stats.heatmap.total} 次
          </p>
          <p className="rounded-full bg-paper-deep px-2.5 py-0.5 text-xs tabular-nums text-ink-faint">近 12 周</p>
        </div>
        {stats.heatmap.total === 0 && (
          <p className="mb-3 text-xs text-ink-faint">近 12 周还没有活动记录，新增或用一次技巧就会点亮一格。</p>
        )}
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between lg:gap-7">
          <div className="min-w-0">
            <div
              role="img"
              aria-label={`近 12 周活跃热力图：${stats.heatmap.activeDays} 天有记录，共 ${stats.heatmap.total} 次`}
              className="flex gap-1"
            >
              <div aria-hidden="true" className="flex w-4 shrink-0 flex-col gap-1">
                <span className="h-4" />
                {weekdayLabels.map((label, index) => (
                  <span key={label} className="h-3 text-[10px] leading-3 text-ink-faint">
                    {index % 2 === 1 && index < 6 ? label : ""}
                  </span>
                ))}
              </div>
              <div className="flex flex-col gap-1">
                <div aria-hidden="true" className="flex h-4 gap-1">
                  {stats.heatmap.columns.map((column) => (
                    <div key={column.ts} className="relative w-3">
                      {column.monthLabel && (
                        <span className="absolute left-0 top-0 whitespace-nowrap text-[10px] leading-4 text-ink-faint">
                          {column.monthLabel}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex gap-1">
                  {stats.heatmap.columns.map((column) => (
                    <div key={column.ts} className="flex flex-col gap-1">
                      {column.days.map((day) => (
                        <span
                          key={day.ts}
                          title={
                            day.future
                              ? undefined
                              : `${day.label}：新增 ${day.created} 条，使用 ${day.used} 次`
                          }
                          className={
                            "h-3 w-3 rounded-[3px] transition-transform duration-150 hover:scale-125 " +
                            (day.future ? "bg-transparent" : HEAT_LEVELS[day.level])
                          }
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div aria-hidden="true" className="mt-3.5 flex items-center gap-1.5 text-[11px] text-ink-faint">
              <span>少</span>
              {HEAT_LEVELS.map((level, index) => (
                <span key={index} className={"h-2.5 w-2.5 rounded-[2px] " + level} />
              ))}
              <span>多</span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-8 border-t border-dashed border-line-soft pt-4 lg:flex-col lg:items-start lg:gap-3.5 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
            <div>
              <div className="font-display text-xl leading-none tabular-nums text-primary">
                {stats.heatmap.activeDays}
                <span className="ml-1 text-xs font-normal text-ink-faint">天</span>
              </div>
              <div className="mt-1.5 text-[11px] tracking-wider text-ink-faint">活跃天数</div>
            </div>
            <div>
              <div className="font-display text-xl leading-none tabular-nums text-accent-hover">
                {stats.heatmap.total}
                <span className="ml-1 text-xs font-normal text-ink-faint">次</span>
              </div>
              <div className="mt-1.5 text-[11px] tracking-wider text-ink-faint">累计次数</div>
            </div>
            <div>
              <div className="font-display text-xl leading-none tabular-nums text-primary">
                {stats.streak.current}
                <span className="ml-1 text-xs font-normal text-ink-faint">天</span>
              </div>
              <div className="mt-1.5 text-[11px] tracking-wider text-ink-faint">当前连续</div>
            </div>
          </div>
        </div>
      </div>

      {stats.topUsed.length > 0 ? (
        <>
          <h3 className="mb-2.5 font-display text-base text-ink">最常使用</h3>
          <div className="mb-8 flex flex-col gap-2">
            {stats.topUsed.map((tip, index) => (
              <Link key={tip.id} to={"/tips/" + tip.id} className={rankCard}>
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-light font-hand text-[15px] font-semibold leading-none text-accent-hover">
                    {index + 1}
                  </span>
                  <span className="truncate text-ink">{tip.title}</span>
                </span>
                <span className="shrink-0 text-xs tabular-nums text-ink-faint">
                  用过 {tip.usageCount} 次
                </span>
              </Link>
            ))}
          </div>
        </>
      ) : (
        <p className="mb-8 text-sm text-ink-faint">
          还没有使用记录，在技巧详情页点“今天用到了”即可累计。
        </p>
      )}

      <h3 className="mb-2.5 font-display text-base text-ink">最久没用</h3>
      <div className="mb-3 flex flex-col gap-2">
        {stats.staleTips.map((tip) => (
          <Link key={tip.id} to={"/tips/" + tip.id} className={rankCard}>
            <span className="truncate text-ink">{tip.title}</span>
            <span className="shrink-0 text-xs tabular-nums text-ink-faint">
              {tip.lastUsedAt ? "上次 " + formatDate(tip.lastUsedAt) : "从未用过"}
            </span>
          </Link>
        ))}
      </div>
      <div className="mb-9">
        <Link to="/?sort=least" className="text-sm font-medium text-primary hover:underline">
          按最少使用查看全部 →
        </Link>
      </div>

      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg text-ink">分类分布</h2>
        <div
          role="group"
          aria-label="分类分布统计方式"
          className="flex overflow-hidden rounded-pill border-[1.5px] border-line bg-card shadow-[1px_2px_0_var(--line-soft)]"
        >
          <button
            type="button"
            className={modeButtonBase + " " + (usageMode ? modeButtonIdle : modeButtonActive)}
            aria-pressed={!usageMode}
            onClick={() => setDistributionMode("tips")}
          >
            按技巧数
          </button>
          <button
            type="button"
            className={
              modeButtonBase + " border-l-[1.5px] border-line " +
              (usageMode ? modeButtonActive : modeButtonIdle)
            }
            aria-pressed={usageMode}
            onClick={() => setDistributionMode("usage")}
          >
            按使用次数
          </button>
        </div>
      </div>
      <div className="mb-8 flex flex-col gap-3.5 rounded-sketch-lg border-[1.5px] border-line bg-card p-5 shadow-ink max-[480px]:p-4">
        {!usageMode && stats.usedCats.map((cat) => (
          <div key={cat.id}>
            <div className="mb-1.5 flex justify-between gap-3 text-sm">
              <span className="font-display">{cat.emoji} {cat.name}</span>
              <span className="text-[13px] tabular-nums text-ink-soft">{cat.count} / {stats.total}</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full border border-line-soft bg-paper-deep">
              <div
                className="h-full min-w-1 rounded-full transition-[width] duration-[600ms] ease-spring"
                style={{ width: cat.percentage + "%", background: cat.color }}
              />
            </div>
          </div>
        ))}
        {!usageMode && stats.uncategorizedStat.count > 0 && (
          <div>
            <div className="mb-1.5 flex justify-between gap-3 text-sm">
              <span className="font-display">📥 未分类</span>
              <span className="text-[13px] tabular-nums text-ink-soft">{stats.uncategorizedStat.count} / {stats.total}</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full border border-line-soft bg-paper-deep">
              <div
                className="h-full min-w-1 rounded-full bg-ink-faint transition-[width] duration-[600ms] ease-spring"
                style={{ width: stats.uncategorizedStat.percentage + "%" }}
              />
            </div>
          </div>
        )}

        {usageMode && usageTotal === 0 && (
          <p className="text-sm leading-relaxed text-ink-faint">
            还没有使用记录，在技巧里点“今天用到了”后就能看到各分类的使用情况。
          </p>
        )}
        {usageMode && usageTotal > 0 && (
          <>
            <p className="text-xs tabular-nums text-ink-faint">
              按使用次数统计 · 累计 {usageTotal} 次使用
            </p>
            {usageCats.map((cat) => (
              <div key={cat.id}>
                <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-sm">
                  <span className="font-display">{cat.emoji} {cat.name}</span>
                  <span className="text-[13px] tabular-nums text-ink-soft">
                    {cat.usageCount} 次
                    <span className="text-ink-faint"> · {cat.tipCount} 条技巧</span>
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full border border-line-soft bg-paper-deep">
                  <div
                    className="h-full min-w-1 rounded-full transition-[width] duration-[600ms] ease-spring"
                    style={{ width: cat.percentage + "%", background: cat.color }}
                  />
                </div>
              </div>
            ))}
            {uncategorizedUsage.usageCount > 0 && (
              <div>
                <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-sm">
                  <span className="font-display">📥 未分类</span>
                  <span className="text-[13px] tabular-nums text-ink-soft">
                    {uncategorizedUsage.usageCount} 次
                    <span className="text-ink-faint"> · {uncategorizedUsage.tipCount} 条技巧</span>
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full border border-line-soft bg-paper-deep">
                  <div
                    className="h-full min-w-1 rounded-full bg-ink-faint transition-[width] duration-[600ms] ease-spring"
                    style={{ width: uncategorizedUsagePercentage + "%" }}
                  />
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {stats.tagCounts.length > 0 && (
        <>
          <h2 className="mb-3.5 font-display text-lg text-ink">常用标签</h2>
          <div className="mb-8 flex flex-wrap gap-2.5">
            {stats.tagCounts.map((tag) => (
              <span
                key={tag.id}
                className="flex items-center gap-2 rounded-full border-[1.5px] border-line bg-card px-3.5 py-1.5 text-[14px] shadow-[1px_2px_0_var(--line-soft)]"
              >
                <span className="text-primary">#</span>
                {tag.name}
                <span className="rounded-full bg-paper-deep px-2 py-0.5 text-xs tabular-nums text-ink-faint">{tag.count}</span>
              </span>
            ))}
          </div>
        </>
      )}

      <div className="mb-8 grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-3">
        <Link to="/?cat=__none__" className={quickLink}>
          <span className="text-[13px] text-ink-soft">📥 未分类技巧</span>
          <span className="font-display text-xl tabular-nums text-primary">{stats.uncategorizedStat.count}</span>
        </Link>
        <Link to="/?untagged=1" className={quickLink}>
          <span className="text-[13px] text-ink-soft">🏷️ 无标签技巧</span>
          <span className="font-display text-xl tabular-nums text-primary">{stats.untagged}</span>
        </Link>
        <Link to="/?usage=never" className={quickLink}>
          <span className="text-[13px] text-ink-soft">🌱 从未使用技巧</span>
          <span className="font-display text-xl tabular-nums text-primary">{stats.neverUsed}</span>
        </Link>
        <Link to="/?usage=stale" className={quickLink}>
          <span className="text-[13px] text-ink-soft">⏰ 久未使用技巧</span>
          <span className="font-display text-xl tabular-nums text-primary">{stats.staleUsageCount}</span>
        </Link>
        <Link to="/categories?unused=1" className={quickLink}>
          <span className="text-[13px] text-ink-soft">📋 空分类</span>
          <span className="font-display text-xl tabular-nums text-primary">{stats.unusedCats.length}</span>
        </Link>
        <Link to="/tags?unused=1" className={quickLink}>
          <span className="text-[13px] text-ink-soft">🏷️ 未使用标签</span>
          <span className="font-display text-xl tabular-nums text-primary">{stats.unusedTagsCount}</span>
        </Link>
        <Link to="/trash" className={quickLink}>
          <span className="text-[13px] text-ink-soft">🗑️ 回收站</span>
          <span className="font-display text-xl tabular-nums text-primary">{stats.trashedCount}</span>
        </Link>
      </div>
    </div>
  )
}
