import { useEffect, useState } from "react"
import { useParams, useNavigate, Link } from "react-router-dom"
import { useApp } from "../context/useApp"
import ConfirmDialog from "../components/ConfirmDialog"
import Icon from "../components/Icon"
import { formatDate, formatDateTime } from "../utils/format"
import { downloadTipMarkdown } from "../utils/exportTip"
import { rememberRecentTip } from "../utils/recentTips"
import { buildUsageHistory } from "../utils/usageActivity"
import { clearStepProgress, readStepProgress, toggleStepProgress } from "../utils/stepProgress"
import { getRelatedTips } from "../utils/relatedTips"
import ShareImageDialog from "../components/ShareImageDialog"
import { btnPrimary, btnOutline, btnDanger, btnSm } from "../components/ui"

async function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // 继续尝试兜底方案
    }
  }
  try {
    const area = document.createElement("textarea")
    area.value = text
    area.setAttribute("readonly", "")
    area.style.position = "fixed"
    area.style.top = "-9999px"
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand("copy")
    area.remove()
    return ok
  } catch {
    return false
  }
}

// 步骤清单：按技巧记录勾选进度，全部完成后可顺手记录一次使用
function StepChecklist({ tipId, steps, onFinish }) {
  const [checkedSteps, setCheckedSteps] = useState(() => readStepProgress(tipId, steps.length))
  const stepCount = steps.length
  const doneStepCount = checkedSteps.length

  const handleToggle = (index) => {
    setCheckedSteps(toggleStepProgress(tipId, index, stepCount))
  }

  const handleReset = () => {
    clearStepProgress(tipId)
    setCheckedSteps([])
  }

  const handleFinish = () => {
    clearStepProgress(tipId)
    setCheckedSteps([])
    onFinish?.()
  }

  return (
    <section className="mt-6" aria-labelledby="tip-steps-heading">
      <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="tip-steps-heading" className="font-display text-lg text-ink">步骤</h2>
        <div className="flex items-center gap-3 text-xs tabular-nums text-ink-faint">
          <span>已完成 {doneStepCount}/{stepCount}</span>
          {doneStepCount > 0 && (
            <button
              type="button"
              className="rounded-md px-1.5 py-0.5 transition-colors duration-200 hover:bg-paper-deep hover:text-primary"
              onClick={handleReset}
            >
              重置
            </button>
          )}
        </div>
      </div>
      <div
        aria-hidden="true"
        className="mb-3.5 h-1.5 overflow-hidden rounded-full border border-line-soft bg-paper-deep"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-300 ease-spring"
          style={{ width: (doneStepCount / stepCount) * 100 + "%" }}
        />
      </div>
      <ol className="flex flex-col gap-2.5">
        {steps.map((step, index) => {
          const done = checkedSteps.includes(index)
          return (
            <li key={index}>
              <button
                type="button"
                className={
                  "group/step flex w-full items-start gap-3.5 rounded-sketch border-[1.5px] p-4 text-left transition-all duration-200 max-[480px]:p-3 " +
                  (done
                    ? "border-line-soft bg-paper-deep shadow-none"
                    : "border-line bg-card shadow-[2px_3px_0_var(--line-soft)] hover:-translate-y-px hover:border-primary hover:shadow-ink")
                }
                aria-pressed={done}
                onClick={() => handleToggle(index)}
              >
                <span
                  aria-hidden="true"
                  className={
                    "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-[1.5px] text-xs font-medium leading-none transition-all duration-200 " +
                    (done
                      ? "border-primary bg-primary text-on-primary"
                      : "border-line bg-card text-ink-soft group-hover/step:border-primary group-hover/step:text-primary")
                  }
                >
                  {done ? "✓" : index + 1}
                </span>
                <span
                  className={
                    "whitespace-pre-wrap text-[15px] leading-relaxed " +
                    (done ? "text-ink-faint line-through decoration-line" : "text-ink")
                  }
                >
                  {step}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
      {doneStepCount === stepCount && (
        <div
          role="status"
          className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-sketch border-[1.5px] border-primary bg-primary-light px-4 py-3 text-sm text-ink"
        >
          <span>全部步骤已完成，记录一次使用吧。</span>
          <button
            type="button"
            className="font-display text-primary underline decoration-dashed underline-offset-4 hover:text-primary-hover"
            onClick={handleFinish}
          >
            ✅ 记录这次使用
          </button>
        </div>
      )}
    </section>
  )
}

export default function TipDetail() {
  const { id } = useParams()
  const { tips, getTip, categoryMap, tagMap, toggleStar, togglePin, deleteTip, markUsed, undoLastUse, duplicateTip } = useApp()
  const navigate = useNavigate()
  const [showDelete, setShowDelete] = useState(false)
  const [copyState, setCopyState] = useState("idle")
  const [showShare, setShowShare] = useState(false)
  const tip = getTip(id)

  useEffect(() => {
    if (tip) rememberRecentTip(id)
  }, [id, tip])

  if (!tip) {
    return (
      <div className="page-enter rounded-sketch-lg border-2 border-dashed border-line bg-card/60 px-5 py-16 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 -rotate-3 items-center justify-center rounded-full border-2 border-dashed border-line bg-paper-deep text-4xl shadow-[2px_3px_0_var(--line-soft)]">😅</div>
        <h3 className="mb-5 font-display text-xl text-ink">技巧不存在</h3>
        <Link to="/" className={`${btnPrimary} mt-4`}>
          返回首页
        </Link>
      </div>
    )
  }

  const cat = categoryMap.get(tip.categoryId)
  const tipTags = (tip.tagIds || []).map((tid) => tagMap.get(tid)).filter(Boolean)
  const usageHistory = tip.usageCount > 0 ? buildUsageHistory(tip) : []

  const related = getRelatedTips(tip, tips, tagMap, 3)

  const handleDelete = () => {
    deleteTip(id)
    navigate("/", { state: { deletedId: id } })
  }

  const handleBack = () => {
    if (window.history.state?.idx > 0) navigate(-1)
    else navigate("/")
  }

  // 以当前技巧为模板创建副本，并进入副本详情继续修改
  const handleDuplicate = () => {
    const newId = duplicateTip(id)
    if (newId) navigate("/tips/" + newId)
  }

  const handleCopy = async () => {
    const parts = []
    if (cat) parts.push("[" + cat.emoji + " " + cat.name + "]")
    parts.push(tip.title)
    parts.push("")
    parts.push(tip.content)
    const meta = []
    if (tip.duration) meta.push("耗时：" + tip.duration)
    if (tip.difficulty) meta.push("难度：" + tip.difficulty)
    if (tip.scenario) meta.push("适用场景：" + tip.scenario)
    if (meta.length > 0) {
      parts.push("")
      parts.push(meta.join(" · "))
    }
    if (tip.materials?.length > 0) {
      parts.push("")
      parts.push("材料：")
      tip.materials.forEach((item) => parts.push("- " + item))
    }
    if (tip.steps?.length > 0) {
      parts.push("")
      parts.push("步骤：")
      tip.steps.forEach((step, index) => parts.push(`${index + 1}. ${step}`))
    }
    if (tip.notes) {
      parts.push("")
      parts.push("注意：" + tip.notes)
    }
    if (tipTags.length > 0) {
      parts.push("")
      parts.push("标签: " + tipTags.map((t) => "#" + t.name).join(" "))
    }
    parts.push("")
    parts.push("来源: LifeSkill (" + formatDateTime(tip.createdAt) + ")")
    const ok = await copyToClipboard(parts.join("\n"))
    setCopyState(ok ? "success" : "error")
    setTimeout(() => setCopyState("idle"), ok ? 2000 : 4000)
  }

  return (
    <div className="page-enter">
      <button
        type="button"
        onClick={handleBack}
        className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-transparent px-2 py-1 text-sm text-ink-soft transition-all duration-200 hover:border-line hover:bg-card hover:text-primary"
      >
        <Icon name="back" className="h-4 w-4" />
        返回
      </button>

      <div className="mb-6">
        <h1 className="font-display text-[32px] leading-tight tracking-[0.02em] text-ink max-md:text-[26px] max-[480px]:text-[23px]">
          {tip.title}
        </h1>
      </div>

      <div className="mx-auto max-w-[720px]">
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          {cat && (
            <span
              className="flex items-center gap-1 whitespace-nowrap rounded-full border border-line-soft border-l-[3px] bg-paper-deep px-2.5 py-1 text-[13px] text-ink-soft"
              style={{ borderLeftColor: cat.color }}
            >
              <span aria-hidden="true">{cat.emoji}</span> {cat.name}
            </span>
          )}
          <button
            className="flex h-8 w-8 items-center justify-center rounded-full border border-transparent text-xl leading-none text-ink-faint transition-all duration-200 hover:scale-110 hover:border-line hover:bg-card"
            onClick={() => toggleStar(id)}
            aria-label={tip.starred ? "取消收藏" : "收藏"}
            aria-pressed={!!tip.starred}
          >
            {tip.starred ? "⭐" : "☆"}
          </button>
          <span className="text-sm tabular-nums text-ink-faint">
            {formatDate(tip.createdAt)}
          </span>
          {tip.duration && (
            <span className="rounded-full bg-paper-deep px-2.5 py-0.5 text-xs text-ink-soft">耗时 {tip.duration}</span>
          )}
          {tip.difficulty && (
            <span className="rounded-full bg-paper-deep px-2.5 py-0.5 text-xs text-ink-soft">难度 {tip.difficulty}</span>
          )}
        </div>

        <div className="relative whitespace-pre-wrap rounded-sketch-lg border-[1.5px] border-line bg-card p-6 pb-7 text-base leading-loose text-ink shadow-ink max-md:p-[18px] max-[480px]:p-4">
          <span aria-hidden="true" className="paper-tape -top-3 left-1/2 w-20 -translate-x-1/2 -rotate-2" />
          {tip.content}
        </div>

        {tip.scenario && (
          <div className="mt-4 rounded-sketch border-l-[3px] border-l-accent border-y border-y-line-soft border-r border-r-line-soft bg-paper-deep/80 px-4 py-3 text-sm leading-relaxed text-ink-soft">
            <span className="font-display text-ink">适用场景：</span>
            {tip.scenario}
          </div>
        )}

        {tip.materials?.length > 0 && (
          <section className="mt-6">
            <h2 className="mb-2.5 font-display text-lg text-ink">材料清单</h2>
            <ul className="flex flex-col gap-2 rounded-sketch border-[1.5px] border-line bg-card p-4 shadow-ink">
              {tip.materials.map((item, index) => (
                <li key={index} className="flex items-start gap-2.5 text-[15px] leading-relaxed text-ink">
                  <span aria-hidden="true" className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  {item}
                </li>
              ))}
            </ul>
          </section>
        )}

        {tip.steps?.length > 0 && (
          <StepChecklist
            key={tip.id}
            tipId={tip.id}
            steps={tip.steps}
            onFinish={() => markUsed(tip.id)}
          />
        )}

        {tip.notes && (
          <div className="note-slip mt-6 rounded-sketch px-4 py-3.5 text-sm leading-relaxed text-ink">
            <span aria-hidden="true" className="paper-tape -top-2.5 left-5 w-16 -rotate-3" />
            <span className="font-display text-accent-hover">注意：</span>
            {tip.notes}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-2.5 rounded-sketch border-[1.5px] border-line-soft bg-paper-deep/60 px-4 py-3">
          <button
            className={`${btnOutline} ${btnSm}`}
            onClick={() => togglePin(id)}
            aria-pressed={!!tip.pinned}
          >
            {tip.pinned ? "📌 已置顶" : "📌 置顶"}
          </button>
          <button className={`${btnPrimary} ${btnSm}`} onClick={() => markUsed(id)}>
            ✅ 今天用到了
          </button>
          {tip.usageCount > 0 && (
            <span className="ml-auto text-sm tabular-nums text-ink-soft">
              已使用 {tip.usageCount} 次
              {tip.lastUsedAt ? " · 最近 " + formatDate(tip.lastUsedAt) : ""}
            </span>
          )}
        </div>

        {usageHistory.length > 0 && (
          <section
            aria-labelledby="usage-history-heading"
            className="mt-3 rounded-sketch border border-dashed border-line bg-paper-deep/50 px-4 py-3"
          >
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <h2 id="usage-history-heading" className="font-display text-sm text-ink">使用记录</h2>
              <button
                type="button"
                className="rounded-md px-1.5 text-xs text-ink-faint transition-colors duration-200 hover:bg-card hover:text-primary"
                onClick={() => undoLastUse(id)}
              >
                撤销上次使用
              </button>
            </div>
            <ul className="flex flex-wrap gap-2">
              {usageHistory.map((record) => (
                <li
                  key={record.key}
                  className="rounded-full border border-line-soft bg-card px-2.5 py-1 text-xs tabular-nums text-ink-soft"
                >
                  {record.label}
                  {record.count > 1 && <span className="ml-1 text-ink-faint">× {record.count}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {tipTags.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
            {tipTags.map((t) => (
              <Link
                key={t.id}
                to={"/?tag=" + encodeURIComponent(t.id)}
                className="rounded-full bg-paper-deep px-2.5 py-0.5 text-[13px] text-ink-soft transition-colors duration-200 hover:bg-primary-light hover:text-primary"
              >
                #{t.name}
              </Link>
            ))}
          </div>
        )}

        <div className="mt-7 flex flex-wrap items-center gap-3 border-t border-dashed border-line-soft pt-5 max-md:flex-col max-md:items-stretch">
          <Link to={"/tips/" + id + "/edit"} className={`${btnPrimary} max-md:w-full`}>
            编辑
          </Link>
          <div className="flex flex-wrap gap-2.5 max-md:w-full">
            <button
              className={`${btnOutline} ${btnSm} max-md:flex-1`}
              onClick={handleDuplicate}
            >
              创建副本
            </button>
            <button
              className={`${btnOutline} ${btnSm} max-md:flex-1`}
              onClick={() => setShowShare(true)}
            >
              🖼️ 分享图
            </button>
            <button
              className={`${btnOutline} ${btnSm} max-md:flex-1`}
              onClick={() => downloadTipMarkdown(tip, cat, tipTags)}
            >
              📄 导出 MD
            </button>
            <button className={`${btnOutline} ${btnSm} max-md:flex-1`} onClick={handleCopy}>
              {copyState === "success" ? "✅ 已复制" : copyState === "error" ? "复制失败" : "📋 复制"}
            </button>
            <button className={`${btnDanger} ${btnSm} max-md:flex-1`} onClick={() => setShowDelete(true)}>
              删除
            </button>
          </div>
        </div>

        {copyState === "error" && (
          <p role="alert" className="mt-2 text-sm text-danger">
            复制失败，请长按或选中上方内容手动复制。
          </p>
        )}

        {related.length > 0 && (
          <section aria-labelledby="related-tips-heading" className="mt-9">
            <h2 id="related-tips-heading" className="mb-3 font-display text-lg text-ink">相关技巧</h2>
            <div className="flex flex-col gap-2.5">
              {related.map((item) => {
                const visibleTags = item.sharedTags.slice(0, 3)
                const extraTagCount = item.sharedTags.length - visibleTags.length
                return (
                  <div
                    key={item.id}
                    className="group flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 rounded-sketch border-[1.5px] border-line bg-card px-4 py-2.5 shadow-[2px_3px_0_var(--line-soft)] transition-all duration-200 hover:-translate-y-px hover:border-primary hover:shadow-ink"
                  >
                    <Link
                      to={"/tips/" + item.id}
                      className="flex min-w-0 flex-1 basis-44 items-center justify-between gap-2 text-sm text-ink transition-colors duration-200 group-hover:text-primary"
                    >
                      <span className="truncate">{item.title}</span>
                      <span aria-hidden="true" className="shrink-0 text-ink-faint transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary">→</span>
                    </Link>
                    {(item.sameCategory || visibleTags.length > 0) && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.sameCategory && (
                          <span className="rounded-full border border-line-soft bg-paper-deep px-2 py-0.5 text-[11px] leading-snug text-ink-faint">
                            同分类
                          </span>
                        )}
                        {visibleTags.map((tag) => (
                          <Link
                            key={tag.id}
                            to={"/?tag=" + encodeURIComponent(tag.id)}
                            title={`查看标签 #${tag.name} 的全部技巧`}
                            className="rounded-full bg-paper-deep px-2 py-0.5 text-[11px] leading-snug text-ink-soft transition-colors duration-200 hover:bg-primary-light hover:text-primary"
                          >
                            #{tag.name}
                          </Link>
                        ))}
                        {extraTagCount > 0 && (
                          <span className="px-1 text-[11px] text-ink-faint">+{extraTagCount}</span>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {showDelete && (
          <ConfirmDialog
            title="删除技巧"
            message="删除后会移入回收站，可在回收站恢复或永久删除。"
            onConfirm={handleDelete}
            onCancel={() => setShowDelete(false)}
          />
        )}
      </div>

      {showShare && (
        <ShareImageDialog
          tip={tip}
          category={cat}
          tags={tipTags}
          onClose={() => setShowShare(false)}
        />
      )}
    </div>
  )
}
