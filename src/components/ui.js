const base =
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-sketch border-[1.5px] px-5 py-2 text-sm font-medium leading-tight transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50 disabled:translate-x-0 disabled:translate-y-0 disabled:shadow-none"

export const btnPrimary = `${base} border-primary-hover bg-primary text-on-primary shadow-[2px_2px_0_var(--line-soft)] hover:-translate-x-px hover:-translate-y-0.5 hover:bg-primary-hover hover:shadow-[3px_4px_0_var(--line)] active:translate-x-0 active:translate-y-0 active:shadow-none`

export const btnOutline = `${base} border-line bg-card text-ink shadow-[2px_2px_0_var(--line-soft)] hover:-translate-x-px hover:-translate-y-0.5 hover:border-primary hover:text-primary hover:shadow-[3px_4px_0_var(--line-soft)] active:translate-x-0 active:translate-y-0 active:shadow-none`

export const btnDanger = `${base} border-danger-hover bg-danger text-on-danger shadow-[2px_2px_0_var(--line-soft)] hover:-translate-x-px hover:-translate-y-0.5 hover:bg-danger-hover hover:shadow-[3px_4px_0_var(--line-soft)] active:translate-x-0 active:translate-y-0 active:shadow-none`

export const btnGhost = `${base} border-transparent bg-transparent text-ink-soft hover:bg-primary-light hover:text-ink`

export const btnSm = "px-3.5 py-1.5 text-[13px]"

export const field =
  "w-full rounded-sketch border-[1.5px] border-line bg-card px-4 py-2.5 text-[15px] text-ink shadow-[inset_0_1px_2px_rgba(58,47,30,0.05)] transition-all duration-200 placeholder:text-ink-faint focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-light)] focus:outline-none max-[480px]:text-sm"

export const label = "mb-2 block font-display text-[15px] tracking-wide text-ink"

export const pageTitle =
  "font-display text-[30px] leading-tight tracking-[0.03em] text-ink max-[480px]:text-[24px]"

export const pageEyebrow =
  "mb-2 font-hand text-[19px] font-semibold uppercase leading-none tracking-[0.16em] text-primary"

export const pageSubtitle = "mt-2 text-sm leading-relaxed text-ink-soft"
