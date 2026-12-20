import { useEffect, useRef, useState } from "react"
import { useApp } from "../context/useApp"
import ConfirmDialog from "../components/ConfirmDialog"
import {
  backupAgeDays,
  buildBackup,
  parseBackup,
  mergeBackup,
  readLastBackupAt,
  readSnapshot,
  rememberLastBackup,
  saveSnapshot,
  SNAPSHOT_KEY,
} from "../utils/backup"
import { parseTipsMarkdown, splitImportedTips } from "../utils/markdownImport"
import { applyStepProgress, readStepProgressMap } from "../utils/stepProgress"
import { collectStorageUsage, formatBytes } from "../utils/storageUsage"
import { formatDate } from "../utils/format"
import { btnOutline, field, pageTitle, pageEyebrow, pageSubtitle } from "../components/ui"

// 超过两周没有导出备份就给出提醒
const BACKUP_REMINDER_DAYS = 14

export default function Settings() {
  const { tips, categories, tags, importData, addTip, addCategory, addTag } = useApp()
  const [notice, setNotice] = useState("")
  const [pendingImport, setPendingImport] = useState(null)
  const [pendingSource, setPendingSource] = useState("file")
  const [hasSnapshot, setHasSnapshot] = useState(() => Boolean(localStorage.getItem(SNAPSHOT_KEY)))
  const [lastBackupAt, setLastBackupAt] = useState(() => readLastBackupAt())
  const [storageUsage, setStorageUsage] = useState(() => collectStorageUsage())
  const [markdown, setMarkdown] = useState("")
  const [pendingMarkdown, setPendingMarkdown] = useState(null)
  const fileRef = useRef(null)
  const markdownFileRef = useRef(null)

  // 数据写入本地存储发生在状态更新之后，等这一轮写入完成再统计占用
  useEffect(() => {
    const timer = setTimeout(() => setStorageUsage(collectStorageUsage()), 0)
    return () => clearTimeout(timer)
  }, [tips, categories, tags])

  const handleExport = () => {
    const stepProgress = readStepProgressMap(tips)
    const blob = new Blob(
      [JSON.stringify(buildBackup({ tips, categories, tags, stepProgress }), null, 2)],
      { type: "application/json" }
    )
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "lifeskill-" + formatDate(Date.now()).replaceAll("/", "-") + ".json"
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 0)
    const progressCount = Object.keys(stepProgress).length
    setNotice(
      `已导出 ${tips.length} 条技巧、${categories.length} 个分类、${tags.length} 个标签` +
        (progressCount > 0 ? `、${progressCount} 条步骤进度` : "")
    )
    setLastBackupAt(rememberLastBackup())
    setStorageUsage(collectStorageUsage())
  }

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    try {
      setPendingSource("file")
      setPendingImport(parseBackup(await file.text()))
    } catch (err) {
      setNotice("导入失败：" + err.message)
    }
  }

  const handleSnapshotRestore = () => {
    const snapshot = readSnapshot()
    if (!snapshot) {
      setHasSnapshot(false)
      setNotice("没有可恢复的自动备份")
      return
    }
    setPendingSource("snapshot")
    setPendingImport(snapshot)
  }

  const handleConfirmImport = (mode = "overwrite") => {
    if (!pendingImport) return
    const current = {
      tips,
      categories,
      tags,
      stepProgress: readStepProgressMap(tips),
    }
    const snapshotSaved = saveSnapshot(current)
    if (snapshotSaved) setHasSnapshot(true)

    const next = mode === "merge" ? mergeBackup(current, pendingImport) : pendingImport
    importData(next)
    // 备份里的步骤进度按技巧 id 写回本地，换设备或恢复后可以接着勾选
    const restoredProgress = applyStepProgress(pendingImport.stepProgress, next.tips)

    const prefix = snapshotSaved ? "" : "自动备份失败。"
    const progressNote = restoredProgress > 0 ? `，恢复 ${restoredProgress} 条步骤进度` : ""
    if (mode === "merge") {
      setNotice(`${prefix}已合并导入 ${pendingImport.tips.length} 条技巧，当前共 ${next.tips.length} 条${progressNote}`)
    } else if (pendingSource === "snapshot") {
      setNotice(`${prefix}已恢复上次导入前的 ${next.tips.length} 条技巧${progressNote}`)
    } else {
      setNotice(`${prefix}已导入 ${pendingImport.tips.length} 条技巧，原有数据已被覆盖${progressNote}`)
    }
    setPendingImport(null)
  }

  const handleMarkdownFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    try {
      setMarkdown(await file.text())
      setNotice(`已读取「${file.name}」，可先解析预览再导入`)
    } catch {
      setNotice("读取文件失败，请重试")
    }
  }

  const handleParseMarkdown = () => {
    const parsed = parseTipsMarkdown(markdown)
    if (parsed.length === 0) {
      setNotice("没有识别到可导入的技巧，请确认标题以 # 或 ## 开头")
      return
    }
    const { fresh } = splitImportedTips(parsed, tips)
    if (fresh.length === 0) {
      setNotice(`识别到 ${parsed.length} 条技巧，都与现有技巧内容相同，已跳过`)
      return
    }
    setPendingMarkdown(parsed)
  }

  // 按名称复用已有分类与标签，缺失的自动新建，再逐条追加技巧
  // items 由调用方决定是否已剔除与现有技巧重复的条目
  const handleImportMarkdown = (items) => {
    if (!items || items.length === 0) {
      setPendingMarkdown(null)
      setNotice("导入内容都与现有技巧相同，没有新增")
      return
    }
    const categoryIds = new Map(categories.map((cat) => [cat.name.trim().toLowerCase(), cat.id]))
    const tagIds = new Map(tags.map((tag) => [tag.name.trim().toLowerCase(), tag.id]))
    let createdCategories = 0
    let createdTags = 0

    for (const item of [...items].reverse()) {
      let categoryId = null
      if (item.categoryName) {
        const key = item.categoryName.toLowerCase()
        if (!categoryIds.has(key)) {
          const created = addCategory({ name: item.categoryName, emoji: "📌", color: "#7EB8A0" })
          categoryIds.set(key, created.id)
          createdCategories++
        }
        categoryId = categoryIds.get(key)
      }

      const nextTagIds = []
      for (const name of item.tagNames) {
        const key = name.toLowerCase()
        if (!tagIds.has(key)) {
          const created = addTag({ name })
          tagIds.set(key, created.id)
          createdTags++
        }
        nextTagIds.push(tagIds.get(key))
      }

      addTip({
        title: item.title,
        content: item.content,
        scenario: item.scenario,
        duration: item.duration,
        difficulty: item.difficulty,
        materials: item.materials,
        steps: item.steps,
        notes: item.notes,
        categoryId,
        tagIds: nextTagIds,
      })
    }

    const extras = []
    if (createdCategories > 0) extras.push(`新建 ${createdCategories} 个分类`)
    if (createdTags > 0) extras.push(`新建 ${createdTags} 个标签`)
    const skipped = pendingMarkdown ? pendingMarkdown.length - items.length : 0
    setNotice(
      `已导入 ${items.length} 条技巧` +
        (skipped > 0 ? `，跳过 ${skipped} 条重复内容` : "") +
        (extras.length > 0 ? "，" + extras.join("、") : "")
    )
    setMarkdown("")
    setPendingMarkdown(null)
  }

  const markdownSplit = pendingMarkdown
    ? splitImportedTips(pendingMarkdown, tips)
    : { fresh: [], duplicates: [] }

  const markdownPreview = pendingMarkdown
    ? pendingMarkdown.slice(0, 3).map((item) => `「${item.title}」`).join("、")
    : ""

  // 备份里带了步骤进度时，在确认框里提前说明会被恢复
  const importProgressCount = pendingImport
    ? Object.keys(pendingImport.stepProgress || {}).length
    : 0
  const importProgressHint =
    importProgressCount > 0 ? `备份中的 ${importProgressCount} 条步骤进度会一并恢复。` : ""

  // 从未备份或超过提醒周期时给出醒目的备份提示
  const backupDays = backupAgeDays(lastBackupAt)
  const backupLabel =
    backupDays === null ? "未备份" : backupDays === 0 ? "今天" : `${backupDays} 天前`
  const backupDateNote = lastBackupAt ? formatDate(lastBackupAt) : ""
  const backupStale = backupDays === null || backupDays >= BACKUP_REMINDER_DAYS

  return (
    <div className="page-enter">
      <div className="mb-6">
        <p className={pageEyebrow}>Settings &amp; Archive</p>
        <h1 className={pageTitle}><span className="hand-underline">设置</span></h1>
        <p className={pageSubtitle}>备份、导入与数据管理都在这里。</p>
      </div>

      <div className="mx-auto max-w-[720px]">
        {notice && (
          <div
            role="status"
            className="mb-5 flex items-center gap-2.5 rounded-sketch border-[1.5px] border-primary bg-primary-light px-4 py-2.5 text-sm text-ink"
          >
            <span aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] text-on-primary">✓</span>
            {notice}
          </div>
        )}

        <section className="rounded-sketch-lg border-[1.5px] border-line bg-card p-6 shadow-ink max-[480px]:p-4">
          <div className="mb-2 flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 -rotate-2 items-center justify-center rounded-sketch border-[1.5px] border-line bg-paper-deep text-lg shadow-[1px_2px_0_var(--line-soft)]" aria-hidden="true">🗂️</span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-lg leading-tight text-ink">数据备份</h2>
              <span className="font-hand text-[13px] font-semibold uppercase tracking-[0.14em] text-ink-faint">JSON Backup</span>
            </div>
          </div>
          <p className="mb-4 mt-3 text-sm leading-relaxed text-ink-soft">
            导出全部技巧、分类、标签、使用记录和步骤清单进度为 JSON 文件；导入时可选择覆盖或合并，使用记录与步骤进度会随备份一并恢复，导入前还会自动保存一份当前数据的备份。
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnOutline} onClick={handleExport}>
              导出备份
            </button>
            <button type="button" className={btnOutline} onClick={() => fileRef.current?.click()}>
              导入备份
            </button>
            {hasSnapshot && (
              <button type="button" className={btnOutline} onClick={handleSnapshotRestore}>
                恢复导入前备份
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleImportFile}
          />
        </section>

        <section className="mt-6 rounded-sketch-lg border-[1.5px] border-line bg-card p-6 shadow-ink max-[480px]:p-4">
          <div className="mb-2 flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 rotate-2 items-center justify-center rounded-sketch border-[1.5px] border-line bg-paper-deep text-lg shadow-[1px_2px_0_var(--line-soft)]" aria-hidden="true">📝</span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-lg leading-tight text-ink">从 Markdown 导入</h2>
              <span className="font-hand text-[13px] font-semibold uppercase tracking-[0.14em] text-ink-faint">Markdown Import</span>
            </div>
          </div>
          <p className="mb-4 mt-3 text-sm leading-relaxed text-ink-soft">
            把「导出 MD」得到的单条或合集内容粘贴到下方，也可以直接选择 .md 文件。导入会追加为新技巧，与现有技巧标题和内容都相同的条目默认跳过；同名分类与标签自动复用，缺失的会新建。
          </p>
          <textarea
            className={`${field} min-h-32 resize-y leading-relaxed`}
            aria-label="Markdown 内容"
            placeholder={"# 柠檬除水垢\n\n> 分类：🧼 厨房清洁 · 耗时：10 分钟\n\n## 内容\n\n用柠檬酸浸泡水壶。"}
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
          />
          <div className="mt-3.5 flex flex-wrap gap-2">
            <button
              type="button"
              className={btnOutline}
              onClick={() => markdownFileRef.current?.click()}
            >
              选择 MD 文件
            </button>
            <button
              type="button"
              className={`${btnOutline} disabled:cursor-not-allowed disabled:opacity-50`}
              onClick={handleParseMarkdown}
              disabled={!markdown.trim()}
            >
              解析预览
            </button>
          </div>
          <input
            ref={markdownFileRef}
            type="file"
            accept=".md,.markdown,.txt,text/markdown"
            className="hidden"
            onChange={handleMarkdownFile}
          />
        </section>

        <section
          aria-labelledby="local-data-heading"
          className="mt-6 rounded-sketch-lg border border-dashed border-line bg-paper-deep/60 px-5 py-4"
        >
          <div className="mb-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <h2 id="local-data-heading" className="font-display text-base text-ink">本地数据状态</h2>
            <span className="font-hand text-[13px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
              On This Device
            </span>
          </div>
          <p className="text-sm leading-relaxed text-ink-soft">
            LifeSkill 不会上传任何内容，技巧都存放在当前浏览器的本地存储中。换设备或清理浏览器数据前，记得先导出一份备份。
          </p>

          <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <div className="rounded-sketch border-[1.5px] border-line bg-card px-3.5 py-2.5 shadow-[1px_2px_0_var(--line-soft)]">
              <div className="font-display text-lg leading-tight tabular-nums text-primary">
                {formatBytes(storageUsage.totalBytes)}
              </div>
              <div className="mt-0.5 text-[11px] tracking-wider text-ink-faint">本地占用</div>
            </div>
            <div className="rounded-sketch border-[1.5px] border-line bg-card px-3.5 py-2.5 shadow-[1px_2px_0_var(--line-soft)]">
              <div className="font-display text-lg leading-tight tabular-nums text-primary">
                {storageUsage.keyCount}
              </div>
              <div className="mt-0.5 text-[11px] tracking-wider text-ink-faint">数据项</div>
            </div>
            <div className="rounded-sketch border-[1.5px] border-line bg-card px-3.5 py-2.5 shadow-[1px_2px_0_var(--line-soft)]">
              <div className="font-display text-lg leading-tight tabular-nums text-primary">
                {backupLabel}
              </div>
              <div className="mt-0.5 text-[11px] tracking-wider text-ink-faint">
                上次备份{backupDateNote ? " · " + backupDateNote : ""}
              </div>
            </div>
          </div>

          {backupStale && (
            <p className="mt-3 flex items-start gap-2 rounded-sketch border-[1.5px] border-accent bg-accent-light px-3.5 py-2.5 text-[13px] leading-relaxed text-ink">
              <span aria-hidden="true">⚠️</span>
              <span>
                {lastBackupAt
                  ? `上次备份已是 ${backupDays} 天前，建议现在导出一份，避免误删或浏览器清理数据后无法找回。`
                  : "还没有导出过备份，建议先导出一份，避免误删或浏览器清理数据后无法找回。"}
              </span>
            </p>
          )}

          <p className="mt-3 text-xs tabular-nums text-ink-faint">
            当前共 {tips.filter((t) => !t.deletedAt).length} 条技巧 · {categories.length} 个分类 · {tags.length} 个标签
          </p>
        </section>
      </div>

      {pendingMarkdown && (
        <ConfirmDialog
          title="导入 Markdown"
          message={
            `识别到 ${pendingMarkdown.length} 条技巧：${markdownPreview}${pendingMarkdown.length > 3 ? "…" : ""}。` +
            (markdownSplit.duplicates.length > 0
              ? `其中 ${markdownSplit.duplicates.length} 条与现有技巧内容相同，默认跳过；`
              : "") +
            "确认后会追加到现有数据，同名分类与标签自动复用。"
          }
          confirmText={`导入 ${markdownSplit.fresh.length} 条`}
          secondaryText={
            markdownSplit.duplicates.length > 0
              ? `全部导入 ${pendingMarkdown.length} 条`
              : undefined
          }
          onSecondary={() => handleImportMarkdown(pendingMarkdown)}
          onConfirm={() => handleImportMarkdown(markdownSplit.fresh)}
          onCancel={() => setPendingMarkdown(null)}
        />
      )}

      {pendingImport && (
        <ConfirmDialog
          title={pendingSource === "snapshot" ? "恢复自动备份" : "导入备份"}
          message={
            pendingSource === "snapshot"
              ? `将把当前数据恢复为上次导入前的 ${pendingImport.tips.length} 条技巧；当前数据会先另存为新的自动备份。${importProgressHint}`
              : `当前数据（${tips.length} 条技巧、${categories.length} 个分类、${tags.length} 个标签）会先自动备份。覆盖导入会替换全部数据；合并导入会按 id 去重并保留更新时间较新的版本。${importProgressHint}`
          }
          confirmText={pendingSource === "snapshot" ? "恢复备份" : "覆盖并导入"}
          secondaryText={pendingSource === "snapshot" ? undefined : "合并导入"}
          onSecondary={pendingSource === "snapshot" ? undefined : () => handleConfirmImport("merge")}
          onConfirm={() => handleConfirmImport("overwrite")}
          onCancel={() => setPendingImport(null)}
        />
      )}
    </div>
  )
}
