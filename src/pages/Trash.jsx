import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { useApp } from "../context/useApp"
import ConfirmDialog from "../components/ConfirmDialog"
import { formatDateTime } from "../utils/format"
import { btnOutline, btnDanger, btnSm, btnPrimary, pageTitle, pageEyebrow, pageSubtitle } from "../components/ui"

export default function Trash() {
  const { tips, restoreTip, restoreAllTips, purgeTip, emptyTrash } = useApp()
  const [purgeId, setPurgeId] = useState(null)
  const [confirmEmpty, setConfirmEmpty] = useState(false)

  const trashed = useMemo(
    () => tips.filter((t) => t.deletedAt).sort((a, b) => b.deletedAt - a.deletedAt),
    [tips]
  )

  return (
    <div className="page-enter">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={pageEyebrow}>Recycle Bin</p>
          <h1 className={pageTitle}><span className="hand-underline">回收站</span></h1>
          <p className={pageSubtitle}>误删的技巧会先在这里歇一歇，随时可以恢复。</p>
        </div>
        {trashed.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button className={`${btnOutline} ${btnSm}`} onClick={restoreAllTips}>
              全部恢复
            </button>
            <button className={`${btnDanger} ${btnSm}`} onClick={() => setConfirmEmpty(true)}>
              清空回收站
            </button>
          </div>
        )}
      </div>

      <div className="mx-auto max-w-[720px]">
        {trashed.length === 0 ? (
          <div className="rounded-sketch-lg border-2 border-dashed border-line bg-card/60 px-5 py-16 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 -rotate-3 items-center justify-center rounded-full border-2 border-dashed border-line bg-paper-deep text-3xl shadow-[2px_3px_0_var(--line-soft)]">🗑️</div>
            <h3 className="mb-2 font-display text-xl text-ink">回收站是空的</h3>
            <p className="mx-auto mb-5 max-w-[34ch] text-sm leading-relaxed text-ink-soft">
              这里空空如也，说明手账里的技巧都还安好。
            </p>
            <Link to="/" className={btnPrimary}>回到首页</Link>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {trashed.map((tip) => (
              <div
                key={tip.id}
                className="rounded-sketch border-[1.5px] border-dashed border-line bg-card/70 p-4 transition-colors duration-200 hover:border-line hover:bg-card"
              >
                <div className="mb-1 font-display text-[15.5px] text-ink">{tip.title}</div>
                <p className="mb-3 line-clamp-2 text-sm leading-relaxed text-ink-soft">{tip.content}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs tabular-nums text-ink-faint">
                    删除于 {formatDateTime(tip.deletedAt)}
                  </span>
                  <div className="ml-auto flex gap-2">
                    <button className={`${btnOutline} ${btnSm}`} onClick={() => restoreTip(tip.id)}>
                      恢复
                    </button>
                    <button className={`${btnDanger} ${btnSm}`} onClick={() => setPurgeId(tip.id)}>
                      永久删除
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {purgeId && (
          <ConfirmDialog
            title="永久删除"
            message="这条技巧将被永久删除，无法恢复。"
            onConfirm={() => { purgeTip(purgeId); setPurgeId(null) }}
            onCancel={() => setPurgeId(null)}
          />
        )}

        {confirmEmpty && (
          <ConfirmDialog
            title="清空回收站"
            message={`将永久删除 ${trashed.length} 条技巧，无法恢复。`}
            confirmText="清空"
            onConfirm={() => { emptyTrash(); setConfirmEmpty(false) }}
            onCancel={() => setConfirmEmpty(false)}
          />
        )}
      </div>
    </div>
  )
}
