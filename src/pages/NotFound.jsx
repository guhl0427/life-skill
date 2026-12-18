import { Link } from "react-router-dom"
import { btnPrimary } from "../components/ui"

export default function NotFound() {
  return (
    <div className="page-enter mx-auto max-w-[560px]">
      <div className="rounded-sketch-lg border-2 border-dashed border-line bg-card/60 px-5 py-16 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 -rotate-3 items-center justify-center rounded-full border-2 border-dashed border-line bg-paper-deep text-4xl shadow-[2px_3px_0_var(--line-soft)]">🧭</div>
        <p className="mb-1 font-hand text-[18px] font-semibold uppercase tracking-[0.16em] text-primary">Lost Page</p>
        <h3 className="mb-2 font-display text-xl text-ink">页面不存在</h3>
        <p className="mx-auto mb-5 max-w-[32ch] text-sm leading-relaxed text-ink-soft">
          这页手账好像被风吹走了，回到首页继续翻翻吧。
        </p>
        <Link to="/" className={btnPrimary}>返回首页</Link>
      </div>
    </div>
  )
}
