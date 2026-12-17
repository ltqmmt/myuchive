"use client"

import { useCallback, useRef, useState, type ReactNode } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import NumberFlow from "@number-flow/react"
import { CHEERS, useCheers, type CheerId } from "@/lib/cheers"
import { formatPerformance, pairShort, type Performance } from "@/lib/schedule"

type Float = { key: number; emoji: string; x: number; drift: number; mine: boolean }

/** 한 번에 떠 있는 이모지 수 상한. 연타·많은 사람이 몰려도 화면이 버벅이지 않게. */
const MAX_FLOATS = 36

/**
 * 공연 직전 응원 바. 인스타그램 라이브 반응처럼 누를 때마다 이모지가 떠오르고,
 * 같은 회차를 기다리는 다른 사람의 반응도 실시간으로 떠오르며 숫자가 올라간다.
 */
export function CheerBar({ performance, children }: { performance: Performance; children?: ReactNode }) {
  const reduce = useReducedMotion()
  const [floats, setFloats] = useState<Float[]>([])
  const seq = useRef(0)

  const spawn = useCallback(
    (id: CheerId, mine: boolean, delay = 0) => {
      if (reduce) return
      const index = CHEERS.findIndex((c) => c.id === id)
      // 내 반응은 누른 버튼 위에서, 다른 사람 반응은 가로 아무 데서나 올라온다.
      const x = mine ? (index + 0.5) / CHEERS.length + (Math.random() - 0.5) * 0.12 : 0.08 + Math.random() * 0.84
      const add = () =>
        setFloats((list) => [
          ...list.slice(-(MAX_FLOATS - 1)),
          { key: ++seq.current, emoji: CHEERS[index].emoji, x, drift: (Math.random() - 0.5) * 36, mine },
        ])
      if (delay) window.setTimeout(add, delay)
      else add()
    },
    [reduce],
  )

  const onRemote = useCallback(
    (id: CheerId, n: number) => {
      // 묶여서 온 반응은 한꺼번에 터지지 않게 조금씩 시차를 두고 띄운다(최대 6개).
      for (let i = 0; i < Math.min(n, 6); i++) spawn(id, false, i * 110)
    },
    [spawn],
  )

  const { counts, viewers, tap } = useCheers(`${performance.showId}:${performance.id}`, onRemote)

  return (
    <section aria-labelledby="cheer-title" className="relative flex flex-col gap-3 rounded-2xl bg-muted/60 px-4 pt-3.5 pb-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="cheer-title" className="font-semibold">
            오늘 {performance.time} 공연
          </h2>
          <p className="truncate text-sm text-muted-foreground">
            {pairShort(performance) || formatPerformance(performance)}
          </p>
        </div>
        <p className="flex shrink-0 items-center gap-1.5 pt-0.5 text-sm text-muted-foreground tabular-nums">
          <span className="relative flex size-2" aria-hidden>
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-500/60" />
            <span className="relative inline-flex size-2 rounded-full bg-red-500" />
          </span>
          {viewers.toLocaleString()}명 함께 기다리는 중
        </p>
      </div>

      <div className="relative">
        {/* 떠오르는 이모지 층. 버튼 위에서 시작해 카드 위쪽 바깥까지 올라가며 사라진다. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-full z-10 h-40" aria-hidden>
          <AnimatePresence>
            {floats.map((f) => (
              <motion.span
                key={f.key}
                className="absolute bottom-0 select-none"
                style={{ left: `${f.x * 100}%`, fontSize: f.mine ? 28 : 22 }}
                initial={{ y: 0, x: "-50%", opacity: 0, scale: 0.4 }}
                animate={{
                  y: -150,
                  x: ["-50%", `calc(-50% + ${f.drift}px)`, `calc(-50% + ${-f.drift / 2}px)`],
                  opacity: [0, 1, 1, 0],
                  scale: [0.4, 1.15, 1, 0.9],
                }}
                transition={{ duration: 1.6, ease: "easeOut" }}
                onAnimationComplete={() => setFloats((list) => list.filter((x) => x.key !== f.key))}
              >
                {f.emoji}
              </motion.span>
            ))}
          </AnimatePresence>
        </div>
      <div className="grid grid-cols-3 gap-2">
        {CHEERS.map((c) => (
          <motion.button
            key={c.id}
            type="button"
            whileTap={reduce ? undefined : { scale: 0.92 }}
            transition={{ type: "spring", stiffness: 600, damping: 20 }}
            onClick={() => {
              tap(c.id)
              spawn(c.id, true)
              navigator.vibrate?.(8)
            }}
            aria-label={`${c.label} 누르기, 지금 ${counts[c.id].toLocaleString()}번`}
            className="flex touch-manipulation flex-col items-center gap-0.5 rounded-xl bg-background py-2 shadow-[0_0_0_1px_var(--border)] select-none"
          >
            <span className="text-2xl leading-8" aria-hidden>
              {c.emoji}
            </span>
            <span className="text-xs font-medium">{c.label}</span>
            <NumberFlow
              value={counts[c.id]}
              aria-hidden
              respectMotionPreference
              className="text-sm font-semibold tabular-nums [--number-flow-mask-height:0.15em]"
            />
          </motion.button>
        ))}
      </div>
      </div>
      {/* 오늘 공연에 붙는 다른 행동(캐스팅보드 올리기)을 같은 카드 아래쪽에 둔다. */}
      {children && <div className="border-t pt-3">{children}</div>}
    </section>
  )
}
