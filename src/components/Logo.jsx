export default function Logo({ className = "h-7 w-7" }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      {/* 书签丝带：从手账底部探出 */}
      <path
        d="M22.6 29.4h5.2V37l-2.6-2.6L22.6 37Z"
        fill="var(--accent)"
        stroke="var(--ink)"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* 手账封面 */}
      <path
        d="M12.2 3.4h15.6c2.4 0 4.4 2 4.4 4.4v19.4c0 2.4-2 4.4-4.4 4.4H12.2c-2.4 0-4.4-2-4.4-4.4V7.8c0-2.4 2-4.4 4.4-4.4Z"
        fill="var(--primary)"
        stroke="var(--ink)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* 书脊压痕 */}
      <path
        d="M12.2 3.4c-2.4 0-4.4 2-4.4 4.4v19.4c0 2.4 2 4.4 4.4 4.4Z"
        fill="var(--ink)"
        fillOpacity="0.2"
      />
      {/* 书脊缝线 */}
      <path
        d="M12.2 9.2v16.8"
        fill="none"
        stroke="var(--on-primary)"
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeDasharray="1.4 2.6"
        opacity="0.55"
      />
      {/* 嫩芽：茎 */}
      <path
        d="M21.4 25.8V17.4"
        fill="none"
        stroke="var(--on-primary)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* 嫩芽：叶片 */}
      <path
        d="M21.4 17.8Q20.8 12.2 14.6 10.4Q16 15.8 21.4 17.8Z"
        fill="var(--on-primary)"
      />
      <path
        d="M21.4 17.8Q22 12.2 28.2 10.4Q26.8 15.8 21.4 17.8Z"
        fill="var(--on-primary)"
      />
    </svg>
  )
}
