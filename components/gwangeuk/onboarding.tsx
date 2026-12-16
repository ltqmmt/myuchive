"use client"

import { useEffect, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { Bookmark, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"

const KEY = "myuchive:onboarded"

/** 처음 들어온 사용자에게만 작성법 안내를 띄운다. 다시 보기는 마이페이지에서. */
export function useOnboarding() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    let seen = true
    try {
      seen = localStorage.getItem(KEY) === "1"
    } catch {}
    // 서버 렌더링과 맞추기 위해 마운트 뒤에 브라우저 저장값을 읽는다.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!seen) setOpen(true)
  }, [])
  const close = () => {
    setOpen(false)
    try {
      localStorage.setItem(KEY, "1")
    } catch {}
  }
  return { open, show: () => setOpen(true), close }
}

/* ───── 단계별 작은 예시 화면. 실제 화면과 같은 모양을 단순하게 줄여 보여 준다. ───── */

function BookmarkDemo() {
  const reduce = useReducedMotion()
  return (
    <div className="flex w-full max-w-72 flex-col gap-2 rounded-2xl bg-background p-4 shadow-[0_0_0_1px_var(--border)]">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">뮤덕123</span>
        <motion.span
          initial={{ scale: 1 }}
          animate={reduce ? undefined : { scale: [1, 1, 1.35, 1] }}
          transition={{ duration: 1.4, times: [0, 0.45, 0.6, 1], repeat: Infinity, repeatDelay: 0.8 }}
          className="text-primary"
        >
          <Bookmark className="size-5" fill="currentColor" strokeWidth={2} aria-hidden />
        </motion.span>
      </div>
      <p className="text-sm leading-relaxed text-muted-foreground">2막 첫 넘버에서 조명이 한 번에 꺼지는 순간, 객석 전체가 숨을 멈췄어요.</p>
    </div>
  )
}

function PointDemo() {
  const reduce = useReducedMotion()
  const words = ["조명", "고음", "2막 엔딩", "커튼콜", "앙상블", "무대 전환", "듀엣"]
  return (
    <div className="flex w-full max-w-72 flex-wrap justify-center gap-2">
      {words.map((w, i) => (
        <motion.span
          key={w}
          animate={reduce ? undefined : { y: [0, -4, 0] }}
          transition={{ duration: 2.4, delay: i * 0.25, repeat: Infinity, ease: "easeInOut" }}
          className={`rounded-full px-3 py-1.5 text-sm font-medium ${i % 3 === 0 ? "bg-primary/10 text-primary" : "bg-background shadow-[0_0_0_1px_var(--border)]"}`}
        >
          {w}
        </motion.span>
      ))}
    </div>
  )
}

function ClueDemo() {
  const full = "조명이 꺼졌을 때 나도 숨을 참았다."
  const reduce = useReducedMotion()
  const [n, setN] = useState(reduce ? full.length : 0)
  useEffect(() => {
    if (reduce) return
    const t = window.setInterval(() => setN((v) => (v >= full.length + 12 ? 0 : v + 1)), 110)
    return () => window.clearInterval(t)
  }, [reduce])
  const typed = full.slice(0, Math.min(n, full.length))
  return (
    <div className="relative w-full max-w-72 rounded-2xl bg-background p-4 text-sm leading-relaxed shadow-[0_0_0_1px_var(--border)]">
      {/* 북마크한 글은 연하게 깔려 있다가, 쓰기 시작하면 사라진다. */}
      <p className={`transition-opacity duration-300 ${typed ? "opacity-0" : "text-muted-foreground/50"}`}>
        2막 첫 넘버에서 조명이 한 번에 꺼지는 순간, 객석 전체가 숨을 멈췄어요.
      </p>
      <p className="absolute inset-4">
        {typed}
        <span className="ml-px inline-block h-4 w-px translate-y-0.5 animate-pulse bg-foreground" aria-hidden />
      </p>
    </div>
  )
}

function AddDemo() {
  return (
    <div className="flex w-full max-w-72 flex-col gap-2">
      <div className="rounded-2xl bg-background p-4 text-sm leading-relaxed shadow-[0_0_0_1px_var(--border)]">
        커튼콜 때 배우가 객석에 손을 흔들어 줬다.
      </div>
      <div className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-secondary text-sm font-medium text-secondary-foreground">
        <Plus className="size-4" strokeWidth={2} aria-hidden />
        감상 하나 더 쓰기
      </div>
    </div>
  )
}

const STEPS = [
  {
    eyebrow: "관람 전",
    title: "마음에 드는 후기를 북마크해요",
    body: "다른 관객의 후기 중 기억해 두고 싶은 장면이 있으면 북마크하세요. 나중에 관극일기를 쓰기 전 기억할 수 있는 힌트가 돼요.",
    demo: BookmarkDemo,
  },
  {
    eyebrow: "관람 전",
    title: "관극 포인트를 확인해요",
    body: "공연 상세에서 관객들이 많이 이야기한 장면과 키워드를 미리 보고, 어디에 집중할지 정해 보세요.",
    demo: PointDemo,
  },
  {
    eyebrow: "관람 후",
    title: "북마크한 글 위에 내 감상을 써요",
    body: "관극일기를 열면 북마크한 후기가 연하게 깔려 있어요. 읽고 떠오르는 대로 쓰기 시작하면 사라져요.",
    demo: ClueDemo,
  },
  {
    eyebrow: "관람 후",
    title: "떠오르는 건 직접 더 추가해요",
    body: "힌트에 없던 장면이나 그날의 기분은 '감상 하나 더 쓰기'로 얼마든지 남길 수 있어요.",
    demo: AddDemo,
  },
]

export function Onboarding({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0)
  const reduce = useReducedMotion()
  const last = step === STEPS.length - 1
  const { eyebrow, title, body, demo: Demo } = STEPS[step]
  return (
    <div role="dialog" aria-modal="true" aria-label="관극일기 작성법" className="fixed inset-0 z-[60] flex flex-col bg-background break-keep">
      <div className="flex h-14 shrink-0 items-center justify-end px-4">
        {!last && (
          <button type="button" onClick={onClose} className="px-2 py-1 text-sm font-medium text-muted-foreground">
            건너뛰기
          </button>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-8 px-6">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: -24 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="flex w-full flex-col items-center gap-8"
          >
            <div className="flex h-48 w-full max-w-80 items-center justify-center rounded-3xl bg-muted/60 p-4">
              <Demo />
            </div>
            <div className="flex flex-col items-center gap-2 text-center">
              <span className="text-sm font-semibold text-primary">
                {eyebrow} · {step + 1}/{STEPS.length}
              </span>
              <h2 className="text-xl font-bold">{title}</h2>
              <p className="max-w-80 leading-relaxed text-muted-foreground">{body}</p>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="flex shrink-0 flex-col items-center gap-4 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="flex gap-2" aria-hidden>
          {STEPS.map((_, i) => (
            <span key={i} className={`h-2 rounded-full transition-all ${i === step ? "w-5 bg-foreground" : "w-2 bg-muted-foreground/30"}`} />
          ))}
        </div>
        <div className="flex w-full gap-2">
          {step > 0 && (
            <Button size="md" variant="outline" className="flex-1" onClick={() => setStep(step - 1)}>
              이전
            </Button>
          )}
          <Button size="md" className="flex-[2]" onClick={() => (last ? onClose() : setStep(step + 1))}>
            {last ? "시작하기" : "다음"}
          </Button>
        </div>
      </div>
    </div>
  )
}
