import { useParams, useNavigate, Link } from "react-router-dom"
import { useApp } from "../context/useApp"
import TipForm from "../components/TipForm"
import { remapStepProgress } from "../utils/stepProgress"
import { btnPrimary, pageTitle, pageEyebrow, pageSubtitle } from "../components/ui"

function goBack(navigate, fallback) {
  if (window.history.length > 1) {
    navigate(-1)
  } else {
    navigate(fallback)
  }
}

export default function EditTip() {
  const { id } = useParams()
  const { getTip, updateTip } = useApp()
  const navigate = useNavigate()
  const tip = getTip(id)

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

  return (
    <div className="page-enter">
      <div className="mb-6">
        <p className={pageEyebrow}>Edit Entry</p>
        <h1 className={pageTitle}>
          <span className="hand-underline">编辑技巧</span>
        </h1>
        <p className={pageSubtitle}>给这条小技巧润润色，让它更好用。</p>
      </div>
      <div className="mx-auto max-w-[720px]">
        <TipForm
          key={tip.id}
          initial={tip}
          onSubmit={(data) => {
            remapStepProgress(tip.id, tip.steps || [], data.steps)
            updateTip(id, data)
            goBack(navigate, "/")
          }}
          onCancel={() => goBack(navigate, "/")}
        />
      </div>
    </div>
  )
}
