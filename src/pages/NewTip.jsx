import { useNavigate } from "react-router-dom"
import { useApp } from "../context/useApp"
import TipForm from "../components/TipForm"
import { pageTitle, pageEyebrow, pageSubtitle } from "../components/ui"

export default function NewTip() {
  const { addTip } = useApp()
  const navigate = useNavigate()

  return (
    <div className="page-enter">
      <div className="mb-6">
        <p className={pageEyebrow}>New Entry</p>
        <h1 className={pageTitle}>
          <span className="hand-underline">新建技巧</span>
        </h1>
        <p className={pageSubtitle}>把刚刚想到的小妙招记下来，别让它溜走。</p>
      </div>
      <div className="mx-auto max-w-[720px]">
        <TipForm
          onSubmit={(data) => {
            addTip(data)
            navigate("/")
          }}
          onCancel={() => navigate("/")}
        />
      </div>
    </div>
  )
}
