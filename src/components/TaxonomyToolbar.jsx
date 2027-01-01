import Icon from "./Icon"
import Select from "./Select"

const searchInput =
  "w-full rounded-sketch border-[1.5px] border-line bg-card py-2 text-sm text-ink shadow-[inset_0_1px_2px_rgba(58,47,30,0.05)] transition-all duration-200 placeholder:text-ink-faint focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-light)] focus:outline-none"

const chipBase =
  "inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-pill border-[1.5px] px-3 py-1.5 text-xs font-medium leading-none transition-all duration-200"
const chipIdle =
  "border-line bg-card text-ink-soft shadow-[1px_2px_0_var(--line-soft)] hover:border-primary hover:text-primary"
const chipActive = "border-primary bg-primary text-on-primary shadow-[2px_2px_0_var(--line)]"

const SORT_OPTIONS = [
  { value: "default", label: "默认顺序" },
  { value: "count", label: "技巧最多" },
  { value: "count-asc", label: "技巧最少" },
  { value: "name", label: "名称排序" },
]

export default function TaxonomyToolbar({
  kind,
  keyword,
  onKeywordChange,
  sort,
  onSortChange,
  unusedOnly,
  onUnusedToggle,
  unusedCount,
  visibleCount,
  totalCount,
  onReset,
}) {
  const hasFilter = Boolean(keyword.trim() || unusedOnly)
  const showSummary = hasFilter || sort !== "default"

  return (
    <div className="mb-4 rounded-sketch-lg border-[1.5px] border-line bg-card p-3.5 shadow-[2px_3px_0_var(--line-soft)] max-[480px]:p-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[150px] flex-1">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-ink-faint">
            <Icon name="search" className="h-4 w-4" />
          </span>
          <input
            type="text"
            aria-label={`搜索${kind}`}
            placeholder={`搜索${kind}名称...`}
            value={keyword}
            onChange={(e) => onKeywordChange(e.target.value)}
            className={`${searchInput} pl-9 ${keyword ? "pr-9" : "pr-3"}`}
          />
          {keyword && (
            <button
              type="button"
              aria-label={`清空${kind}搜索`}
              className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-xs text-ink-faint transition-colors duration-200 hover:bg-paper-deep hover:text-primary"
              onClick={() => onKeywordChange("")}
            >
              ✕
            </button>
          )}
        </div>

        <button
          type="button"
          className={`${chipBase} ${unusedOnly ? chipActive : chipIdle}`}
          aria-pressed={unusedOnly}
          title={`只看当前没有关联技巧的${kind}`}
          onClick={onUnusedToggle}
        >
          只看未使用
          <span className="tabular-nums opacity-70">{unusedCount}</span>
        </button>

        <Select
          ariaLabel={`${kind}排序`}
          className="shrink-0"
          triggerClassName="cursor-pointer rounded-pill border-[1.5px] border-line bg-card py-1.5 pl-3.5 pr-3 text-xs font-medium text-ink-soft shadow-[1px_2px_0_var(--line-soft)] transition-all duration-200 hover:border-primary hover:text-ink"
          value={sort}
          onChange={onSortChange}
          options={SORT_OPTIONS}
        />
      </div>

      {showSummary && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-0.5 text-xs tabular-nums text-ink-faint">
          <span>
            显示 {visibleCount} / 共 {totalCount} 个{kind}
          </span>
          {hasFilter && (
            <button
              type="button"
              className="rounded-md px-1 text-primary transition-colors hover:underline"
              onClick={onReset}
            >
              清除筛选
            </button>
          )}
        </div>
      )}
    </div>
  )
}
