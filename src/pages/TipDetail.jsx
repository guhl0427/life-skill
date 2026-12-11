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
    <section className="mt-5" aria-labelledby="tip-steps-heading">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="tip-steps-heading" className="font-display text-base text-ink">步骤</h2>
        <div className="flex items-center gap-3 text-xs tabular-nums text-ink-faint">
          <span>已完成 {doneStepCount}/{stepCount}</span>
          {doneStepCount > 0 && (
            <button
              type="button"
              className="rounded-sketch-sm transition-colors duration-200 hover:text-primary"
              onClick={handleReset}
            >
              重置
            </button>
          )}
        </div>
      </div>
      <div
        aria-hidden="true"
        className="mb-3 h-1 overflow-hidden rounded border border-line-soft bg-paper-deep"
      >
        <div
          className="h-full bg-primary transition-[width] duration-300 ease-spring"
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
                  "flex w-full items-start gap-3 rounded-sketch border-[1.5px] p-4 text-left shadow-ink transition-colors duration-200 max-[480px]:p-2.5 " +
                  (done
                    ? "border-line-soft bg-paper-deep"
                    : "border-line bg-card hover:border-primary")
                }
                aria-pressed={done}
                onClick={() => handleToggle(index)}
              >
                <span
                  aria-hidden="true"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs text-on-primary"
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
          className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-sketch border-2 border-primary bg-primary-light px-4 py-2.5 text-sm text-ink"
        >
          <span>全部步骤已完成，记录一次使用吧。</span>
          <button
            type="button"
            className="font-display text-primary hover:underline"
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
      <div className="px-5 py-16 text-center">
        <div className="mb-3 text-5xl">😅</div>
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

  const activeTips = tips.filter((t) => !t.deletedAt)
  const tipTagIds = new Set(tip.tagIds || [])
  const related = activeTips
    .filter((other) => {
      if (other.id === tip.id) return false
      if (tip.categoryId && other.categoryId === tip.categoryId) return true
      return (other.tagIds || []).some((tagId) => tipTagIds.has(tagId))
    })
    .slice(0, 3)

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
    <div>
      <button
        type="button"
        onClick={handleBack}
        className="mb-3 inline-flex items-center gap-1.5 rounded-sketch-sm text-sm text-ink-soft transition-colors duration-200 hover:text-primary"
      >
        <Icon name="back" className="h-4 w-4" />
        返回
      </button>

      <h1 className="mb-6 font-display text-[30px] leading-tight tracking-[0.5px] text-ink max-md:text-2xl max-[480px]:text-[22px]">
        {tip.title}
      </h1>

      <div className="mx-auto max-w-[720px]">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          {cat && (
            <span
              className="flex items-center gap-1 whitespace-nowrap rounded-sketch-sm border border-line-soft border-l-2 bg-paper-deep px-2.5 py-0.5 text-[13px] text-ink-soft"
              style={{ borderLeftColor: cat.color }}
            >
              {cat.emoji} {cat.name}
            </span>
          )}
          <button
            className="text-xl leading-none transition-transform duration-200 hover:scale-125"
            onClick={() => toggleStar(id)}
            aria-label={tip.starred ? "取消收藏" : "收藏"}
            aria-pressed={!!tip.starred}
          >
            {tip.starred ? "⭐" : "☆"}
          </button>
          <span className="text-sm tabular-nums text-ink-faint">
            {formatDate(tip.createdAt)}
          </span>
          {tip.duration && <span className="text-sm text-ink-faint">耗时 {tip.duration}</span>}
          {tip.difficulty && <span className="text-sm text-ink-faint">难度 {tip.difficulty}</span>}
        </div>

        <div className="whitespace-pre-wrap rounded-sketch-lg border-[1.5px] border-line bg-card p-6 text-base leading-loose text-ink shadow-ink max-md:p-[18px] max-[480px]:p-3.5">
          {tip.content}
        </div>

        {tip.scenario && (
          <div className="mt-4 rounded-sketch border-2 border-dashed border-line-soft bg-paper-deep px-4 py-2.5 text-sm leading-relaxed text-ink-soft">
            <span className="font-display text-ink">适用场景：</span>
            {tip.scenario}
          </div>
        )}

        {tip.materials?.length > 0 && (
          <section className="mt-5">
            <h2 className="mb-2 font-display text-base text-ink">材料清单</h2>
            <ul className="flex flex-col gap-1.5 rounded-sketch border-[1.5px] border-line bg-card p-4 shadow-ink">
              {tip.materials.map((item, index) => (
                <li key={index} className="flex gap-2 text-[15px] leading-relaxed text-ink">
                  <span className="text-primary">·</span>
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
          <div className="mt-5 rounded-sketch border-2 border-accent bg-card px-4 py-3 text-sm leading-relaxed text-ink shadow-ink">
            <span className="font-display text-accent-hover">注意：</span>
            {tip.notes}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            className={`${btnOutline} ${btnSm}`}
            onClick={() => togglePin(id)}
            aria-pressed={!!tip.pinned}
          >
            {tip.pinned ? "📌 已置顶" : "📌 置顶"}
          </button>
          <button className={`${btnOutline} ${btnSm}`} onClick={() => markUsed(id)}>
            ✅ 今天用到了
          </button>
          {tip.usageCount > 0 && (
            <span className="text-sm tabular-nums text-ink-soft">
              已使用 {tip.usageCount} 次
              {tip.lastUsedAt ? " · 最近 " + formatDate(tip.lastUsedAt) : ""}
            </span>
          )}
        </div>

        {usageHistory.length > 0 && (
          <section
            aria-labelledby="usage-history-heading"
            className="mt-3 rounded-sketch border-2 border-dashed border-line-soft bg-paper-deep px-4 py-3"
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 id="usage-history-heading" className="font-display text-sm text-ink">使用记录</h2>
              <button
                type="button"
                className="rounded-sketch-sm text-xs text-ink-faint transition-colors duration-200 hover:text-primary"
                onClick={() => undoLastUse(id)}
              >
                撤销上次使用
              </button>
            </div>
            <ul className="flex flex-wrap gap-2">
              {usageHistory.map((record) => (
                <li
                  key={record.key}
                  className="rounded-sketch-sm border border-line-soft bg-card px-2.5 py-1 text-xs tabular-nums text-ink-soft"
                >
                  {record.label}
                  {record.count > 1 && <span className="ml-1 text-ink-faint">× {record.count}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {tipTags.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-x-3 gap-y-1">
            {tipTags.map((t) => (
              <Link
                key={t.id}
                to={"/?tag=" + encodeURIComponent(t.id)}
                className="text-[13px] text-ink-faint transition-colors duration-200 hover:text-primary"
              >
                #{t.name}
              </Link>
            ))}
          </div>
        )}

        <div className="mt-6 flex gap-3 border-t-2 border-line-soft pt-5 max-md:flex-col">
          <Link to={"/tips/" + id + "/edit"} className={`${btnPrimary} max-md:w-full`}>
            编辑
          </Link>
          <div className="flex flex-wrap gap-3 max-md:w-full">
            <button
              className={`${btnOutline} max-md:flex-1`}
              onClick={handleDuplicate}
            >
              创建副本
            </button>
            <button
              className={`${btnOutline} max-md:flex-1`}
              onClick={() => setShowShare(true)}
            >
              🖼️ 分享图
            </button>
            <button
              className={`${btnOutline} max-md:flex-1`}
              onClick={() => downloadTipMarkdown(tip, cat, tipTags)}
            >
              📄 导出 MD
            </button>
            <button className={`${btnOutline} max-md:flex-1`} onClick={handleCopy}>
              {copyState === "success" ? "✅ 已复制" : copyState === "error" ? "复制失败" : "📋 复制"}
            </button>
            <button className={`${btnDanger} max-md:flex-1`} onClick={() => setShowDelete(true)}>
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
          <div className="mt-8">
            <h2 className="mb-3 font-display text-lg text-ink">相关技巧</h2>
            <div className="flex flex-col gap-2">
              {related.map((item) => (
                <Link
                  key={item.id}
                  to={"/tips/" + item.id}
                  className="rounded-sketch border-[1.5px] border-line bg-card px-4 py-3 text-sm text-ink-soft shadow-ink transition-colors duration-200 hover:border-primary hover:text-primary"
                >
                  {item.title}
                </Link>
              ))}
            </div>
          </div>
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
