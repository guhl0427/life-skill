import { useEffect, useId, useRef } from "react"
import { btnDanger, btnOutline } from "./ui"

export default function ConfirmDialog({
  title,
  message,
  confirmText = "确认删除",
  secondaryText,
  onSecondary,
  onConfirm,
  onCancel,
}) {
  const titleId = useId()
  const descId = useId()
  const boxRef = useRef(null)
  const cancelRef = useRef(null)
  const confirmRef = useRef(null)

  useEffect(() => {
    const previouslyFocused = document.activeElement
    // 默认聚焦“取消”，避免误按回车直接执行删除
    cancelRef.current?.focus()

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault()
        onCancel()
        return
      }
      if (e.key !== "Tab" || !boxRef.current) return
      const focusable = boxRef.current.querySelectorAll("button")
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("keydown", onKeyDown)
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus()
    }
  }, [onCancel])

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-[3px] animate-[fadeIn_0.2s_ease-out] dark:bg-black/65"
      onClick={onCancel}
    >
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="relative w-[90%] max-w-[400px] rotate-[-0.3deg] animate-[slideUp_0.3s_var(--spring)] rounded-sketch-lg border-[1.5px] border-line bg-card p-7 shadow-ink-hover"
        onClick={(e) => e.stopPropagation()}
      >
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 rounded-t-[17px] bg-accent/70" />
        <h3 id={titleId} className="mb-2 font-display text-[19px] text-ink">{title}</h3>
        <p id={descId} className="mb-6 text-sm leading-relaxed text-ink-soft">{message}</p>
        <div className="flex justify-end gap-2.5 max-md:flex-col-reverse">
          <button ref={cancelRef} className={`${btnOutline} max-md:w-full`} onClick={onCancel}>
            取消
          </button>
          {secondaryText && (
            <button className={`${btnOutline} max-md:w-full`} onClick={onSecondary}>
              {secondaryText}
            </button>
          )}
          <button ref={confirmRef} className={`${btnDanger} max-md:w-full`} onClick={onConfirm}>
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}
