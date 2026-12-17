"use client"

import { useRef, useState } from "react"
import { Camera, ChevronRight, ImageIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { saveBoard, shrinkPhoto, useBoardUrl } from "@/lib/cast-board"
import { deleteDraft, startBoardDraft, type StoreState } from "@/lib/record-store"
import { pairLabel, type Performance } from "@/lib/schedule"

/** 저장된 캐스팅보드 사진. 누르면 잘리지 않은 원본 비율로 펼친다. */
export function BoardImage({ id, className = "h-40", thumb }: { id: string; className?: string; thumb?: boolean }) {
  const url = useBoardUrl(id)
  const [full, setFull] = useState(false)
  if (url === null) return null
  // 다른 버튼 안에 넣는 작은 썸네일은 버튼을 겹치지 않게 그냥 이미지로.
  if (thumb) {
    return (
      <div className={`overflow-hidden rounded-lg bg-muted ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- 기기에 저장된 blob 주소 */}
        {url && <img src={url} alt="" className="size-full object-cover" />}
      </div>
    )
  }
  return (
    <button
      type="button"
      onClick={() => setFull((v) => !v)}
      aria-label={full ? "캐스팅보드 사진 접기" : "캐스팅보드 사진 크게 보기"}
      className={`block w-full overflow-hidden rounded-xl bg-muted ${full ? "" : className}`}
    >
      {url && (
        // eslint-disable-next-line @next/next/no-img-element -- 기기에 저장된 blob 주소라 next/image를 쓸 수 없다
        <img src={url} alt="캐스팅보드 사진" className={`w-full ${full ? "h-auto" : "h-full object-cover"}`} />
      )}
    </button>
  )
}

/**
 * 공연 상세(오늘 회차가 있을 때): 극장에서 캐스팅보드를 찍으면 그 회차로 관극일기를 미리 시작해 둔다.
 * 이미 찍었으면 사진과 함께 이어 쓰기로 바로 간다.
 */
export function CastBoardCard({
  showId,
  performance,
  store,
  onOpenDraft,
}: {
  showId: string
  performance: Performance
  store: StoreState
  onOpenDraft: (draftId: string) => void
}) {
  const camera = useRef<HTMLInputElement>(null)
  // 카메라를 바로 여는 입력(capture)과, 앨범에서 이전에 찍은 사진을 고르는 입력을 따로 둔다.
  const album = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<{ blob: Blob; url: string } | null>(null)
  const [cast, setCast] = useState("")
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const scheduled = pairLabel(performance)

  // 이 회차로 캐스팅보드를 찍어 둔 임시저장 글(가장 최근 것)
  const existing = Object.entries(store.drafts)
    .filter(([id, d]) => id.startsWith(`${showId}~`) && d.board && d.performanceId === performance.id)
    .sort(([, a], [, b]) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))[0]?.[0]

  const pick = async (file: File | undefined) => {
    if (!file) return
    setError("")
    try {
      const blob = await shrinkPhoto(file)
      setPreview({ blob, url: URL.createObjectURL(blob) })
      setCast(scheduled)
      setEditing(false)
    } catch {
      setError("사진을 불러오지 못했어요. 다시 찍어 주세요.")
    }
  }
  const closePreview = () => {
    if (preview) URL.revokeObjectURL(preview.url)
    setPreview(null)
  }
  const confirm = async () => {
    if (!preview) return
    setBusy(true)
    const fixed = cast.trim() && cast.trim() !== scheduled ? cast.trim() : undefined
    const id = startBoardDraft(showId, performance.id, fixed)
    try {
      await saveBoard(id, preview.blob)
      closePreview()
    } catch {
      deleteDraft(id)
      setError("사진을 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.")
    }
    setBusy(false)
  }

  return (
    <>
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          pick(e.target.files?.[0])
          e.target.value = ""
        }}
      />
      <input
        ref={album}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          pick(e.target.files?.[0])
          e.target.value = ""
        }}
      />
      {existing ? (
        <button
          type="button"
          onClick={() => onOpenDraft(existing)}
          className="flex items-center gap-3 rounded-xl bg-background p-2.5 text-left shadow-[0_0_0_1px_var(--border)]"
        >
          <div className="w-14 shrink-0">
            <BoardImage id={existing} className="h-14" thumb />
          </div>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="font-semibold">오늘 관극일기를 시작해 뒀어요</span>
            <span className="text-sm text-muted-foreground">공연이 끝나면 이어서 써 보세요</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" strokeWidth={2} aria-hidden />
        </button>
      ) : (
        <div className="flex flex-col gap-1.5">
          <p className="px-0.5 text-sm text-muted-foreground">캐스팅보드를 올리면 오늘 관극일기가 시작돼요</p>
          <div className="flex gap-2">
            <Button variant="secondary" size="md" className="flex-1" onClick={() => camera.current?.click()}>
              <Camera data-icon="inline-start" strokeWidth={2} aria-hidden />
              찍기
            </Button>
            <Button variant="secondary" size="md" className="flex-1" onClick={() => album.current?.click()}>
              <ImageIcon data-icon="inline-start" strokeWidth={2} aria-hidden />
              앨범에서 고르기
            </Button>
          </div>
          {error && <p className="px-1 text-sm text-destructive">{error}</p>}
        </div>
      )}

      <Sheet open={!!preview} onOpenChange={(open) => !open && closePreview()}>
        <SheetContent side="bottom" className="max-h-[90dvh] gap-0 break-keep">
          <SheetHeader className="pr-12">
            <SheetTitle className="text-lg font-semibold">오늘의 캐스팅보드</SheetTitle>
            <SheetDescription>이 사진으로 오늘 관극일기를 시작해 둘게요. 공연이 끝나면 이어서 쓰면 돼요.</SheetDescription>
          </SheetHeader>
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-2">
            {preview && (
              // eslint-disable-next-line @next/next/no-img-element -- 방금 찍은 사진의 blob 주소
              <img src={preview.url} alt="방금 찍은 캐스팅보드" className="max-h-[40dvh] w-full rounded-xl bg-muted object-contain" />
            )}
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold">오늘 캐스트</span>
              {editing ? (
                <Input value={cast} onChange={(e) => setCast(e.target.value)} aria-label="오늘 캐스트" autoFocus />
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 text-sm text-muted-foreground">{cast}</span>
                  <button type="button" onClick={() => setEditing(true)} className="shrink-0 text-sm font-medium text-primary">
                    보드와 달라요
                  </button>
                </div>
              )}
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>
          <SheetFooter className="flex-row gap-2 border-t border-border">
            <Button size="md" variant="outline" className="flex-1" onClick={() => album.current?.click()}>
              다른 사진
            </Button>
            <Button size="md" className="flex-[2]" disabled={busy} onClick={confirm}>
              관극일기 시작하기
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  )
}
