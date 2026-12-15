"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import type { RealtimeChannel } from "@supabase/supabase-js"
import { getSupabase } from "@/lib/supabase/client"

export const CHEERS = [
  { id: "nervous", emoji: "🫣", label: "떨려요" },
  { id: "excited", emoji: "🤩", label: "기대돼요" },
  { id: "love", emoji: "💗", label: "사랑해요" },
] as const

export type CheerId = (typeof CHEERS)[number]["id"]
type Counts = Record<CheerId, number>

const ZERO: Counts = { nervous: 0, excited: 0, love: 0 }
/** 연타를 이 간격으로 묶어서 보낸다. 너무 길면 다른 사람 화면에 늦게 뜨고, 짧으면 요청이 많아진다. */
const FLUSH_MS = 700

/**
 * 한 회차의 공연 직전 응원.
 * - 누적 숫자: cheer_counts 테이블(없으면 0부터 시작하고 이 화면에서 본 반응만 센다)
 * - 다른 사람 반응: Realtime Broadcast로 바로 받는다
 * - 함께 보는 사람 수: Realtime Presence
 */
export function useCheers(perfKey: string, onRemote: (id: CheerId, n: number) => void) {
  const [counts, setCounts] = useState<Counts>(ZERO)
  const [viewers, setViewers] = useState(1)
  const pending = useRef<Counts>({ ...ZERO })
  const channelRef = useRef<RealtimeChannel | null>(null)
  const remoteRef = useRef(onRemote)
  useEffect(() => {
    remoteRef.current = onRemote
  })

  useEffect(() => {
    const supabase = getSupabase()
    let alive = true
    pending.current = { ...ZERO }

    supabase
      .from("cheer_counts")
      .select("emoji, count")
      .eq("perf_key", perfKey)
      .then(({ data }) => {
        if (!alive) return
        const base = { ...ZERO }
        for (const row of data ?? []) if (row.emoji in base) base[row.emoji as CheerId] = Number(row.count)
        // 불러오는 사이에 누른 것·받은 것은 이미 counts에 들어가 있으니 더해 준다.
        setCounts((now) => ({
          nervous: base.nervous + now.nervous,
          excited: base.excited + now.excited,
          love: base.love + now.love,
        }))
      })

    const me = Math.random().toString(36).slice(2)
    const channel = supabase.channel(`cheers:${perfKey}`, { config: { presence: { key: me } } })
    channel
      .on("broadcast", { event: "cheer" }, ({ payload }) => {
        const id = payload?.id as CheerId
        const n = Math.min(50, Math.max(1, Number(payload?.n) || 1))
        if (!(id in ZERO)) return
        setCounts((c) => ({ ...c, [id]: c[id] + n }))
        remoteRef.current(id, n)
      })
      .on("presence", { event: "sync" }, () => {
        setViewers(Math.max(1, Object.keys(channel.presenceState()).length))
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") channel.track({ at: Date.now() })
      })
    channelRef.current = channel

    const flush = () => {
      for (const { id } of CHEERS) {
        const n = pending.current[id]
        if (!n) continue
        pending.current[id] = 0
        channel.send({ type: "broadcast", event: "cheer", payload: { id, n } })
        supabase.rpc("add_cheers", { p_key: perfKey, p_emoji: id, p_n: n }).then(() => {})
      }
    }
    const timer = window.setInterval(flush, FLUSH_MS)

    return () => {
      alive = false
      window.clearInterval(timer)
      flush()
      channelRef.current = null
      supabase.removeChannel(channel)
      setCounts(ZERO)
      setViewers(1)
    }
  }, [perfKey])

  const tap = useCallback((id: CheerId) => {
    pending.current[id] = Math.min(50, pending.current[id] + 1)
    setCounts((c) => ({ ...c, [id]: c[id] + 1 }))
  }, [])

  return { counts, viewers, tap }
}
