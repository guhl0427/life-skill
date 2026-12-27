import { useEffect, useMemo, useState } from "react"
import { useApp } from "../context/useApp"
import ConfirmDialog from "../components/ConfirmDialog"
import Select from "../components/Select"
import { btnPrimary, btnOutline, btnDanger, btnSm, field, pageTitle, pageEyebrow, pageSubtitle } from "../components/ui"

const editInput =
  "min-w-0 flex-1 rounded-sketch border-[1.5px] border-line bg-card px-2.5 py-1.5 text-sm shadow-[inset_0_1px_2px_rgba(58,47,30,0.05)] focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-light)] focus:outline-none"

export default function Tags() {
  const { tags, tips, addTag, updateTag, deleteTag, mergeTags, undoTagSnapshot } = useApp()
  const [name, setName] = useState("")
  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState("")
  const [deleteId, setDeleteId] = useState(null)
  const [error, setError] = useState("")
  const [mergeSourceId, setMergeSourceId] = useState(null)
  const [mergeTargetId, setMergeTargetId] = useState("")
  const [notice, setNotice] = useState("")
  const [undoSnapshot, setUndoSnapshot] = useState(null)

  // 提示条保留一段时间供点击撤销，超时自动收起
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => {
      setNotice("")
      setUndoSnapshot(null)
    }, 6000)
    return () => clearTimeout(timer)
  }, [notice, undoSnapshot])

  const countByTag = useMemo(() => {
    const counts = new Map()
    for (const tip of tips) {
      if (tip.deletedAt) continue
      for (const id of tip.tagIds || []) {
        counts.set(id, (counts.get(id) || 0) + 1)
      }
    }
    return counts
  }, [tips])

  const isDuplicate = (value, excludeId) =>
    tags.some(
      (t) => t.id !== excludeId && t.name.trim().toLowerCase() === value.trim().toLowerCase()
    )

  const handleAdd = () => {
    const trimmed = name.trim()
    if (!trimmed) { setError("请输入标签名称"); return }
    if (isDuplicate(trimmed)) { setError("已有同名标签"); return }
    setError("")
    addTag({ name: trimmed })
    setName("")
    // 新建或改名后不再提供旧撤销快照，避免恢复出同名标签
    setUndoSnapshot(null)
  }

  const mergeSource = tags.find((tag) => tag.id === mergeSourceId) || null
  const mergeTargets = mergeSource ? tags.filter((tag) => tag.id !== mergeSource.id) : []
  const mergeCount = mergeSource
    ? tips.filter((tip) => (tip.tagIds || []).includes(mergeSource.id)).length
    : 0

  const startMerge = (tag) => {
    setMergeSourceId(tag.id)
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
    const target = tags.find((tag) => tag.id === mergeTargetId)
    if (!mergeSource || !target) return
    const sourceName = mergeSource.name
    const targetName = target.name
    const snapshot = mergeTags(mergeSource.id, target.id)
    setUndoSnapshot(snapshot)
    setNotice(`已将「${sourceName}」合并到「${targetName}」，共更新 ${mergeCount} 条技巧`)
    cancelMerge()
  }

  const handleUndo = () => {
    if (!undoSnapshot) return
    undoTagSnapshot(undoSnapshot)
    setUndoSnapshot(null)
    setNotice("已撤销操作，恢复标签与技巧关联")
  }

  const startEdit = (tag) => {
    setEditingId(tag.id)
    setEditName(tag.name)
    setError("")
    setMergeSourceId(null)
    setMergeTargetId("")
    setUndoSnapshot(null)
  }

  const handleUpdate = () => {
    const trimmed = editName.trim()
    if (!trimmed) { setError("请输入标签名称"); return }
    if (isDuplicate(trimmed, editingId)) { setError("已有同名标签"); return }
    setError("")
    updateTag(editingId, { name: trimmed })
    setEditingId(null)
    setUndoSnapshot(null)
  }

  return (
    <div className="page-enter">
      <div className="mb-6">
        <p className={pageEyebrow}>Tag Cabinet</p>
        <h1 className={pageTitle}><span className="hand-underline">标签管理</span></h1>
        <p className={pageSubtitle}>用手写小标签串联起相关的小技巧。</p>
      </div>

      <div className="mx-auto max-w-[660px]">
        <form
          className="mb-5 flex items-end gap-2.5 rounded-sketch-lg border-[1.5px] border-line bg-card p-5 shadow-ink max-md:flex-col max-md:items-stretch max-[480px]:p-4"
          onSubmit={(e) => { e.preventDefault(); handleAdd() }}
        >
          <div className="flex-1">
            <label className="mb-2 block font-display text-[15px] text-ink" htmlFor="tag-name">新标签</label>
            <input
              id="tag-name"
              className={field}
              placeholder="标签名称"
              maxLength={12}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <button type="submit" className={`${btnPrimary} ${btnSm} shrink-0`}>
            添加
          </button>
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
              合并标签「{mergeSource.name}」
            </div>
            <p className="mb-3.5 text-[13px] leading-relaxed text-ink-soft">
              该标签关联 {mergeCount} 条技巧（含回收站），合并后会替换为目标标签，原标签将被删除，完成后可在提示条中撤销。
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <Select
                ariaLabel="合并目标标签"
                className="min-w-[160px] flex-1"
                triggerClassName={`${field} cursor-pointer`}
                value={mergeTargetId}
                onChange={setMergeTargetId}
                options={[
                  { value: "", label: "选择目标标签" },
                  ...mergeTargets.map((tag) => ({ value: tag.id, label: tag.name })),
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

        <div className="flex flex-col gap-3">
          {tags.map((tag) => (
            <div
              key={tag.id}
              className="mgmt-item group flex items-center gap-3 rounded-sketch border-[1.5px] border-line bg-card px-4 py-3 shadow-ink transition-all duration-200 hover:-translate-y-px hover:border-primary hover:shadow-ink-hover max-[480px]:p-3"
            >
              {editingId === tag.id ? (
                <>
                  <input
                    className={editInput}
                    aria-label="标签名称"
                    value={editName}
                    maxLength={12}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleUpdate()}
                  />
                  <button className={`${btnPrimary} ${btnSm}`} onClick={handleUpdate}>保存</button>
                  <button className={`${btnOutline} ${btnSm}`} onClick={() => { setEditingId(null); setError("") }}>取消</button>
                </>
              ) : (
                <>
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sketch-sm border-[1.5px] border-line bg-paper-deep text-[15px] font-semibold text-primary shadow-[1px_2px_0_var(--line-soft)]"
                    aria-hidden="true"
                  >
                    #
                  </span>
                  <div className="flex-1">
                    <div className="font-display text-[15.5px] text-ink">{tag.name}</div>
                    <div className="text-[13px] tabular-nums text-ink-faint">{countByTag.get(tag.id) || 0} 个技巧</div>
                  </div>
                  <div className="flex gap-1.5 opacity-50 transition-opacity duration-200 group-hover:opacity-100 max-md:opacity-100">
                    <button className={`${btnOutline} ${btnSm}`} onClick={() => startEdit(tag)}>编辑</button>
                    <button
                      className={`${btnOutline} ${btnSm} disabled:cursor-not-allowed disabled:opacity-40`}
                      aria-label={"合并标签 " + tag.name}
                      title={tags.length < 2 ? "至少需要两个标签才能合并" : undefined}
                      disabled={tags.length < 2}
                      onClick={() => startMerge(tag)}
                    >
                      合并
                    </button>
                    <button className={`${btnDanger} ${btnSm}`} onClick={() => setDeleteId(tag.id)}>删除</button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>

        {deleteId && (
          <ConfirmDialog
            title="删除标签"
            message="删除后该标签会从所有技巧中移除，可在提示条中撤销。确定删除吗？"
            onConfirm={() => {
              const target = tags.find((tag) => tag.id === deleteId)
              if (deleteId === mergeSourceId) cancelMerge()
              if (deleteId === editingId) setEditingId(null)
              const snapshot = deleteTag(deleteId)
              setUndoSnapshot(snapshot)
              setNotice(
                target
                  ? `已删除标签「${target.name}」，已从相关技巧中移除`
                  : "已删除标签"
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
