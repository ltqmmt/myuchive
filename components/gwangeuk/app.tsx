"use client"

import { ArrowRight, BadgeCheck, Bookmark, Headphones, Sparkles, UserPlus, UserCheck, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, CircleUser, Compass, Heart, LogOut, NotebookPen, PenLine, Plus, Star, Trash2, X } from "lucide-react"
import Link from "next/link"
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react"

import { signOut, useAuthUser } from "@/components/gwangeuk/auth"
import { ClueField, type Clue } from "@/components/gwangeuk/clue-field"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Calendar } from "@/components/ui/calendar"
import { CheerBar } from "@/components/gwangeuk/cheer-bar"
import { BoardImage, CastBoardCard } from "@/components/gwangeuk/cast-board"
import { Onboarding, useOnboarding } from "@/components/gwangeuk/onboarding"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import {
  MobileAppShell,
  MobileScreenHeading,
  MobileToolbarButton,
} from "@/components/ui/mobile-app-shell"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { SearchField } from "@/components/ui/search-field"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { SuccessMark } from "@/components/ui/success-mark"
import { Textarea } from "@/components/ui/textarea"
import { Toast } from "@/components/ui/toast"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  addCustomEntry,
  countChars,
  countRecordedNumbers,
  deleteRecord,
  discardEmptyDraft,
  draftHasContent,
  draftHasText,
  draftOf,
  draftsOfShow,
  groupRecordsBySeason,
  newDraftId,
  showIdOfDraft,
  removeCustomEntry,
  saveDraft,
  seasonOfRecord,
  seasonStats,
  setDraftPerformance,
  setDraftRating,
  setDraftText,
  startDraft,
  toggleBookmark,
  toggleFollow,
  toggleLike,
  updateCustomEntry,
  useRecordStore,
  type CustomEntry,
  type Draft,
  type SeasonStats,
  type StoreState,
} from "@/lib/record-store"
import {
  contextReviews,
  matchPct,
  myVector,
  recommendReviewers,
  reviewerOf,
  showVector,
  topDimensions,
  DIMENSIONS,
  type Vec,
} from "@/lib/taste"
import {
  findPerformance,
  formatPerformance,
  pairLabel,
  performanceForReview,
  rolesOf,
  performancesOf,
  performancesOn,
  toIso,
  RUN,
  type Performance,
} from "@/lib/schedule"
import {
  formatDate,
  getShow,
  groupByAct,
  numberName,
  shows,
  TODAY,
  WHOLE_SHOW,
  type AudienceReview,
  type Season,
  type Show,
  type ShowRecord,
  type Tone,
  withSeason,
  writeSections,
} from "@/lib/show-data"

type ShowSub = { name: "number"; showId: string; numberId: string } | { name: "review"; showId: string; reviewId: string; fromHome?: boolean }
type Sub = ShowSub | { name: "profile"; author: string } | { name: "bookmarks"; showId: string }

const NavCtx = createContext<{
  /** fromHome: 탐색 홈 캐러셀에서 열었을 때. 이때만 넘버 전체 후기로 가는 큰 제목을 보여 준다 */
  openReview: (showId: string, reviewId: string, opts?: { fromHome?: boolean }) => void
  openNumber: (showId: string, numberId: string) => void
  openProfile: (author: string) => void
  /** 한 공연에 북마크한 후기만 모아 보기 */
  openBookmarks: (showId: string) => void
  /** 관극일기 쓰기(임시저장 글이 있으면 고르게 한다) */
  openWrite: (showId: string) => void
  /** 특정 임시저장 글 바로 열기 */
  openDraft: (draftId: string) => void
  /** 내 기록 탭의 공연·시즌 묶음으로 이동 (key: "showId|seasonId") */
  openRecords: (groupKey?: string) => void
  onSaved: () => void
}>({ openReview: () => {}, openNumber: () => {}, openProfile: () => {}, openBookmarks: () => {}, openWrite: () => {}, openDraft: () => {}, openRecords: () => {}, onSaved: () => {} })

/** 내가 북마크한 후기와 내가 쓴 기록으로 만든 관극 성향. 글이 없으면 빈 값이다. */
const TasteCtx = createContext<Vec>([])

function useMyTaste(store: StoreState): Vec {
  return useMemo(() => {
    const bodies = shows.flatMap((sh) => sh.reviews.filter((r) => store.bookmarks.includes(r.id)).map((r) => r.body))
    const written = store.records.flatMap((r) => r.entries.map((e) => e.text))
    return myVector(bodies, written)
  }, [store.bookmarks, store.records])
}

type Tab = "explore" | "records" | "bookmarks"
type View =
  | { name: "tabs" }
  | { name: "write"; draftId: string }
  | { name: "result"; recordId: string; justSaved: boolean }

function bookmarkedFor(show: Show, numberId: string, bookmarks: string[]) {
  return bookmarks
    .map((id) => show.reviews.find((review) => review.id === id))
    .find((review): review is AudienceReview => review?.numberId === numberId)
}

function clueFor(show: Show, numberId: string, bookmarks: string[]): Clue | undefined {
  const saved = bookmarkedFor(show, numberId, bookmarks)
  return saved ? { kind: "bookmark", text: saved.body, author: saved.author } : undefined
}

/** 2026.11.10 ~ 2027.02.14 */
function formatPeriod(run: { start: string; end: string }) {
  const f = (iso: string) => iso.replaceAll("-", ".")
  return `${f(run.start)} ~ ${f(run.end)}`
}

function numberLabel(show: Show, numberId: string) {
  return writeSections(show).find((n) => n.id === numberId)?.name ?? "공연 전체"
}

/** 넘버(연극은 항목) 중 글을 쓴 개수 */
function filledNumbers(show: Show, draft: Draft) {
  return writeSections(show).filter(
    (n) => (draft.texts[n.id] ?? "").trim() || draft.custom.some((e) => e.numberId === n.id && e.text.trim()),
  ).length
}

/** 아이폰처럼 화면 왼쪽 끝에서 오른쪽으로 밀면 이전 화면으로 돌아간다.
 *  손가락을 따라 화면이 밀리고, 폭의 1/3 이상 밀거나 빠르게 튕기면 돌아가고 아니면 제자리로 돌아온다.
 *  onBack이 null인 화면(첫 화면, 쓰던 내용이 사라질 수 있는 기록 작성 화면)에서는 동작하지 않는다.
 *  사파리가 자체 뒤로가기 제스처로 먼저 이동하면(popstate) 이쪽 동작은 취소해 두 번 돌아가지 않게 한다. */
const EDGE = 24

function useEdgeSwipeBack(onBack: (() => void) | null) {
  const back = useRef(onBack)
  useEffect(() => {
    back.current = onBack
  })
  useEffect(() => {
    let g: { el: HTMLElement; x: number; y: number; t: number; dx: number; active: boolean } | null = null
    const reset = (el: HTMLElement, animate: boolean) => {
      el.style.transition = animate ? "transform 200ms ease-out" : ""
      el.style.transform = ""
      el.style.boxShadow = ""
      if (animate) window.setTimeout(() => (el.style.transition = ""), 220)
    }
    const onStart = (e: TouchEvent) => {
      g = null
      if (!back.current || e.touches.length !== 1) return
      const el = (e.target as Element | null)?.closest<HTMLElement>("[data-device-preview]")
      if (!el) return
      const p = e.touches[0]
      if (p.clientX - el.getBoundingClientRect().left > EDGE) return
      g = { el, x: p.clientX, y: p.clientY, t: e.timeStamp, dx: 0, active: false }
    }
    const onMove = (e: TouchEvent) => {
      if (!g) return
      const p = e.touches[0]
      const dx = p.clientX - g.x
      const dy = p.clientY - g.y
      if (!g.active) {
        // 세로 스크롤로 보이면 손을 뗀다.
        if (Math.abs(dy) > 10 && Math.abs(dy) > dx) return void (g = null)
        if (dx < 10) return
        g.active = true
        g.el.style.transition = ""
        g.el.style.boxShadow = "-8px 0 24px color-mix(in oklab, var(--foreground) 18%, transparent)"
      }
      e.preventDefault()
      g.dx = Math.max(0, dx)
      g.el.style.transform = `translateX(${g.dx}px)`
    }
    const onEnd = (e: TouchEvent) => {
      if (!g?.active) return void (g = null)
      const { el, dx, t } = g
      g = null
      const width = el.getBoundingClientRect().width
      const fast = dx > 40 && dx / Math.max(1, e.timeStamp - t) > 0.5
      if (dx < width / 3 && !fast) return reset(el, true)
      el.style.transition = "transform 180ms ease-out"
      el.style.transform = `translateX(${width}px)`
      window.setTimeout(() => {
        back.current?.()
        reset(el, false)
      }, 180)
    }
    const onPop = () => {
      if (!g) return
      if (g.active) reset(g.el, false)
      g = null
    }
    window.addEventListener("touchstart", onStart, { passive: true })
    window.addEventListener("touchmove", onMove, { passive: false })
    window.addEventListener("touchend", onEnd)
    window.addEventListener("touchcancel", onPop)
    window.addEventListener("popstate", onPop)
    return () => {
      window.removeEventListener("touchstart", onStart)
      window.removeEventListener("touchmove", onMove)
      window.removeEventListener("touchend", onEnd)
      window.removeEventListener("touchcancel", onPop)
      window.removeEventListener("popstate", onPop)
    }
  }, [])
}

export function GwangeukApp() {
  const store = useRecordStore()
  const [tab, setTab] = useState<Tab>("explore")
  const [exploreShowId, setExploreShowId] = useState<string | null>(null)
  // 탐색 홈 캐러셀에서 고른 후기. 공연 상세로 들어가 그 후기 위치를 보여 준다.
  const [focusReviewId, setFocusReviewId] = useState<string | null>(null)
  const [view, setView] = useState<View>({ name: "tabs" })
  const [stack, setStack] = useState<Sub[]>([])
  const [toast, setToast] = useState("")
  // 내 기록 탭에서 펼쳐 보여 줄 공연·시즌 묶음
  const [recordGroup, setRecordGroup] = useState<string | null>(null)
  const myTaste = useMyTaste(store)
  const onboarding = useOnboarding()
  const writeApi = useRef<WriteApi | null>(null)
  const scrollAnchor = useRef<HTMLDivElement>(null)
  // 탭 화면들은 앱 셸의 스크롤 영역 하나를 함께 쓴다. 화면(탭, 공연 상세)마다 위치를 따로 기억해
  // 탭을 오가거나 공연 상세에서 목록으로 돌아오면 보던 자리로, 공연 상세는 늘 맨 위에서 시작한다.
  const screenKey = tab === "explore" && exploreShowId ? `show:${exploreShowId}` : tab
  const hasSub = stack.length > 0
  const scrollMemory = useRef(new Map<string, number>())
  const currentScreen = useRef(screenKey)
  useLayoutEffect(() => {
    currentScreen.current = screenKey
    const box = scrollBoxOf(scrollAnchor.current)
    if (!box) return
    const saved = screenKey.startsWith("show:") ? 0 : (scrollMemory.current.get(screenKey) ?? 0)
    box.scrollTo({ top: saved, behavior: "instant" })
  }, [screenKey, hasSub])
  useEffect(() => {
    const box = scrollBoxOf(scrollAnchor.current)
    if (!box) return
    // 후기 상세가 떠서 숨겨진 동안 생기는 스크롤 값은 기록하지 않는다.
    const onScroll = () => box.clientHeight > 0 && scrollMemory.current.set(currentScreen.current, box.scrollTop)
    box.addEventListener("scroll", onScroll, { passive: true })
    return () => box.removeEventListener("scroll", onScroll)
  }, [view.name])
  useEffect(() => {
    const onPop = () => setStack((st) => st.slice(0, -1))
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [])
  const push = (sub: Sub) => {
    window.history.pushState(null, "")
    setStack((st) => [...st, sub])
  }
  const nav = {
    openReview: (showId: string, reviewId: string, opts?: { fromHome?: boolean }) =>
      push({ name: "review", showId, reviewId, fromHome: opts?.fromHome }),
    openNumber: (showId: string, numberId: string) => push({ name: "number", showId, numberId }),
    openProfile: (author: string) => push({ name: "profile", author }),
    openBookmarks: (showId: string) => push({ name: "bookmarks", showId }),
    openDraft: (draftId: string) => openDraft(draftId),
    openWrite: (showId: string) => {
      // 모아 보기 같은 하위 화면에서 왔으면 먼저 닫고 연다.
      if (stack.length > 0) {
        const depth = stack.length
        setStack([])
        window.history.go(-depth)
        window.setTimeout(() => openWrite(showId), 80)
      } else openWrite(showId)
    },
    openRecords: (groupKey?: string) => {
      setRecordGroup(groupKey ?? null)
      setTab("records")
      setView({ name: "tabs" })
    },
    // 관극일기 쓰는 중에는 북마크 아이콘이 채워지는 것으로 충분해 토스트를 띄우지 않는다.
    onSaved: () => view.name !== "write" && setToast("북마크함에 저장했어요"),
  }
  const sub = stack[stack.length - 1]

  // 관극일기 쓰기: 이 공연에 임시저장한 글이 있으면 고르게 하고, 없으면 바로 새 글
  const [draftPicker, setDraftPicker] = useState<string | null>(null)
  const openDraft = (draftId: string) => {
    setDraftPicker(null)
    setView({ name: "write", draftId })
  }
  const openWrite = (showId: string) =>
    draftsOfShow(store, showId).length > 0 ? setDraftPicker(showId) : openDraft(newDraftId(showId))
  const backToRecords = () => {
    setTab("records")
    setView({ name: "tabs" })
  }
  useEdgeSwipeBack(
    sub
      ? () => window.history.back()
      : view.name === "result"
        ? backToRecords
        : view.name === "tabs" && tab === "explore" && exploreShowId
          ? () => {
              setExploreShowId(null)
              setFocusReviewId(null)
            }
          : null,
  )

  if (view.name === "write") {
    // 기록 중에 넘버 후기 페이지로 갔다가 뒤로 오면, 쓰던 화면이 스크롤 위치 그대로 남아 있도록 숨겨 둔다.
    return (
      <NavCtx.Provider value={nav}>
        <TasteCtx.Provider value={myTaste}>
          <Toast message={toast} onDismiss={() => setToast("")} duration={3500} />
          {sub && (
            <SubScreen
              sub={sub}
              store={store}
              onWriteNumber={
                stack.length === 1 && sub.name === "number"
                  ? () => {
                      const numberId = sub.numberId
                      window.history.back()
                      // 기록 화면이 다시 보인 뒤에 열어야 스크롤과 포커스가 맞는다.
                      window.setTimeout(() => writeApi.current?.openNumber(numberId), 80)
                    }
                  : undefined
              }
            />
          )}
          <div hidden={!!sub}>
            <WriteScreen
              key={view.draftId}
              apiRef={writeApi}
              draftId={view.draftId}
              show={getShow(showIdOfDraft(view.draftId))}
              store={store}
              onClose={() => {
                discardEmptyDraft(view.draftId)
                setView({ name: "tabs" })
              }}
              onSaved={(recordId) => setView({ name: "result", recordId, justSaved: true })}
            />
          </div>
        </TasteCtx.Provider>
      </NavCtx.Provider>
    )
  }

  if (view.name === "result") {
    const record = store.records.find((r) => r.id === view.recordId)
    if (record) {
      return <ResultScreen record={record} records={store.records} justSaved={view.justSaved} onBack={backToRecords} onRotation={nav.openRecords} />
    }
  }

  const exploreShow = tab === "explore" && exploreShowId ? getShow(exploreShowId) : null

  return (
    <NavCtx.Provider value={nav}>
    <TasteCtx.Provider value={myTaste}>
    <Toast message={toast} onDismiss={() => setToast("")} duration={3500} />
    {onboarding.open && <Onboarding onClose={onboarding.close} />}
    {sub && <SubScreen sub={sub} store={store} />}
    <div hidden={!!sub}>
    <MobileAppShell
      title={exploreShow?.title}
      leading={
        exploreShow ? (
          <MobileToolbarButton
            aria-label="공연 목록"
            onClick={() => {
              setExploreShowId(null)
              setFocusReviewId(null)
            }}
          >
            <ChevronLeft strokeWidth={2} />
          </MobileToolbarButton>
        ) : undefined
      }
      // 공연 상세에서는 관극일기 쓰기를 오른쪽 아래 떠 있는 버튼으로 둔다. 어디까지 내려 봐도 바로 누를 수 있게.
      floatingAction={exploreShow ? <WriteFab onClick={() => openWrite(exploreShow.id)} /> : undefined}
      // 하단 탭바(GNB)는 각 탭의 첫 화면에서만. 공연 상세처럼 한 단계 들어간 화면에서는 숨긴다.
      navigation={exploreShow ? undefined : {
        "aria-label": "주요 메뉴",
        value: tab,
        onValueChange: (value) => {
          setRecordGroup(null)
          setTab(value as Tab)
          setFocusReviewId(null)
        },
        items: [
          { value: "explore", label: "탐색", icon: <Compass strokeWidth={2} /> },
          {
            value: "bookmarks",
            label: "북마크함",
            icon: <Bookmark strokeWidth={2} />,
            badge: store.bookmarks.length || undefined,
          },
          // 내 기록과 내 정보를 마이페이지 하나로 합쳤다.
          { value: "records", label: "마이페이지", icon: <CircleUser strokeWidth={2} /> },
        ],
      }}
    >
      <div ref={scrollAnchor} hidden />
      {tab === "explore" &&
        (exploreShow ? (
          <ShowDetailScreen
            key={exploreShow.id}
            show={exploreShow}
            focusReviewId={focusReviewId}
            store={store}
          />
        ) : (
          <ShowListScreen
            store={store}
            onOpen={setExploreShowId}
            onOpenReview={(showId, reviewId) => {
              setFocusReviewId(reviewId)
              setExploreShowId(showId)
            }}
            onRequestShow={() => setToast("공연 추가 요청은 곧 열려요")}
          />
        ))}
      {tab === "records" && (
        <RecordsScreen
          key={recordGroup ?? "all"}
          store={store}
          focusGroup={recordGroup}
          onExplore={() => setTab("explore")}
          onOpen={(recordId) => setView({ name: "result", recordId, justSaved: false })}
          onOpenDraft={openDraft}
          onTab={setTab}
          onGuide={onboarding.show}
        />
      )}
      {draftPicker && (
        <DraftPickerSheet
          show={getShow(draftPicker)}
          store={store}
          onClose={() => setDraftPicker(null)}
          onPick={openDraft}
          onNew={() => openDraft(newDraftId(draftPicker))}
        />
      )}
      {tab === "bookmarks" && (
        <BookmarksScreen
          store={store}
          onExplore={() => {
            setExploreShowId(null)
            setTab("explore")
          }}
        />
      )}
    </MobileAppShell>
    </div>
    </TasteCtx.Provider>
    </NavCtx.Provider>
  )
}

/* ───────────── 후기·넘버 상세 페이지 ───────────── */

function SubScreen({
  sub,
  store,
  onWriteNumber,
}: {
  sub: Sub
  store: StoreState
  /** 기록 화면에서 넘어왔을 때만 있다. 이 넘버 기록 칸으로 돌아간다 */
  onWriteNumber?: () => void
}) {
  if (sub.name === "profile") return <ProfileScreen key={sub.author} author={sub.author} store={store} />
  if (sub.name === "bookmarks") return <BookmarkCollectionScreen key={sub.showId} show={getShow(sub.showId)} store={store} />
  return <ShowSubScreen key={sub.name === "review" ? sub.reviewId : sub.numberId} sub={sub} store={store} onWriteNumber={onWriteNumber} />
}

function ShowSubScreen({
  sub,
  store,
  onWriteNumber,
}: {
  sub: ShowSub
  store: StoreState
  onWriteNumber?: () => void
}) {
  const nav = useContext(NavCtx)
  const show = getShow(sub.showId)
  const review = sub.name === "review" ? show.reviews.find((r) => r.id === sub.reviewId) : undefined
  const [focusId] = useState(review?.id)
  const thread = review ? threadOf(show, review) : []
  const isThread = thread.length > 1
  const number = show.numbers.find((n) => n.id === (review ? review.numberId : sub.name === "number" ? sub.numberId : ""))
  const list = number ? sortReviews(show.reviews.filter((r) => r.numberId === number.id), "likes", store) : []

  // 선택한 글이 화면 가운데 오도록 열고, 위아래로 앞뒤 글을 스크롤해서 본다.
  useEffect(() => {
    if (isThread && focusId) scrollToId(`thread-${focusId}`, { center: true, instant: true })
  }, [isThread, focusId])

  // 스레드에서는 후기를 남긴 넘버만 잇는다(빈 넘버는 보여 주지 않음).
  const rows = isThread ? show.numbers.filter((n) => thread.some((t) => t.numberId === n.id)) : number ? [number] : []

  return (
    <MobileAppShell
      title={sub.name === "review" ? "관극 후기" : "전체 후기"}
      bottomAction={
        onWriteNumber ? (
          <Button size="md" className="w-full" onClick={onWriteNumber}>
            <PenLine data-icon="inline-start" strokeWidth={2} aria-hidden />
            이 넘버 기록하러 가기
          </Button>
        ) : undefined
      }
      leading={
        <MobileToolbarButton aria-label="뒤로" onClick={() => window.history.back()}>
          <ChevronLeft strokeWidth={2} />
        </MobileToolbarButton>
      }
    >
      <div className="flex flex-col gap-4 pt-2 pb-6 break-keep">
        {review && sub.name === "review" && sub.fromHome && !isThread && (
          <div className="flex flex-col gap-1 px-1">
            <p className="text-muted-foreground">{show.title}</p>
            {number && (
              // 넘버 제목은 크게, '전체 후기'는 같은 줄 오른쪽의 작은 링크로.
              <div className="flex items-baseline gap-3">
                <h1 className="min-w-0 flex-1 truncate text-xl font-bold">{numberName(number)}</h1>
                <button
                  type="button"
                  onClick={() => nav.openNumber(show.id, number.id)}
                  className="flex shrink-0 items-center text-sm font-medium text-primary active:opacity-70"
                >
                  전체 후기
                  <ChevronRight className="size-4" strokeWidth={2} aria-hidden />
                </button>
              </div>
            )}
            {number?.titleEn && <p lang="en" className="text-sm text-muted-foreground">{number.titleEn}</p>}
          </div>
        )}
        {review && !isThread && <ReviewCard review={review} show={show} store={store} plain />}
        {sub.name === "number" && number && (
          <div className="flex flex-col gap-1 px-1">
            <p className="text-muted-foreground">{show.title}</p>
            <h1 className="text-xl font-semibold">{numberName(number)}</h1>
            {number.titleEn && <p lang="en" className="text-sm text-muted-foreground">{number.titleEn}</p>}
            <p className="text-sm leading-relaxed text-muted-foreground">{number.scene}</p>
          </div>
        )}
        {review && isThread && (
          // 한 사람의 관극 후기 스레드: 작성자는 맨 위에 한 번만, 아래로 넘버별 글이 이어진다.
          // 타임라인 점·선 대신 얇은 구분선만 두고, 처음 눌러 들어온 글은 옅은 배경으로만 짚어 준다.
          <div className="flex flex-col">
            <div className="flex items-center gap-3 px-1 pb-4">
              <button
                type="button"
                tabIndex={-1}
                aria-hidden
                onClick={() => nav.openProfile(review.author)}
                className="grid size-11 shrink-0 place-items-center rounded-full bg-muted text-base font-bold text-muted-foreground"
              >
                {review.author.slice(0, 1)}
              </button>
              <div className="flex min-w-0 flex-col">
                <button
                  type="button"
                  onClick={() => nav.openProfile(review.author)}
                  aria-label={`${review.author}님 프로필 보기`}
                  className="truncate text-left text-lg font-bold"
                >
                  {review.author}
                  <XAuthorCheck author={review.author} className="size-4" />
                </button>
                <span className="text-sm text-muted-foreground">
                  {show.title} · {review.watchedOn} 관람 · 넘버 {thread.length}개
                </span>
              </div>
            </div>
            <ol className="flex flex-col divide-y divide-border border-t border-border">
              {/* 한 넘버에 글이 여러 개일 수 있다. */}
              {rows.flatMap((n) => thread.filter((t) => t.numberId === n.id).map((r) => ({ n, r }))).map(({ n, r }) => {
                const current = r.id === focusId
                return (
                  <li
                    key={r.id}
                    id={`thread-${r.id}`}
                    className={`-mx-3 px-4 transition-colors ${current ? "rounded-2xl bg-muted/70" : ""}`}
                  >
                    <ReviewCard review={r} show={show} store={store} plain threadLabel={numberName(n)} />
                  </li>
                )
              })}
            </ol>
          </div>
        )}
        {sub.name === "number" && (
          <div className="flex flex-col">
            {list.map((r) => (
              <ReviewCard key={r.id} review={r} show={show} store={store} />
            ))}
          </div>
        )}
      </div>
    </MobileAppShell>
  )
}

/* ───────────── 관객 프로필 ───────────── */

/** 포스터 이미지가 아직 없어 공연마다 색과 제목으로 만든 임시 포스터 */
const POSTER_TONES = [
  "from-rose-900 to-rose-600",
  "from-indigo-950 to-indigo-600",
  "from-stone-900 to-amber-700",
  "from-emerald-950 to-emerald-600",
  "from-violet-950 to-fuchsia-700",
  "from-slate-900 to-sky-700",
]

function ShowPoster({ show }: { show: Show }) {
  if (show.poster) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- 정적 포스터 몇 장이라 최적화 파이프라인 없이 바로 쓴다
      <img
        src={show.poster}
        alt={`${show.title} 포스터`}
        loading="lazy"
        className="aspect-[2/3] w-full rounded-xl bg-muted object-cover"
      />
    )
  }
  const tone = POSTER_TONES[shows.findIndex((s) => s.id === show.id) % POSTER_TONES.length]
  return (
    <div
      className={`flex aspect-[2/3] flex-col justify-end overflow-hidden rounded-xl bg-gradient-to-b p-2.5 text-white ${tone}`}
      role="img"
      aria-label={`${show.title} 포스터`}
    >
      <span className="text-base leading-tight font-bold break-keep">{show.title}</span>
      <span className="mt-0.5 truncate text-[11px] opacity-80">{show.venue}</span>
    </div>
  )
}

function ProfileScreen({ author, store }: { author: string; store: StoreState }) {
  const my = useContext(TasteCtx)
  const reviewer = reviewerOf(author)
  const pct = reviewer ? matchPct(my, reviewer.vec) : null
  const following = store.follows.includes(author)
  // 관람일(MM.DD)이 최근인 글부터. 같은 날이면 원래 순서를 지킨다.
  const reviews = shows
    .flatMap((show) => show.reviews.filter((r) => r.author === author).map((review) => ({ show, review })))
    .sort((a, b) => b.review.watchedOn.localeCompare(a.review.watchedOn))
  const watched = shows.filter((show) => show.reviews.some((r) => r.author === author))

  return (
    <MobileAppShell
      title={author}
      leading={
        <MobileToolbarButton aria-label="뒤로" onClick={() => window.history.back()}>
          <ChevronLeft strokeWidth={2} />
        </MobileToolbarButton>
      }
    >
      <div className="flex flex-col gap-5 pt-2 pb-6 break-keep">
        <div className="flex items-center gap-3 px-1">
          <div className="grid size-16 shrink-0 place-items-center rounded-full bg-muted text-2xl font-bold text-muted-foreground" aria-hidden>
            {author.slice(0, 1)}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <h1 className="truncate text-xl font-bold">{author}<XAuthorCheck author={author} className="size-4" /></h1>
            <p className="text-sm text-muted-foreground">
              후기 {reviews.length}개 · 공연 {watched.length}편
            </p>
            {pct != null && <p className="text-sm font-semibold text-primary">나와 {pct}% 비슷해요</p>}
          </div>
          <Button
            variant={following ? "secondary" : "outline"}
            size="sm"
            aria-pressed={following}
            onClick={() => toggleFollow(author)}
          >
            {following ? "팔로잉" : "팔로우"}
          </Button>
        </div>

        <Tabs defaultValue="reviews">
          <TabsList sizing="fill">
            <TabsTrigger value="reviews">리뷰 {reviews.length}</TabsTrigger>
            <TabsTrigger value="shows">공연 {watched.length}</TabsTrigger>
          </TabsList>
          <TabsContent value="reviews" className="flex flex-col">
            {reviews.map(({ show, review }) => (
              <div key={review.id}>
                <p className="mt-3 px-1 text-sm font-semibold text-muted-foreground">
                  {show.title} · {numberLabel(show, review.numberId)}
                </p>
                <ReviewCard review={review} show={show} store={store} inProfile />
              </div>
            ))}
          </TabsContent>
          <TabsContent value="shows">
            <ul className="grid grid-cols-3 gap-2 pt-2">
              {watched.map((show) => (
                <li key={show.id} className="flex flex-col gap-1">
                  <ShowPoster show={show} />
                  <span className="truncate px-0.5 text-sm text-muted-foreground">
                    후기 {reviews.filter((r) => r.show.id === show.id).length}개
                  </span>
                </li>
              ))}
            </ul>
          </TabsContent>
        </Tabs>
      </div>
    </MobileAppShell>
  )
}

/* ───────────── 관극 성향 · 비슷한 관객 ───────────── */

function ReviewerRow({ author, pct, store }: { author: string; pct: number; store: StoreState }) {
  const reviewer = reviewerOf(author)
  const following = store.follows.includes(author)
  const dims = reviewer ? topDimensions(reviewer.vec, 2) : []
  const nav = useContext(NavCtx)
  return (
    <li className="flex items-center gap-3 py-3">
      {/* 아바타와 이름 영역 전체를 누르면 관객 프로필로 간다. 팔로우 버튼은 따로 동작한다. */}
      <button
        type="button"
        onClick={() => nav.openProfile(author)}
        aria-label={`${author}님 프로필 보기`}
        className="flex min-w-0 flex-1 items-center gap-3 text-left active:opacity-70"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-base font-bold text-muted-foreground" aria-hidden>
          {author.slice(0, 1)}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-bold">
            {author}<XAuthorCheck author={author} /> <span className="font-semibold text-primary">{pct}%</span>
          </span>
          <span className="truncate text-sm text-muted-foreground">
            {dims.map((d) => d.label).join(" · ")} · 후기 {reviewer?.reviewCount ?? 0}개
          </span>
        </span>
      </button>
      <Button
        variant={following ? "secondary" : "outline"}
        size="sm"
        aria-pressed={following}
        aria-label={following ? `${author} 팔로우 취소` : `${author} 팔로우`}
        onClick={() => toggleFollow(author)}
      >
        {following ? <UserCheck data-icon="inline-start" strokeWidth={2} aria-hidden /> : <UserPlus data-icon="inline-start" strokeWidth={2} aria-hidden />}
        {following ? "팔로잉" : "팔로우"}
      </Button>
    </li>
  )
}

/** 나와 성향이 비슷한 관객. 내 성향이 아직 없으면 북마크를 안내한다. */
function SimilarReviewers({ store, showId, title }: { store: StoreState; showId?: string; title: string }) {
  const my = useContext(TasteCtx)
  const list = recommendReviewers(my, { showId, limit: 3 })
  return (
    <section className="flex flex-col gap-1 px-1" aria-label={title}>
      <h2 className="text-xl font-bold">{title}</h2>
      {list.length === 0 ? (
        <p className="py-2 leading-relaxed text-muted-foreground">
          마음에 드는 후기를 북마크하면 성향이 비슷한 관객을 찾아 드려요.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {list.map(({ reviewer, pct }) => (
            <ReviewerRow key={reviewer.author} author={reviewer.author} pct={pct} store={store} />
          ))}
        </ul>
      )}
    </section>
  )
}

function TasteProfile() {
  const my = useContext(TasteCtx)
  const sum = my.reduce((a, b) => a + b, 0)
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-semibold">내 관극 성향</CardTitle>
        <CardDescription className="leading-relaxed">
          {sum === 0
            ? "북마크한 후기와 내가 쓴 기록이 쌓이면 어떤 순간을 좋아하는지 보여 드려요."
            : `북마크한 후기와 내 기록에서 ${topDimensions(my, 1)[0].label}에 가장 마음이 갔어요.`}
        </CardDescription>
      </CardHeader>
      {sum > 0 && (
        <CardContent className="flex flex-col gap-3">
          {DIMENSIONS.map((d, i) => (
            <div key={d.key} className="flex items-center gap-3">
              <span className="w-24 shrink-0 text-sm">{d.label}</span>
              <Progress value={(my[i] / sum) * 100} aria-label={`${d.label} ${Math.round((my[i] / sum) * 100)}%`} />
              <span className="w-10 shrink-0 text-right text-sm text-muted-foreground tabular-nums">
                {Math.round((my[i] / sum) * 100)}%
              </span>
            </div>
          ))}
        </CardContent>
      )}
    </Card>
  )
}

/* ───────────── 탐색: 공연 목록 ───────────── */

/**
 * 마우스로도 가로 캐러셀을 끌어서 넘길 수 있게 한다(터치는 브라우저 기본 스와이프 그대로).
 * 끄는 동안은 스냅을 잠깐 꺼서 손을 따라 움직이고, 놓으면 다시 켜서 가까운 카드에 맞춘다.
 * 조금이라도 끌었으면 그 직후의 클릭(카드 열기)은 무시한다.
 */
function useMouseDragScroll(ref: React.RefObject<HTMLElement | null>) {
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null)
  const end = () => {
    const el = ref.current
    if (!el || !drag.current) return
    if (!drag.current.moved) {
      drag.current = null
      return
    }
    el.style.cursor = ""
    // 끈 방향으로 가장 가까운 카드에 부드럽게 맞춘 뒤 스냅을 다시 켠다.
    // (스냅을 먼저 켜면 브라우저가 원래 카드로 되돌려 버린다.)
    const items = [...el.children] as HTMLElement[]
    const base = items[0]?.offsetLeft ?? 0
    const stops = items.map((c) => c.offsetLeft - base)
    const dir = Math.sign(drag.current.left - el.scrollLeft) * -1
    const cur = el.scrollLeft
    let target = stops.reduce((best, x) => (Math.abs(x - cur) < Math.abs(best - cur) ? x : best), 0)
    if (dir > 0) target = stops.find((x) => x > drag.current!.left + 1) ?? target
    if (dir < 0) target = [...stops].reverse().find((x) => x < drag.current!.left - 1) ?? target
    el.scrollTo({ left: Math.min(target, el.scrollWidth - el.clientWidth), behavior: "smooth" })
    window.setTimeout(() => {
      el.style.scrollSnapType = ""
    }, 450)
    setTimeout(() => (drag.current = null), 0)
  }
  return {
    onPointerDown: (e: React.PointerEvent) => {
      const el = ref.current
      if (e.pointerType !== "mouse" || !el) return
      drag.current = { x: e.clientX, left: el.scrollLeft, moved: false }
    },
    onPointerMove: (e: React.PointerEvent) => {
      const el = ref.current
      const d = drag.current
      if (!el || !d || e.pointerType !== "mouse" || !(e.buttons & 1)) return
      const dx = e.clientX - d.x
      if (!d.moved && Math.abs(dx) < 4) return
      if (!d.moved) {
        d.moved = true
        el.style.scrollSnapType = "none"
        el.style.cursor = "grabbing"
      }
      el.scrollLeft = d.left - dx
    },
    onPointerUp: end,
    onPointerLeave: end,
    onClickCapture: (e: React.MouseEvent) => {
      if (drag.current?.moved) {
        e.preventDefault()
        e.stopPropagation()
      }
    },
    onDragStart: (e: React.DragEvent) => e.preventDefault(),
  }
}

function ShowListScreen({
  store,
  onOpen,
  onOpenReview,
  onRequestShow,
}: {
  store: StoreState
  onOpen: (showId: string) => void
  /** 캐러셀 후기를 눌렀을 때: 그 공연 상세의 해당 후기로 간다 */
  onOpenReview: (showId: string, reviewId: string) => void
  /** 목록에 없는 공연 추가 요청. 요청 화면은 아직 없다 */
  onRequestShow: () => void
}) {
  const my = useContext(TasteCtx)
  const [kind, setKind] = useState<"all" | Show["kind"]>("all")
  const carouselRef = useRef<HTMLUListElement>(null)
  const dragScroll = useMouseDragScroll(carouselRef)
  // 첫 화면에서 바로 저장할 수 있게, 다른 관객이 많이 저장한 후기를 올려 둔다.
  // 화면의 1/3 정도만 차지하도록 가로로 넘기는 캐러셀로 보여 주고, 나머지는 공연 목록에 쓴다.
  const hot = shows
    .flatMap((sh) => sh.reviews.map((review) => ({ show: sh, review })))
    .sort((a, b) => b.review.bookmarks - a.review.bookmarks)
    .slice(0, 8)
  return (
    <div className="flex flex-col gap-6 pt-4 pb-6 break-keep">
      {/* 탐색 탭 첫 화면 맨 위는 화면 이름 대신 서비스 로고(워드마크)로 둔다. */}
      {/* 쉘의 화면 제목 스타일(25~32px)이 덮어써서 크기가 안 줄던 문제 → 일반 h1로 직접 크기를 준다. */}
      <h1 className="px-1 text-[22px] leading-none font-black tracking-[-0.04em]">
        관극일기<span className="text-primary" aria-hidden>.</span>
      </h1>
      <section aria-labelledby="hot-title" className="flex flex-col gap-3">
        <h2 id="hot-title" className="px-1 text-xl font-bold">
          다른 관객이 많이 저장한 순간
        </h2>
        <ul
          ref={carouselRef}
          {...dragScroll}
          className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] max-[340px]:-mx-3.5 max-[340px]:scroll-px-3.5 max-[340px]:px-3.5 [&::-webkit-scrollbar]:hidden [@media(pointer:fine)]:cursor-grab"
          aria-label="많이 저장한 후기, 옆으로 넘겨 보세요"
        >
          {hot.map(({ show, review }) => (
            <li key={review.id} className="w-[82%] max-w-80 shrink-0 snap-start">
              <HotReviewSlide review={review} show={show} store={store} onOpen={() => onOpenReview(show.id, review.id)} />
            </li>
          ))}
        </ul>
      </section>
      <div className="flex flex-col gap-3">
        <h2 className="px-1 text-xl font-bold">공연 둘러보기</h2>
        <ToggleGroup
          type="single"
          variant="outline"
          value={kind}
          onValueChange={(value) => value && setKind(value as typeof kind)}
          aria-label="공연 분류"
        >
          <ToggleGroupItem value="all">전체</ToggleGroupItem>
          <ToggleGroupItem value="뮤지컬">뮤지컬</ToggleGroupItem>
          <ToggleGroupItem value="연극">연극</ToggleGroupItem>
        </ToggleGroup>
      </div>
      {/* 앨범형: 포스터 2열 그리드. 정보는 리스트형과 같다(제목·분류·취향 일치·기간·공연장). */}
      <ul className="grid grid-cols-2 gap-x-3 gap-y-5">
        {shows.filter((show) => kind === "all" || show.kind === kind).map((show) => {
          const current = withSeason(show)
          const pct = matchPct(my, showVector(show))
          return (
            <li key={show.id}>
              <a
                href={`#${show.id}`}
                onClick={(event) => {
                  event.preventDefault()
                  onOpen(show.id)
                }}
                className="flex flex-col gap-2 rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <ShowPoster show={show} />
                <span className="flex flex-col gap-0.5 px-0.5">
                  <span className="flex items-baseline gap-1">
                    <span className="truncate text-base leading-snug font-bold">{show.title}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{show.kind}</span>
                  </span>
                  {pct != null && <span className="text-xs font-medium text-primary">취향과 {pct}% 일치</span>}
                  <span className="text-xs leading-relaxed text-muted-foreground">
                    {formatPeriod(current.run ?? RUN)}
                    <br />
                    {current.venue}
                  </span>
                </span>
              </a>
            </li>
          )
        })}
      </ul>
      <Button variant="secondary" size="md" className="w-full" onClick={onRequestShow}>
        <Plus data-icon="inline-start" strokeWidth={2} aria-hidden />
        원하는 공연이 없나요?
      </Button>
    </div>
  )
}

/** 탐색 첫 화면 캐러셀의 후기 한 장. 본문은 세 줄까지만 보이고, 누르면 후기 페이지로 간다. */
function HotReviewSlide({
  review,
  show,
  store,
  onOpen,
}: {
  review: AudienceReview
  show: Show
  store: StoreState
  onOpen: () => void
}) {
  const nav = useContext(NavCtx)
  const { bookmarked, bookmarks } = reviewCounts(review, store)
  return (
    <article className="relative flex h-full flex-col gap-2 rounded-2xl bg-muted p-4">
      <p className="truncate text-sm font-semibold text-muted-foreground">
        {show.title} · {numberLabel(show, review.numberId)}
        {review.source === "x" && <span className="font-normal"> · from X</span>}
        {review.source === "sample" && <span className="font-normal"> · 예시</span>}
      </p>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${review.author}님의 후기 전문 보기`}
        className="line-clamp-3 text-left leading-relaxed after:absolute after:inset-0 after:rounded-[inherit] after:content-['']"
      >
        {review.body}
      </button>
      <div className="mt-auto flex items-center justify-between">
        <button
          type="button"
          aria-label={`${review.author}님 프로필 보기`}
          onClick={() => nav.openProfile(review.author)}
          className="relative z-10 truncate text-sm text-muted-foreground active:opacity-70"
        >
          {review.author}
          <XAuthorCheck author={review.author} />
        </button>
        <button
          type="button"
          aria-pressed={bookmarked}
          aria-label={bookmarked ? `${review.author}님의 후기 북마크 해제` : `${review.author}님의 후기 북마크`}
          onClick={() => {
            toggleBookmark(review.id)
            if (!bookmarked) nav.onSaved()
          }}
          className={`relative z-10 -mr-2 flex h-9 items-center gap-1.5 rounded-full px-2 text-sm tabular-nums ${bookmarked ? "text-primary" : "text-muted-foreground"}`}
        >
          <Bookmark className="size-[18px]" strokeWidth={2} fill={bookmarked ? "currentColor" : "none"} aria-hidden />
          {bookmarks.toLocaleString("ko-KR")}
        </button>
      </div>
    </article>
  )
}

/* ───────────── 탐색: 공연 상세 ───────────── */

function ActHeading({ act }: { act: 1 | 2 }) {
  return <h2 className="px-1 text-lg font-bold">{act}막</h2>
}

type SortKey = "number" | "likes" | "bookmarks" | "recent"

function reviewCounts(review: AudienceReview, store: StoreState) {
  return {
    liked: store.likes.includes(review.id),
    bookmarked: store.bookmarks.includes(review.id),
    likes: review.likes + (store.likes.includes(review.id) ? 1 : 0),
    bookmarks: review.bookmarks + (store.bookmarks.includes(review.id) ? 1 : 0),
  }
}

/**
 * likes/bookmarks: 많은 순, recent: 최근 관람일 순(같은 날이면 나중에 등록된 후기 먼저),
 * number: 넘버 안에서는 좋아요 많은 순.
 */
function sortReviews(list: AudienceReview[], key: SortKey, store: StoreState) {
  const watched = (r: AudienceReview) => r.watchedOn.replace(".", "")
  const order = new Map(list.map((r, i) => [r.id, i]))
  return [...list].sort((a, b) => {
    if (key === "recent")
      return watched(b).localeCompare(watched(a)) || order.get(b.id)! - order.get(a.id)!
    const field = key === "bookmarks" ? "bookmarks" : "likes"
    return reviewCounts(b, store)[field] - reviewCounts(a, store)[field]
  })
}

/** X에서 글을 가져온 작성자의 이름 옆 작은 체크. 본인 인증 배지로 읽히지 않게 회색으로 둔다. */
function XAuthorCheck({ author, className = "size-3.5" }: { author: string; className?: string }) {
  if (!shows.some((s) => s.reviews.some((r) => r.author === author && r.source === "x"))) return null
  return (
    <span role="img" aria-label="X에서 가져온 후기" title="X에서 가져온 후기" className="ml-1 inline-flex shrink-0 align-[-0.125em] text-muted-foreground">
      <BadgeCheck className={className} strokeWidth={2} aria-hidden />
    </span>
  )
}

function ReviewCard({
  review,
  show,
  store,
  showNumber,
  hidden,
  plain,
  onBody,
  inProfile,
  threadLabel,
}: {
  /** 작성자 프로필 안에서는 아바타·이름·팔로우·성향을 반복하지 않는다 */
  inProfile?: boolean
  /** 한 사람의 스레드 안에서 쓸 때: 작성자 줄 대신 이 넘버 제목을 맨 위에 둔다 */
  threadLabel?: string
  /** 본문을 눌렀을 때의 동작. 없으면 후기 페이지로 이동한다 */
  onBody?: () => void
  review: AudienceReview
  show: Show
  store: StoreState
  /** 후기 상세 페이지 안에서는 본문을 링크로 만들지 않는다 */
  plain?: boolean
  /** 넘버 구분 없이 나열할 때 어느 넘버의 후기인지 보여준다 */
  showNumber?: boolean
  /** 스포일러 가리기 */
  hidden?: boolean
}) {
  const { liked, bookmarked, likes, bookmarks } = reviewCounts(review, store)
  const number = showNumber ? show.numbers.find((n) => n.id === review.numberId) : undefined
  const [peek, setPeek] = useState(false)
  const nav = useContext(NavCtx)
  const open = () => (onBody ? onBody() : nav.openReview(show.id, review.id))
  const action =
    "flex h-8 items-center gap-1 rounded-full px-1.5 text-sm tabular-nums transition-colors hover:bg-muted motion-reduce:transition-none"

  return (
    <article
      id={`review-${review.id}`}
      className={`flex flex-col ${threadLabel ? "py-5" : "border-b border-border px-1 py-4"}`}
    >
      {threadLabel && <h2 className="text-base font-semibold">{threadLabel}</h2>}
      {/* 작성자 줄: 작은 아바타·이름은 왼쪽(취향 일치율은 프로필에서만 보여 준다), 관람일은 오른쪽 끝. 본문·버튼은 카드 폭을 다 쓴다. */}
      {!threadLabel && (
        <div className="flex items-center gap-2">
          {!inProfile && (
            <button
              type="button"
              tabIndex={-1}
              aria-hidden
              onClick={() => nav.openProfile(review.author)}
              className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground"
            >
              {review.author.slice(0, 1)}
            </button>
          )}
          {!inProfile && (
            <button
              type="button"
              aria-label={`${review.author}님 프로필 보기`}
              onClick={() => nav.openProfile(review.author)}
              className="min-w-0 truncate text-left text-sm text-muted-foreground"
            >
              {review.author}
              <XAuthorCheck author={review.author} />
            </button>
          )}
          {number && <span className="min-w-0 truncate text-xs text-muted-foreground">· {numberName(number)}</span>}
          <span className="ml-auto shrink-0 text-xs text-muted-foreground tabular-nums">{review.watchedOn} 관람</span>
        </div>
      )}
        {hidden && !peek ? (
          <button type="button" onClick={() => setPeek(true)} className="mt-2 text-left leading-relaxed text-muted-foreground">
            <span className="blur-sm select-none" aria-hidden>{review.body}</span>
            <span className="sr-only">스포일러 가림. 눌러서 보기</span>
          </button>
        ) : plain ? (
          <p className="mt-2 leading-relaxed">{review.body}</p>
        ) : (
          <button
            type="button"
            aria-label={`${review.author}님의 후기 전문 보기`}
            onClick={open}
            className="mt-2 text-left leading-relaxed"
          >
            {review.body}
          </button>
        )}
        {/* 아래 줄: 좋아요·북마크는 붙여 두고, 정보/호/불호와 출처는 오른쪽 끝에 작게. */}
        <div className="mt-1.5 -ml-1.5 flex items-center gap-0.5">
          <button
            type="button"
            aria-pressed={liked}
            aria-label={liked ? `${review.author}님의 후기 좋아요 취소` : `${review.author}님의 후기 좋아요`}
            onClick={() => toggleLike(review.id)}
            className={`${action} ${liked ? "text-rose-500" : "text-muted-foreground"}`}
          >
            <Heart className="size-[18px]" strokeWidth={2} fill={liked ? "currentColor" : "none"} aria-hidden />
            {likes.toLocaleString("ko-KR")}
          </button>
          <button
            type="button"
            aria-pressed={bookmarked}
            aria-label={bookmarked ? `${review.author}님의 후기 북마크 해제` : `${review.author}님의 후기 북마크`}
            onClick={() => {
              toggleBookmark(review.id)
              if (!bookmarked) nav.onSaved()
            }}
            className={`${action} ${bookmarked ? "text-primary" : "text-muted-foreground"}`}
          >
            <Bookmark className="size-[18px]" strokeWidth={2} fill={bookmarked ? "currentColor" : "none"} aria-hidden />
            {bookmarks.toLocaleString("ko-KR")}
          </button>
          <span className="ml-auto flex shrink-0 items-center gap-2">
            {review.source === "x" &&
              (review.sourceUrl ? (
                <a href={review.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-muted-foreground underline underline-offset-2">
                  from X · 원문
                </a>
              ) : (
                <span className="text-xs text-muted-foreground">from X</span>
              ))}
            {review.source === "sample" && <span className="text-xs text-muted-foreground">예시</span>}
            <ToneTag tone={review.tone} />
          </span>
        </div>
    </article>
  )
}

/** 공연 상세의 관극일기 쓰기 버튼. 아이콘+글자로 떠 있다가, 아래로 스크롤하면 아이콘만 남기고
 *  위로 올리거나 맨 위에 오면 다시 글자를 보여 준다. 글자가 숨어도 스크린리더 이름은 그대로. */
function WriteFab({ onClick }: { onClick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  const [compact, setCompact] = useState(false)
  useEffect(() => {
    // 같은 앱 셸의 본문 스크롤 영역
    const box = ref.current?.parentElement?.parentElement?.querySelector<HTMLElement>("[data-slot=mobile-app-content]")
    if (!box) return
    let last = box.scrollTop
    const onScroll = () => {
      const y = box.scrollTop
      if (y < 24) setCompact(false)
      else if (y - last > 6) setCompact(true)
      else if (last - y > 6) setCompact(false)
      last = y
    }
    box.addEventListener("scroll", onScroll, { passive: true })
    return () => box.removeEventListener("scroll", onScroll)
  }, [])
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      aria-label="관극일기 작성하기"
      className="flex h-14 items-center rounded-full bg-primary pr-[18px] pl-[18px] text-base font-semibold text-primary-foreground shadow-[0_6px_20px_color-mix(in_oklab,var(--foreground)_22%,transparent)] transition-[padding] duration-200 ease-out focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none motion-reduce:transition-none"
    >
      <PenLine className="size-5 shrink-0" strokeWidth={2} aria-hidden />
      <span
        aria-hidden
        className={`overflow-hidden whitespace-nowrap transition-[max-width,margin,opacity] duration-200 ease-out motion-reduce:transition-none ${
          compact ? "ml-0 max-w-0 opacity-0" : "ml-2 max-w-32 opacity-100"
        }`}
      >
        관극일기 쓰기
      </span>
    </button>
  )
}

function ShowHeader({
  show,
  seasons,
  onSeason,
  mine,
  onMine,
}: {
  show: Show
  seasons: Season[]
  onSeason: (seasonId: string) => void
  /** 이 시즌 내 관람 기록 요약 */
  mine?: SeasonStats
  onMine?: () => void
}) {
  const roles = rolesOf(show)
  const [castOpen, setCastOpen] = useState(false)
  const credits = [show.season?.original && `원작 ${show.season.original}`, show.season?.director && `연출 ${show.season.director}`]
    .filter(Boolean)
    .join(" · ")

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl leading-tight font-bold">{show.title}</CardTitle>
        <CardDescription className="flex flex-col gap-0.5 text-sm leading-normal">
          <span>
            {/* 시즌이 하나뿐이면 버튼 대신 기간 앞에 글자로만 둔다(누를 수 없는 정보). */}
            {seasons.length === 1 && `${seasons[0].label} · `}
            {formatPeriod(show.run ?? RUN)}
          </span>
          <span>{show.venue}</span>
          {credits && <span>{credits}</span>}
        </CardDescription>
        {mine && mine.records.length > 0 && (
          // 이 시즌을 본 적 있으면 내 관람 횟수와 평균 별점을 한 줄로. 누르면 내 기록의 이 공연 묶음으로 간다.
          <button
            type="button"
            onClick={onMine}
            className="mt-2 flex w-full items-center justify-between gap-3 rounded-xl bg-muted/60 px-3 py-2.5 text-left"
          >
            <span className="text-sm font-semibold">내 관람 {mine.records.length}회</span>
            <span className="flex items-center gap-1.5 text-sm">
              {mine.average != null ? (
                <>
                  <StarRating value={Math.round(mine.average * 2) / 2} size="size-3.5" />
                  <span className="font-semibold tabular-nums">{mine.average.toFixed(1)}</span>
                </>
              ) : (
                <span className="text-muted-foreground">별점 없음</span>
              )}
              <ChevronRight className="size-4 text-muted-foreground" strokeWidth={2} aria-hidden />
            </span>
          </button>
        )}
      </CardHeader>
      {seasons.length > 1 && (
        <CardContent className="-mt-1">
          {/* 시즌은 보통 몇 개 안 되고 자주 오가므로, 드롭다운보다 한 번에 보이는 버튼이 낫다. */}
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={show.season?.id}
            onValueChange={(id) => id && onSeason(id)}
            aria-label="시즌"
            className="flex-wrap"
          >
            {seasons.map((s) => (
              <ToggleGroupItem key={s.id} value={s.id}>
                {s.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </CardContent>
      )}
      {roles.length > 0 && (
        <CardContent>
          {/* 출연진은 공연 정보라 보기만 한다. 배우로 후기를 거르는 건 아래 후기 영역의 '배우' 필터에서. */}
          <button
            type="button"
            aria-expanded={castOpen}
            onClick={() => setCastOpen(!castOpen)}
            className="flex w-full items-center justify-between py-1 text-left text-base font-semibold"
          >
            출연진
            <ChevronDown className={`size-5 text-muted-foreground transition-transform ${castOpen ? "rotate-180" : ""}`} strokeWidth={2} aria-hidden />
          </button>
          {castOpen && (
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              {roles.map((r) => (
                <div key={r.role} className="contents">
                  <dt className="text-muted-foreground">{r.role}</dt>
                  <dd>{r.actors.join(" · ")}</dd>
                </div>
              ))}
            </dl>
          )}
        </CardContent>
      )}
    </Card>
  )
}

/** 넘버 옆 헤드폰 버튼: 누르면 관련 유튜브 영상을 팝업으로 재생하고, 유튜브 앱/사이트로도 갈 수 있다. */
function ListenButton({ number }: { number: Show["numbers"][number] }) {
  const [open, setOpen] = useState(false)
  const yt = number.youtube!
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${number.title} 영상으로 듣기`}
        className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <Headphones className="size-4" strokeWidth={2} aria-hidden />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="gap-3 p-4">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">{numberName(number)}</DialogTitle>
            <DialogDescription className="text-sm">{yt.title}</DialogDescription>
          </DialogHeader>
          {open && (
            <div className="aspect-video w-full overflow-hidden rounded-lg bg-black">
              <iframe
                className="size-full"
                src={`https://www.youtube-nocookie.com/embed/${yt.id}?autoplay=1&playsinline=1`}
                title={yt.title}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            </div>
          )}
          <a
            href={`https://www.youtube.com/watch?v=${yt.id}`}
            target="_blank"
            rel="noreferrer"
            className="flex h-10 items-center justify-center rounded-full bg-muted text-sm font-medium"
          >
            YouTube에서 보기
          </a>
        </DialogContent>
      </Dialog>
    </>
  )
}

const REVIEW_PREVIEW = 2

/** 선택한 배우들로 본 후기인지. 같은 역할 안에서는 하나라도 맞으면 되고, 역할이 다르면 모두 맞아야 한다. */
function matchesCast(show: Show, review: AudienceReview, picked: string[]) {
  if (picked.length === 0) return true
  const p = performanceForReview(show, review.watchedOn)
  if (!p) return false
  const roles = new Set(picked.map((k) => k.split("|")[0]))
  return [...roles].every((role) =>
    p.pair.some((x) => x.role === role && picked.includes(`${role}|${x.actor}`)),
  )
}

/** 관람 전에 "기대되는 넘버"를 고르는 기기 내 저장소 */
function loadWishes(showId: string): string[] {
  try {
    return JSON.parse(localStorage.getItem(`gw-wish-${showId}`) ?? "[]")
  } catch {
    return []
  }
}

function useWishes(showId: string) {
  const [wishes, setWishes] = useState<string[]>([])
  // 서버 렌더링과 맞추기 위해 마운트 뒤에 브라우저 저장값을 읽는다.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setWishes(loadWishes(showId)), [showId])
  const toggle = (id: string) => {
    const next = wishes.includes(id) ? wishes.filter((w) => w !== id) : [...wishes, id]
    setWishes(next)
    try {
      localStorage.setItem(`gw-wish-${showId}`, JSON.stringify(next))
    } catch {}
  }
  return [wishes, toggle] as const
}

/**
 * 앱 셸은 바깥이 overflow:hidden이라 scrollIntoView를 쓰면 셸 전체가 밀려 화면이 어긋난다.
 * 가장 가까운 스크롤 영역만 직접 움직인다.
 */
/** el을 감싼 가장 가까운 스크롤 영역 */
function scrollBoxOf(el: HTMLElement | null) {
  let box = el?.parentElement ?? null
  while (box && !/(auto|scroll)/.test(getComputedStyle(box).overflowY)) box = box.parentElement
  return box
}

function scrollToId(id: string, opts: { center?: boolean; instant?: boolean } = {}) {
  const el = document.getElementById(id)
  if (!el) return
  const box = scrollBoxOf(el)
  if (!box) return
  const pad = parseFloat(getComputedStyle(box).scrollPaddingTop) || 0
  let top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - pad
  if (opts.center) top -= (box.clientHeight - el.offsetHeight) / 2 - pad
  box.scrollTo({ top, behavior: opts.instant ? "instant" : "smooth" })
}

/** 같은 관객이 같은 날 본 관극 후기(넘버 순서). 한 편의 관극 후기를 이루는 스레드다. */
function threadOf(show: Show, review: AudienceReview) {
  const order = new Map(show.numbers.map((n, i) => [n.id, i]))
  return show.reviews
    .filter((r) => r.author === review.author && r.watchedOn === review.watchedOn)
    .sort((a, b) => order.get(a.numberId)! - order.get(b.numberId)!)
}

/** 1막/2막 넘버를 점으로 보여주는 하이라이트 지도. 후기가 많을수록 크게 보인다. */

type ToneTally = { like: number; info: number; dislike: number }

/** 점들을 매끄럽게 잇는 경로. 각 점을 제어점으로, 점 사이 가운데를 지나는 2차 곡선이라
    같은 x 위의 두 곡선은 위아래 순서가 바뀌지 않는다(쌓은 영역이 서로 겹치지 않음). */
function smoothPath(pts: [number, number][]) {
  const mid = (a: [number, number], b: [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  let d = `M${pts[0][0]},${pts[0][1]}`
  if (pts.length < 3) return d + pts.slice(1).map((p) => `L${p[0]},${p[1]}`).join("")
  const m0 = mid(pts[0], pts[1])
  d += `L${m0[0]},${m0[1]}`
  for (let k = 1; k < pts.length - 1; k++) {
    const m = mid(pts[k], pts[k + 1])
    d += `Q${pts[k][0]},${pts[k][1]} ${m[0]},${m[1]}`
  }
  const last = pts[pts.length - 1]
  return d + `L${last[0]},${last[1]}`
}

/**
 * 넘버 순서대로 후기 수를 호·정보·불호로 쌓아 하나의 흐름(곡선 영역)으로 그린다.
 * 공연이 처음부터 끝까지 이어지는 느낌을 주려고 막대 대신 이어진 곡선을 쓰고, 막은 점선으로만 나눈다.
 * 넘버마다 투명한 칸이 겹쳐 있어 누르면 그 넘버 후기로 간다.
 */
function NumberFlow({
  show,
  wishes,
  selected,
  onSelect,
}: {
  show: Show
  wishes: string[]
  selected?: string | null
  onSelect: (numberId: string) => void
}) {
  const numbers = show.numbers
  const tally = new Map<string, ToneTally>()
  numbers.forEach((n) => tally.set(n.id, { like: 0, info: 0, dislike: 0 }))
  show.reviews.forEach((r) => {
    const t = tally.get(r.numberId)
    if (t) t[r.tone ?? "info"] += 1
  })
  const W = numbers.length * 10
  const H = 100
  const counts = numbers.map((n) => {
    const t = tally.get(n.id)!
    return t.like + t.info + t.dislike
  })
  // 넘버당 후기 수가 적어 들쭉날쭉하므로 이웃 넘버와 평균(1:2:1)해 흐름을 부드럽게 한다.
  const flow = counts.map((v, i) => ((counts[i - 1] ?? 0) + 2 * v + (counts[i + 1] ?? 0)) / 4)
  const max = Math.max(0.0001, ...flow)
  const y = (v: number) => H - (v / max) * (H - 8)
  // 양 끝은 바닥에서 시작하고 끝나게 해 흐름처럼 보이게 한다.
  const pts: [number, number][] = [[0, H], ...flow.map((v, i): [number, number] => [i * 10 + 5, y(v)]), [W, H]]
  const line = smoothPath(pts)
  const fill = `${line}L${W},${H}L0,${H}Z`
  // 움직이는 세로선: 손가락/마우스가 올라간 넘버, 없으면 지금 보는 넘버, 그것도 없으면 맨 왼쪽.
  const [hover, setHover] = useState<number | null>(null)
  const selectedIndex = numbers.findIndex((n) => n.id === selected)
  const at = hover ?? (selectedIndex >= 0 ? selectedIndex : 0)
  const indexAt = (clientX: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect()
    return Math.min(numbers.length - 1, Math.max(0, Math.floor(((clientX - r.left) / r.width) * numbers.length)))
  }
  const acts = groupByAct(numbers)
  const actSpans = acts.map(({ act, numbers: ns }, i) => ({
    act,
    start: acts.slice(0, i).reduce((sum, g) => sum + g.numbers.length, 0),
    count: ns.length,
  }))
  return (
    <div className="flex flex-col gap-2 px-1">
      <div className="relative h-28">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
          <defs>
            <linearGradient id={`flow-${show.id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--primary)" stopOpacity={0.45} />
              <stop offset="1" stopColor="var(--primary)" stopOpacity={0.06} />
            </linearGradient>
          </defs>
          <path d={fill} fill={`url(#flow-${show.id})`} />
          <path d={line} fill="none" stroke="var(--primary)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
          {actSpans.slice(1).map((a) => (
            <line
              key={a.start}
              x1={a.start * 10}
              x2={a.start * 10}
              y1={0}
              y2={H}
              stroke="var(--border)"
              strokeWidth={1.5}
              strokeDasharray="3 3"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        <span
          className="pointer-events-none absolute inset-y-0 w-px bg-foreground/70 transition-[left] duration-200 ease-out"
          style={{ left: `${((at + 0.5) / numbers.length) * 100}%` }}
          aria-hidden
        >
          <span
            className="absolute left-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-primary transition-[top] duration-200 ease-out"
            style={{ top: `${(y(flow[at] ?? 0) / H) * 100}%` }}
          />
        </span>
        <div
          className="absolute inset-0 flex touch-pan-y"
          role="group"
          aria-label="넘버별 후기 수"
          onPointerMove={(e) => setHover(indexAt(e.clientX, e.currentTarget))}
          onPointerDown={(e) => setHover(indexAt(e.clientX, e.currentTarget))}
          onPointerLeave={() => setHover(null)}
          onPointerCancel={() => setHover(null)}
        >
          {numbers.map((n) => {
            const t = tally.get(n.id)!
            const c = t.like + t.info + t.dislike
            return (
              <button
                key={n.id}
                type="button"
                disabled={c === 0}
                aria-label={`${numberName(n)}, 후기 ${c}개, 호 ${t.like}개, 정보 ${t.info}개, 불호 ${t.dislike}개${wishes.includes(n.id) ? ", 기대 넘버" : ""}`}
                aria-pressed={selected === n.id}
                onClick={() => onSelect(n.id)}
                className="h-full flex-1"
              />
            )
          })}
        </div>
      </div>
      <div className="flex border-t border-border pt-1">
        {actSpans.map((a) => (
          <div key={a.start} className="relative flex" style={{ flexGrow: a.count, flexBasis: 0 }}>
            {a.act && <span className="absolute left-0 text-xs text-muted-foreground">{a.act}막</span>}
            {numbers.slice(a.start, a.start + a.count).map((n) => (
              <span key={n.id} className="flex h-4 flex-1 items-end justify-center">
                {selected === n.id ? (
                  <span className="text-[10px] leading-none font-semibold text-foreground" aria-hidden>
                    ▲
                  </span>
                ) : (
                  wishes.includes(n.id) && <span className="size-1.5 rounded-full bg-primary" aria-hidden />
                )}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

/** 자주 쓰여도 장면을 설명하지 않는 말 */
const POINT_STOPWORDS = new Set(
  "정말 너무 진짜 완전 그냥 그리고 그래서 하지만 근데 이번 오늘 그날 다시 계속 조금 약간 가장 제일 많이 처음 마지막 장면 넘버 공연 무대 배우 관극 후기 생각 느낌 부분 순간 정도 때문 하나 모두 같이 함께 보고 봤는데 봤다 했다 있었다 없었다 좋았다 좋았어요 있는 없는 하는 같은 이런 그런 저런 이건 그건 거기 여기 듯한 듯이 사람 회차 객석 소리 먼저 양쪽 거두 바로 결국 이제 아직 별로 오히려".split(" "),
)
const POINT_SUFFIX = /(에서는|에서도|에서|으로|에게|까지|부터|처럼|보다|이랑|하고|이라|이고|이다|에는|에도|은|는|이|가|을|를|에|의|도|로|와|과|만|요)$/

/** 후기 본문에서 많은 사람이 쓴 낱말을 세어, 주목할 만한 포인트 한 줄을 만든다. */
function reviewPoint(show: Show, limit = 3) {
  const docFreq = new Map<string, Set<string>>()
  for (const r of show.reviews) {
    const words = new Set(
      r.body
        .split(/[^가-힣A-Za-z0-9]+/)
        .map((w) => w.replace(POINT_SUFFIX, ""))
        // 공연 제목, 'n막' 같은 숫자 말, 서술어로 끝나는 말은 장면을 설명하지 않아 뺀다.
        .filter(
          (w) =>
            w.length >= 2 &&
            !POINT_STOPWORDS.has(w) &&
            !show.title.replace(/\s/g, "").includes(w) &&
            !/\d/.test(w) &&
            !/(다|면|세|고|서|게|지|요|죠|할|한|던|운)$/.test(w),
        ),
    )
    words.forEach((w) => {
      if (!docFreq.has(w)) docFreq.set(w, new Set())
      docFreq.get(w)!.add(r.id)
    })
  }
  const keywords = [...docFreq.entries()]
    .filter(([, ids]) => ids.size >= 2)
    .sort((a, b) => b[1].size - a[1].size)
    .slice(0, limit)
  if (!keywords.length) return null
  // 첫 키워드가 가장 많이 나온 넘버
  const ids = keywords[0][1]
  const byNumber = new Map<string, number>()
  show.reviews.forEach((r) => ids.has(r.id) && byNumber.set(r.numberId, (byNumber.get(r.numberId) ?? 0) + 1))
  const topNumberId = [...byNumber.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
  const number = show.numbers.find((n) => n.id === topNumberId)
  return { keywords: keywords.map(([w, s]) => ({ word: w, count: s.size })), number }
}

/**
 * 관극 포인트: 후기에서 많이 나온 낱말을 둥둥 떠다니는 키워드로 보여 준다.
 * 키워드를 누르거나 검색하면 그 말이 들어간 후기만 아래 목록에 남는다.
 */
function PointCloud({ show, query, onQuery }: { show: Show; query: string; onQuery: (q: string) => void }) {
  const point = reviewPoint(show, 8)
  const [draft, setDraft] = useState("")
  const max = point ? Math.max(...point.keywords.map((k) => k.count)) : 1
  return (
    <div className="flex flex-col gap-3 rounded-lg bg-muted p-3">
      <span className="text-sm font-semibold">관극 포인트</span>
      {point && (
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-2.5 py-1">
          {point.keywords.map((k, i) => {
            const on = query === k.word
            const weight = k.count / max
            return (
              <button
                key={k.word}
                type="button"
                aria-pressed={on}
                onClick={() => onQuery(on ? "" : k.word)}
                className={`rounded-full px-3 py-1 font-semibold motion-safe:animate-[point-float_6s_ease-in-out_infinite] ${
                  on ? "bg-primary text-primary-foreground" : "bg-background text-foreground"
                }`}
                style={{
                  fontSize: `${13 + Math.round(weight * 6)}px`,
                  opacity: on ? 1 : 0.55 + weight * 0.45,
                  animationDelay: `${-(i * 0.9)}s`,
                  animationDuration: `${5 + (i % 3)}s`,
                }}
              >
                {k.word}
              </button>
            )
          })}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onQuery(draft.trim())
        }}
      >
        <SearchField
          value={draft}
          onValueChange={(v) => {
            setDraft(v)
            if (!v) onQuery("")
          }}
          placeholder="후기 검색 (예: 조명, 시야)"
          aria-label="후기 검색"
          // 입력란 모서리(rounded-xl)에 맞춰 흰 배경을 깔아야 바깥으로 튀어나오지 않는다.
          className="rounded-xl bg-background"
        />
      </form>
    </div>
  )
}

const FLAT_PAGE = 10

/** 넘버 구분 없이 정렬 기준대로 모든 후기를 나열한다. */
function FlatReviews({
  show,
  store,
  sort,
  hidden,
  focusReviewId,
}: {
  show: Show
  store: StoreState
  sort: SortKey
  hidden: boolean
  focusReviewId?: string | null
}) {
  const sorted = sortReviews(show.reviews, sort, store)
  const focusAt = sorted.findIndex((r) => r.id === focusReviewId)
  // 들어온 후기가 첫 페이지 밖이면 그 후기까지 펼쳐 둔다.
  const [count, setCount] = useState(Math.max(FLAT_PAGE, focusAt + 1))
  const list = sorted
  const rest = list.length - count
  return (
    <ol className="flex flex-col" aria-label="후기 목록">
      {list.slice(0, count).map((review) => (
        <li key={review.id}>
          <ReviewCard review={review} show={show} store={store} showNumber hidden={hidden} />
        </li>
      ))}
      {rest > 0 && (
        <li className="flex justify-center">
          <Button variant="ghost" onClick={() => setCount(count + FLAT_PAGE)}>
            후기 {Math.min(rest, FLAT_PAGE)}개 더 보기 ({count}/{list.length})
          </Button>
        </li>
      )}
    </ol>
  )
}

function NumberReviews({
  order,
  focusReviewId,
  number,
  show,
  store,
  hidden,
}: {
  order: SortKey
  focusReviewId?: string | null
  number: Show["numbers"][number]
  show: Show
  store: StoreState
  hidden: boolean
}) {
  const list = sortReviews(
    show.reviews.filter((review) => review.numberId === number.id),
    order,
    store,
  )
  const nav = useContext(NavCtx)
  const [showCast, setShowCast] = useState(false)
  // 미리보기 개수 밖의 후기로 들어왔으면 그 후기를 맨 앞에 끼워 보여 준다.
  const focused = list.find((r) => r.id === focusReviewId)
  const visible = (focused ? [focused, ...list.filter((r) => r !== focused)] : list).slice(0, REVIEW_PREVIEW)
  const more = list.length - REVIEW_PREVIEW
  return (
    <section
      id={`numsec-${number.id}`}
      data-number-section={number.id}
      aria-labelledby={`explore-${number.id}`}
      className="flex flex-col gap-3"
    >
      <div className="flex items-start justify-between gap-2 px-1">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 id={`explore-${number.id}`} className="scroll-mt-4 text-base font-semibold">
              {numberName(number)}
            </h3>
            {number.youtube && <ListenButton number={number} />}
            {number.characters && (
              <button
                type="button"
                aria-expanded={showCast}
                onClick={() => setShowCast(!showCast)}
                className="flex h-6 items-center gap-0.5 rounded-full bg-muted px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                등장인물
                <ChevronDown
                  className={`size-3.5 transition-transform ${showCast ? "rotate-180" : ""}`}
                  strokeWidth={2}
                  aria-hidden
                />
              </button>
            )}
          </div>
          {number.titleEn && <p lang="en" className="-mt-0.5 text-xs text-muted-foreground">{number.titleEn}</p>}
          <p className="text-sm leading-relaxed text-muted-foreground">{number.scene}</p>
          {number.characters && showCast && (
            <p className="text-sm leading-relaxed">
              <span className="font-medium text-muted-foreground">등장인물 </span>
              {number.characters}
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-col">
        {visible.map((review) => (
          <ReviewCard key={review.id} review={review} show={show} store={store} hidden={hidden} />
        ))}
      </div>
      {more > 0 && (
        <Button variant="outline" className="self-start" onClick={() => nav.openNumber(show.id, number.id)}>
          전체 후기 보러가기 ({list.length})
          <ArrowRight data-icon="inline-end" strokeWidth={2} aria-hidden />
        </Button>
      )}
    </section>
  )
}

function ShowDetailScreen({
  show: baseShow,
  focusReviewId,
  store,
}: {
  show: Show
  /** 들어오자마자 보여 줄 후기. 그 후기의 시즌으로 열고, 위치로 스크롤해 잠깐 강조한다 */
  focusReviewId?: string | null
  store: StoreState
}) {
  const focusReview = focusReviewId ? baseShow.reviews.find((r) => r.id === focusReviewId) : undefined
  // 시즌을 바꾸면 공연장·기간·출연진·후기가 모두 그 시즌 것으로 바뀐다.
  const [seasonId, setSeasonId] = useState(focusReview?.seasonId ?? baseShow.seasons?.at(-1)?.id)
  useEffect(() => {
    if (!focusReviewId) return
    const t = window.setTimeout(() => {
      scrollToId(`review-${focusReviewId}`, { center: true })
      document.getElementById(`review-${focusReviewId}`)?.animate(
        [{ backgroundColor: "color-mix(in oklab, var(--primary) 14%, transparent)" }, { backgroundColor: "transparent" }],
        { duration: 1800, delay: 350, easing: "ease-out" },
      )
    }, 60)
    return () => window.clearTimeout(t)
  }, [focusReviewId])
  const nav = useContext(NavCtx)
  const show = withSeason(baseShow, seasonId)
  const stickyRef = useRef<HTMLDivElement>(null)
  // 고정된 '관객 후기' 머리의 아래쪽 끝(화면 좌표). 스크롤 영역의 위 여백(툴바+12px) 안에서 붙는다.
  const stuckBottom = (box: HTMLElement, sticky: HTMLElement) =>
    box.getBoundingClientRect().top +
    parseFloat(getComputedStyle(box).paddingTop) +
    parseFloat(getComputedStyle(sticky).top) +
    sticky.offsetHeight
  // 지금 머리 바로 아래에 보이는 넘버. 스크롤하면 바뀌고, 그래프의 ▲ 표시도 이걸 따른다.
  const [currentNumberId, setCurrentNumberId] = useState<string | null>(null)
  const currentNumber = show.numbers.find((n) => n.id === currentNumberId)
  useEffect(() => {
    const sticky = stickyRef.current
    const box = scrollBoxOf(sticky)
    if (!sticky || !box) return
    const onScroll = () => {
      const line = stuckBottom(box, sticky) + 1
      const stuck = sticky.getBoundingClientRect().bottom <= line + 1
      let current: string | null = null
      if (stuck) {
        for (const el of box.querySelectorAll<HTMLElement>("[data-number-section]")) {
          if (el.getBoundingClientRect().top <= line + 12) current = el.dataset.numberSection ?? null
          else break
        }
      }
      setCurrentNumberId(current)
    }
    onScroll()
    box.addEventListener("scroll", onScroll, { passive: true })
    return () => box.removeEventListener("scroll", onScroll)
  }, [])
  // 그래프에서 넘버를 누르면 넘버순·전체 막으로 바꾸고, 그 넘버 후기가 고정된 머리 바로 아래 오도록 스크롤한다.
  // 목록을 그 넘버만으로 자르지 않아서 앞뒤 넘버 후기도 위아래로 그대로 넘겨 볼 수 있다.
  const jumpToNumber = (numberId: string) => {
    setTab("number")
    setActTab("all")
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const el = document.getElementById(`numsec-${numberId}`)
        const sticky = stickyRef.current
        const box = scrollBoxOf(el)
        if (!el || !sticky || !box) return
        const gap = () => el.getBoundingClientRect().top - stuckBottom(box, sticky) - 8
        box.scrollBy({ top: gap(), behavior: "smooth" })
        // 머리가 붙는 순간 넘버 제목 줄이 생겨 머리 높이가 바뀌므로, 스크롤이 끝나면 남은 차이만큼 바로잡는다.
        let done = false
        const fix = () => {
          if (done) return
          done = true
          box.removeEventListener("scrollend", fix)
          requestAnimationFrame(() => {
            const rest = gap()
            if (Math.abs(rest) > 2) box.scrollBy({ top: rest, behavior: "smooth" })
          })
        }
        box.addEventListener("scrollend", fix)
        window.setTimeout(fix, 900)
      }),
    )
  }
  const isPlay = show.kind === "연극"
  // 후기 탭(전체/넘버순)과 정렬(좋아요·북마크·최신)은 따로 둔다. 연극은 넘버가 없어 전체만.
  const [tab, setTab] = useState<"all" | "number">(isPlay ? "all" : "number")
  const [order, setOrder] = useState<"likes" | "bookmarks" | "recent">("likes")
  const [query, setQuery] = useState("")
  // 키워드·검색을 고르면 그래프와 후기 목록을 그 말이 든 후기로 줄이고, 걸러진 실제 후기가 보이도록 목록 머리까지 내려 준다.
  const applyQuery = (q: string) => {
    setQuery(q)
    if (!q) return
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const sticky = stickyRef.current
        const box = scrollBoxOf(sticky)
        if (!sticky || !box) return
        const top = box.getBoundingClientRect().top + parseFloat(getComputedStyle(box).paddingTop) + parseFloat(getComputedStyle(sticky).top)
        box.scrollBy({ top: sticky.getBoundingClientRect().top - top, behavior: "smooth" })
      }),
    )
  }
  const [picked, setPicked] = useState<string[]>([])
  const togglePick = (key: string) => setPicked(picked.includes(key) ? picked.filter((k) => k !== key) : [...picked, key])
  const castRoles = rolesOf(show)
  const [castSheet, setCastSheet] = useState(false)
  const [actTab, setActTab] = useState<"all" | "1" | "2">("all")
  // 스포일러 가리기 토글은 뺐다. 후기는 늘 그대로 보인다.
  const spoiler = false
  const hasIntermission = show.numbers.some((n) => n.act)
  const [wishes] = useWishes(show.id)
  const actNumbers = show.numbers.filter((n) => actTab === "all" || String(n.act) === actTab)
  const actIds = new Set(actNumbers.map((n) => n.id))
  const view: Show = {
    ...show,
    reviews: show.reviews.filter(
      (r) =>
        (isPlay || actIds.has(r.numberId)) &&
        matchesCast(show, r, picked) &&
        (!query || r.body.toLowerCase().includes(query.toLowerCase())),
    ),
  }
  // 오늘 공연이 있는 작품만 응원 바를 띄운다. 같은 날 여러 회차면 아직 시작 전인 가장 빠른 회차, 다 지났으면 마지막 회차.
  const todayPerformances = performancesOn(show, TODAY)
  const nowTime = new Date().toTimeString().slice(0, 5)
  const cheerPerformance = todayPerformances.find((p) => p.time > nowTime) ?? todayPerformances.at(-1)
  const numbers = picked.length > 0 || query ? actNumbers.filter((n) => view.reviews.some((r) => r.numberId === n.id)) : actNumbers

  return (
    <div className="flex flex-col gap-6 pt-2 pb-6 break-keep">
      <ShowHeader
        show={show}
        mine={seasonStats(store.records, show.id, show.season?.id)}
        onMine={() => nav.openRecords(`${show.id}|${show.season?.id ?? ""}`)}
        seasons={baseShow.seasons ?? []}
        onSeason={(id) => {
          setSeasonId(id)
          setPicked([])
        }}
      />

      {cheerPerformance && (
        <CheerBar key={cheerPerformance.id} performance={cheerPerformance}>
          <CastBoardCard showId={show.id} performance={cheerPerformance} store={store} onOpenDraft={nav.openDraft} />
        </CheerBar>
      )}

      {hasIntermission && (
        <div id="act-tabs" role="group" aria-label="막 선택" className="flex gap-4 px-1">
          {(["all", "1", "2"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={actTab === v}
              onClick={() => setActTab(v)}
              className={`border-b-2 pb-1 text-base ${actTab === v ? "border-foreground font-semibold text-foreground" : "border-transparent text-muted-foreground"}`}
            >
              {v === "all" ? "전체" : `${v}막`}
            </button>
          ))}
        </div>
      )}

      {/* 관극 포인트(키워드)를 그래프 위에 둬서, 키워드를 고르면 바로 아래 그래프가 그 말이 든 후기 기준으로 바뀌는 게 보이게 한다. */}
      {/* 키워드는 지금 고른 막·출연진의 실제 후기에서 뽑는다(검색어로 거르기 전 기준). */}
      <PointCloud
        key={actTab + picked.join()}
        show={{
          ...show,
          reviews: show.reviews.filter((r) => (isPlay || actIds.has(r.numberId)) && matchesCast(show, r, picked)),
        }}
        query={query}
        onQuery={applyQuery}
      />
      {!isPlay && (
        <div id="review-flow" className="flex flex-col gap-2">
          <NumberFlow show={view} wishes={wishes} selected={currentNumberId} onSelect={jumpToNumber} />
          <p className="px-1 text-xs text-muted-foreground">그래프를 누르면 해당 넘버 후기로 이동해요</p>
        </div>
      )}


      {/* 후기 정렬 머리는 스크롤해도 위에 붙어 있고, 지금 보는 넘버를 함께 보여 준다. */}
      <div
        ref={stickyRef}
        className="sticky -top-3 z-20 -mx-5 flex flex-col gap-2 bg-background/76 backdrop-blur-[18px] backdrop-saturate-[1.8] px-6 pt-3 pb-2.5 shadow-[0_1px_0_var(--border)] max-[340px]:-mx-3.5 max-[340px]:px-4.5"
      >
        <div className="flex items-center justify-between gap-3">
          {isPlay ? (
            <span className="text-base font-semibold">후기 {view.reviews.length}개</span>
          ) : (
            <div role="tablist" aria-label="후기 보기" className="flex gap-4">
              {(
                [
                  ["all", "전체"],
                  ["number", "넘버별"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={tab === value}
                  onClick={() => setTab(value)}
                  className={`border-b-2 pb-1 text-base font-semibold ${
                    tab === value ? "border-foreground text-foreground" : "border-transparent text-muted-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <div className="flex shrink-0 items-center gap-1">
          {castRoles.length > 0 && (
            <button
              type="button"
              onClick={() => setCastSheet(true)}
              aria-label={picked.length ? `배우 필터, ${picked.length}명 선택됨` : "배우 필터"}
              className={`flex h-8 items-center gap-1 rounded-full px-2.5 text-sm ${picked.length ? "bg-primary/10 font-medium text-primary" : "text-foreground"}`}
            >
              배우{picked.length > 0 && ` ${picked.length}`}
              <ChevronDown className="size-4 opacity-60" strokeWidth={2} aria-hidden />
            </button>
          )}
          <Select value={order} onValueChange={(v) => setOrder(v as typeof order)}>
            <SelectTrigger size="sm" className="border-0 px-2 text-sm" aria-label="후기 정렬">
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              <SelectItem value="likes">좋아요순</SelectItem>
              <SelectItem value="bookmarks">북마크순</SelectItem>
              <SelectItem value="recent">최신순</SelectItem>
            </SelectContent>
          </Select>
          </div>
        </div>
        {(query || picked.length > 0) && (
          // 지금 걸린 조건(검색어·배우)을 한 줄에 모아 보여 주고, 하나씩 또는 한 번에 풀 수 있게 한다.
          <div className="flex flex-wrap items-center gap-1.5 text-sm">
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={`검색어 ${query} 지우기`}
                className="flex h-7 items-center gap-1 rounded-full bg-primary/10 px-3 font-medium text-primary"
              >
                ‘{query}’
                <X className="size-3.5" strokeWidth={2} aria-hidden />
              </button>
            )}
            {picked.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => togglePick(key)}
                aria-label={`${key.split("|")[1]} 필터 지우기`}
                className="flex h-7 items-center gap-1 rounded-full bg-primary/10 px-3 font-medium text-primary"
              >
                {key.split("|")[1]}
                <X className="size-3.5" strokeWidth={2} aria-hidden />
              </button>
            ))}
            <span className="text-muted-foreground">후기 {view.reviews.length}개</span>
            <button
              type="button"
              onClick={() => {
                setQuery("")
                setPicked([])
              }}
              className="ml-auto text-sm text-muted-foreground underline underline-offset-2"
            >
              모두 지우기
            </button>
          </div>
        )}
        {tab === "number" && currentNumber && (
          // 누를 수 있는 칩이 아니라, 스크롤 위치를 알려 주는 제목 줄이다. 머리가 위에 붙었을 때만 나타난다.
          <div className="flex h-6 items-center justify-between gap-3">
            <p className="min-w-0 truncate text-base font-semibold" aria-live="polite">
              {numberName(currentNumber)}
            </p>
            {
              <button
                type="button"
                // 막 선택(전체·1막·2막)이 상단에 오도록 올린다. 막 구분이 없으면 그래프로.
                onClick={() =>
                  (document.getElementById("act-tabs") ?? document.getElementById("review-flow"))?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  })
                }
                className="flex shrink-0 items-center gap-0.5 text-sm font-medium text-primary active:opacity-70"
              >
                <ChevronUp className="size-4" strokeWidth={2} aria-hidden />
                그래프 보기
              </button>
            }
          </div>
        )}
      </div>

      {view.reviews.length === 0 && (
        <div className="flex flex-col items-center gap-2 px-1 py-8 text-center">
          <p className="text-muted-foreground">
            {query || picked.length ? "조건에 맞는 후기가 없어요." : "아직 후기가 없어요. 첫 관극일기를 남겨 보세요."}
          </p>
          {(query || picked.length > 0) && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setQuery("")
                setPicked([])
              }}
            >
              조건 지우기
            </Button>
          )}
        </div>
      )}
      {tab === "number" ? (
        groupByAct(numbers).map(({ act, numbers }) => (
          <div key={act ?? "all"} className="flex flex-col gap-6">
            {act && actTab === "all" && <ActHeading act={act} />}
            {numbers.map((number) => (
              <NumberReviews
                key={number.id}
                order={order}
                focusReviewId={focusReviewId}
                number={number}
                show={view}
                store={store}
                hidden={spoiler}
              />
            ))}
          </div>
        ))
      ) : (
        <FlatReviews
          key={order + picked.join() + actTab + query}
          show={view}
          store={store}
          sort={order}
          hidden={spoiler}
          focusReviewId={focusReviewId}
        />
      )}
      <Sheet open={castSheet} onOpenChange={setCastSheet}>
        <SheetContent side="bottom" className="max-h-[85dvh] gap-0 break-keep">
          <SheetHeader className="pr-12">
            <SheetTitle className="text-lg font-semibold">배우 필터</SheetTitle>
            <SheetDescription>페어별 후기를 확인할 수 있어요.</SheetDescription>
          </SheetHeader>
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-2">
            {castRoles.map((r) => (
              <div key={r.role} className="flex flex-col gap-1.5">
                <p className="text-xs font-medium text-muted-foreground">{r.role}</p>
                <div className="flex flex-wrap gap-2">
                  {r.actors.map((actor) => {
                    const key = `${r.role}|${actor}`
                    const on = picked.includes(key)
                    return (
                      <Button key={key} size="sm" variant={on ? "default" : "outline"} aria-pressed={on} onClick={() => togglePick(key)}>
                        {actor}
                      </Button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
          <SheetFooter className="flex-row gap-2 border-t border-border">
            <Button variant="outline" size="md" className="flex-1" disabled={picked.length === 0} onClick={() => setPicked([])}>
              초기화
            </Button>
            <Button size="md" className="flex-[2]" onClick={() => setCastSheet(false)}>
              후기 {view.reviews.length}개 보기
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
      {isPlay && (
        <a
          href={`https://x.com/search?q=${encodeURIComponent(show.title.replace(/\s/g, ""))}&f=live`}
          target="_blank"
          rel="noreferrer"
          className="px-1 text-sm font-medium text-primary"
        >
          X에서 「{show.title}」 후기 더 보기
        </a>
      )}
    </div>
  )
}

/* ───────────── 작성 (Aha) ───────────── */

/** 관람 날짜 선택. 기본은 비어 있고, 고르면 그 회차의 출연진이 자동으로 정해진다. */
/** 1단계: 달력을 펼친 채로 두고 날짜(와 같은 날 여러 회차면 시간)를 바로 고른다. */
function DatePicker({ show, draftId, performance }: { show: Show; draftId: string; performance?: Performance }) {
  const playDates = new Set(performancesOf(show).map((p) => p.date))
  const sameDay = performance ? performancesOn(show, performance.date) : []
  return (
    <div className="flex flex-col gap-2">
      <div className="flex">
        <Calendar
          wide
          selected={performance ? new Date(`${performance.date}T00:00:00`) : undefined}
          today={new Date(`${TODAY}T00:00:00`)}
          disabled={(date) => !playDates.has(toIso(date)) || toIso(date) > TODAY}
          onSelect={(date) => {
            if (!date) return
            const list = performancesOn(show, toIso(date))
            if (list.length) setDraftPerformance(draftId, list[list.length - 1].id)
          }}
        />
      </div>
      {sameDay.length > 1 && (
        <ToggleGroup
          type="single"
          variant="outline"
          value={performance?.id}
          onValueChange={(id) => id && setDraftPerformance(draftId, id)}
          aria-label="공연 시간"
        >
          {sameDay.map((p) => (
            <ToggleGroupItem key={p.id} value={p.id}>
              {p.time}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      <p className="min-h-6 px-1 text-center text-muted-foreground">
        {performance
          ? `${formatPerformance(performance)}${performance.pair.length > 0 ? ` · ${pairLabel(performance)}` : ""}`
          : "관람한 날짜를 골라 주세요"}
      </p>
    </div>
  )
}

/** 별점. 별의 왼쪽 반을 누르면 0.5점, 오른쪽 반은 1점. 같은 점수를 다시 누르면 지워진다. */
function StarRating({ value, onChange, size = "size-9" }: { value?: number; onChange?: (v: number | undefined) => void; size?: string }) {
  const v = value ?? 0
  return (
    <div role={onChange ? "radiogroup" : "img"} aria-label={onChange ? "별점" : `별점 ${v}점`} className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = v >= n ? 100 : v >= n - 0.5 ? 50 : 0
        return (
          <span key={n} className={`relative ${size} shrink-0`}>
            <Star className="absolute inset-0 size-full text-muted-foreground/30" fill="currentColor" strokeWidth={0} aria-hidden />
            <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${fill}%` }} aria-hidden>
              <Star className={`${size} text-primary`} fill="currentColor" strokeWidth={0} />
            </span>
            {onChange &&
              [n - 0.5, n].map((score, i) => (
                <button
                  key={score}
                  type="button"
                  role="radio"
                  aria-checked={v === score}
                  aria-label={`${score}점`}
                  onClick={() => onChange(v === score ? undefined : score)}
                  className={`absolute inset-y-0 w-1/2 ${i === 0 ? "left-0" : "right-0"}`}
                />
              ))}
          </span>
        )
      })}
    </div>
  )
}

const TONES: { value: Tone; label: string; on: string; dot: string; text: string }[] = [
  { value: "info", label: "정보", on: "border-muted-foreground/40 bg-muted text-foreground", dot: "bg-muted-foreground/50", text: "text-muted-foreground" },
  { value: "like", label: "호", on: "border-primary bg-primary text-primary-foreground", dot: "bg-primary", text: "text-primary" },
  { value: "dislike", label: "불호", on: "border-red-200 bg-red-100 text-red-600", dot: "bg-red-400", text: "text-red-500" },
]

/** 정보/호/불호 토글. 같은 쪽을 다시 누르면 선택이 풀린다. */
function ToneToggle({ value, label, onChange }: { value?: Tone; label: string; onChange: (tone: Tone | undefined) => void }) {
  const base = "flex h-8 flex-1 items-center justify-center rounded-full border text-sm font-semibold transition-colors"
  return (
    <div role="group" aria-label={`${label} 성격`} className="flex gap-1.5">
      {TONES.map((t) => (
        <button
          key={t.value}
          type="button"
          aria-pressed={value === t.value}
          onClick={() => onChange(value === t.value ? undefined : t.value)}
          className={`${base} ${value === t.value ? t.on : "border-border text-muted-foreground"}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

/** 후기의 정보/호/불호 표시. 누를 수 없는 정보라 작은 점과 글자로만 보여 준다. */
function ToneTag({ tone }: { tone?: Tone }) {
  const t = TONES.find((x) => x.value === tone)
  if (!t) return null
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${t.text}`}>
      <span className={`size-1.5 rounded-full ${t.dot}`} aria-hidden />
      {t.label}
    </span>
  )
}

type WriteTab = "clues" | "all"
function formatEdited(ms?: number) {
  if (!ms) return ""
  const min = Math.floor((Date.now() - ms) / 60000)
  if (min < 1) return "방금 전"
  if (min < 60) return `${min}분 전`
  if (min < 60 * 24) return `${Math.floor(min / 60)}시간 전`
  const d = new Date(ms)
  return `${d.getMonth() + 1}월 ${d.getDate()}일`
}

/** 관극일기 쓰기를 눌렀을 때 이 공연의 임시저장 글이 있으면 띄운다. 이어 쓰거나 새 글을 시작한다. */
function DraftPickerSheet({
  show,
  store,
  onClose,
  onPick,
  onNew,
}: {
  show: Show
  store: StoreState
  onClose: () => void
  onPick: (draftId: string) => void
  onNew: () => void
}) {
  const list = draftsOfShow(store, show.id)
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="bottom" className="max-h-[85dvh] gap-0 break-keep">
        <SheetHeader className="pr-12">
          <SheetTitle className="text-lg font-semibold">관극일기 쓰기</SheetTitle>
          <SheetDescription>임시저장한 글 {list.length}개가 있어요. 이어서 쓰거나 새로 시작하세요.</SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 pb-2">
          {list.map(({ id, draft }) => {
            const performance = findPerformance(show, draft.performanceId)
            const firstText =
              draft.custom.find((e) => e.text.trim())?.text ??
              Object.values(draft.texts).find((t) => t.trim()) ??
              (draft.board ? "캐스팅보드만 찍어 둔 글이에요" : "")
            return (
              <button
                key={id}
                type="button"
                onClick={() => onPick(id)}
                className="flex flex-col gap-1 rounded-xl border border-border p-3 text-left"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{performance ? formatPerformance(performance) : "날짜 미선택"}</span>
                  {draft.rating != null && <StarRating value={draft.rating} size="size-3.5" />}
                </span>
                <span className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{firstText}</span>
                <span className="text-xs text-muted-foreground">{formatEdited(draft.updatedAt)} 수정</span>
              </button>
            )
          })}
        </div>
        <SheetFooter className="border-t border-border">
          <Button size="md" className="w-full" onClick={onNew}>
            <Plus data-icon="inline-start" strokeWidth={2} aria-hidden />
            새 글 쓰기
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

type WriteApi = { openNumber: (numberId: string) => void }
/** 아직 저장되지 않은 첫 감상 칸 */
const NEW_ENTRY = "__new"

function WriteScreen({
  apiRef,
  draftId,
  show,
  store,
  onClose,
  onSaved,
}: {
  apiRef?: RefObject<WriteApi | null>
  draftId: string
  show: Show
  store: StoreState
  onClose: () => void
  onSaved: (recordId: string) => void
}) {
  const draft = draftOf(store, draftId)
  // 저장한 후기를 보고 쓴 감상은 '저장한 글로 떠올리기'에서 따로 보여 주고, 자유 감상 목록에서는 뺀다.
  const isPlay = show.kind === "연극"
  const freeEntries = draft.custom.filter((e) => !e.clueReviewId)
  const numberIds = new Set(show.numbers.map((n) => n.id))
  const savedWhole = show.reviews.filter((r) => store.bookmarks.includes(r.id) && !numberIds.has(r.numberId))
  const performance = findPerformance(show, draft.performanceId)
  const sections = writeSections(show)
  const filled = filledNumbers(show, draft)
  const canSave = draftHasText(draft)
  const bookmarkedNumbers = show.numbers.filter((n) => bookmarkedFor(show, n.id, store.bookmarks))
  // 북마크한 후기가 없으면 모든 넘버를 단서 없이 빈 칸으로 보여준다.
  const hasClues = bookmarkedNumbers.length > 0
  const [wishes] = useWishes(show.id)
  const wishNames = show.numbers.filter((n) => wishes.includes(n.id)).map(numberName)
  const [writeTab, setWriteTab] = useState<WriteTab>(hasClues ? "clues" : "all")
  const [focusId, setFocusId] = useState<string | null>(null)
  const [opened, setOpened] = useState<string[]>([])
  // 1단계(날짜·별점)를 마친 뒤 2단계(감상 쓰기)로. 이미 날짜를 고른 임시저장 글이면 바로 쓰기부터.
  const [step, setStep] = useState<"info" | "write">(draft.performanceId ? "write" : "info")
  const visibleNumbers = writeTab === "clues" && hasClues ? bookmarkedNumbers : show.numbers
  const nav = useContext(NavCtx)
  const enableNumber = (numberId: string) => {
    startDraft(draftId)
    setOpened((o) => (o.includes(numberId) ? o : [...o, numberId]))
    window.setTimeout(() => document.getElementById(`write-${numberId}`)?.querySelector("textarea")?.focus({ preventScroll: true }), 50)
  }
  useEffect(() => {
    if (!apiRef) return
    apiRef.current = {
      openNumber: (numberId) => {
        // 단서 탭에 없는 넘버라면 전체 순서로 바꿔서 보여 준다.
        setStep("write")
        if (!visibleNumbers.some((n) => n.id === numberId)) setWriteTab("all")
        enableNumber(numberId)
        window.setTimeout(() => scrollToId(`write-${numberId}`, { center: true }), 30)
      },
    }
  })

  const close = (
    <MobileToolbarButton aria-label="닫기" onClick={onClose}>
      <X strokeWidth={2} />
    </MobileToolbarButton>
  )

  if (step === "info") {
    // 1단계: 스크롤 없이 한 화면에서 날짜와 별점만 고른다.
    return (
      <MobileAppShell
        title="오늘의 기록"
        leading={close}
        bottomAction={
          <Button size="md" className="w-full" disabled={!performance} onClick={() => setStep("write")}>
            다음
            <ArrowRight data-icon="inline-end" strokeWidth={2} aria-hidden />
          </Button>
        }
      >
        <div className="flex flex-col gap-5 pt-2 break-keep">
          <div className="flex flex-col gap-1 px-1">
            <p className="text-muted-foreground">1/2</p>
            <h1 className="text-xl font-semibold">{show.title}</h1>
          </div>
          <DatePicker show={show} draftId={draftId} performance={performance} />
          <section aria-labelledby="rating-title" className="flex flex-col items-center gap-2">
            <h2 id="rating-title" className="font-semibold">
              오늘 공연은 어땠나요?
            </h2>
            <StarRating value={draft.rating} onChange={(v) => setDraftRating(draftId, v)} size="size-10" />
            <p className="min-h-6 text-sm text-muted-foreground tabular-nums">
              {draft.rating ? `${draft.rating.toFixed(1)}점` : "별을 눌러 매겨 주세요"}
            </p>
          </section>
        </div>
      </MobileAppShell>
    )
  }

  const firstEntry = freeEntries[0] ?? ({ id: NEW_ENTRY, numberId: WHOLE_SHOW, text: "" } as CustomEntry)
  const firstId = () => (firstEntry.id === NEW_ENTRY ? addCustomEntry(draftId, WHOLE_SHOW) : firstEntry.id)

  return (
    <MobileAppShell
      title="오늘의 기록"
      leading={
        <MobileToolbarButton aria-label="날짜·별점으로" onClick={() => setStep("info")}>
          <ChevronLeft strokeWidth={2} />
        </MobileToolbarButton>
      }
      trailing={close}
      bottomAction={
        <div className="flex w-full flex-col gap-2">
          {canSave && !performance && (
            <p className="text-center text-muted-foreground">공연 날짜를 선택하면 기록으로 저장할 수 있어요.</p>
          )}
          <div className="flex gap-2">
            <Button size="md" variant="outline" className="flex-1" disabled={!canSave} onClick={onClose}>
              임시저장
            </Button>
            <Button
              size="md"
              className="flex-1"
              disabled={!canSave || !performance}
              onClick={() => onSaved(saveDraft(draftId, (id) => clueFor(show, id, store.bookmarks) ? "bookmark" : "own"))}
            >
              기록 저장
            </Button>
          </div>
        </div>
      }
    >
      {/* 첫 화면은 작성 칸이 보이는 높이를 모두 차지한다(본문 영역의 바로 아래 자식이라 min-h-full이 화면 높이가 된다).
          단서·넘버별 기록은 그 아래로 이어진다. */}
        <section aria-label="내 감상" className="flex min-h-full flex-col gap-2 pt-1 break-keep">
          <button
            type="button"
            onClick={() => setStep("info")}
            className="flex items-center justify-between gap-3 rounded-xl bg-muted/60 px-3 py-2 text-left"
            aria-label="날짜·별점 바꾸기"
          >
            <span className="min-w-0 truncate text-sm">
              <span className="font-semibold">{show.title}</span>
              <span className="text-muted-foreground"> · {performance ? formatPerformance(performance) : "날짜 미선택"}</span>
            </span>
            {draft.rating ? <StarRating value={draft.rating} size="size-3.5" /> : <span className="shrink-0 text-xs text-muted-foreground">별점 없음</span>}
          </button>
          {/* 공연 전에 찍어 둔 캐스팅보드. 그날 무대를 떠올리는 첫 장면이 된다. */}
          {draft.board && <BoardImage id={draftId} className="h-32" />}
          <div className="flex gap-2">
            {sections.length > 0 && (
              <Select
                value={firstEntry.numberId}
                onValueChange={(numberId) =>
                  firstEntry.id === NEW_ENTRY
                    ? updateCustomEntry(draftId, addCustomEntry(draftId, numberId), { numberId })
                    : updateCustomEntry(draftId, firstEntry.id, { numberId })
                }
              >
                <SelectTrigger size="sm" className="min-w-0 flex-1" aria-label={`내 감상 1의 ${isPlay ? "항목" : "넘버"}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={WHOLE_SHOW}>공연 전체</SelectItem>
                  {sections.map((section) => (
                    <SelectItem key={section.id} value={section.id}>
                      {section.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {freeEntries.length > 1 && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="내 감상 1 삭제"
                className="text-muted-foreground"
                onClick={() => removeCustomEntry(draftId, firstEntry.id)}
              >
                <Trash2 strokeWidth={2} aria-hidden />
              </Button>
            )}
          </div>
          <ToneToggle value={firstEntry.tone} label="내 감상 1" onChange={(tone) => updateCustomEntry(draftId, firstId(), { tone })} />
          {/* key를 고정해 첫 글자로 감상이 저장되는 순간에도 입력창이 다시 그려지지 않게(포커스 유지) 한다. */}
          <Textarea
            key="first"
            aria-label="내 감상 1"
            placeholder={
              sections.find((x) => x.id === firstEntry.numberId)?.prompt ??
              "기억나는 대로 먼저 써 보세요. 장면, 대사, 배우, 그날의 기분… 순서는 상관없어요."
            }
            value={firstEntry.text}
            onChange={(event) => updateCustomEntry(draftId, firstId(), { text: event.target.value })}
            className="mt-1 min-h-64 flex-1 resize-none py-3 leading-relaxed"
          />
        </section>

      <div className="flex flex-col gap-6 pt-6 pb-6 break-keep">

        {wishNames.length > 0 && (
          <div className="flex flex-col gap-1 rounded-lg bg-muted p-3">
            <p className="font-semibold">관람 전에 기대했던 넘버</p>
            <p className="text-muted-foreground">{wishNames.join(" · ")}</p>
            <p className="text-muted-foreground">기대와 실제 감상이 어땠는지 적어 보세요.</p>
          </div>
        )}

        {freeEntries.length > 1 && (
          <section className="flex flex-col gap-2" aria-label="더 쓴 감상">
            {freeEntries.slice(1).map((entry, i) => {
              const index = i + 1
              return (
                <Card key={entry.id}>
                  <CardHeader>
                    {!isPlay && <CardTitle className="text-base font-semibold">내 감상 {index + 1}</CardTitle>}
                    <CardAction>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`내 감상 ${index + 1} 삭제`}
                        className="text-muted-foreground"
                        onClick={() => removeCustomEntry(draftId, entry.id)}
                      >
                        <Trash2 strokeWidth={2} aria-hidden />
                      </Button>
                    </CardAction>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-2">
                    {sections.length > 0 && (
                      <Select value={entry.numberId} onValueChange={(numberId) => updateCustomEntry(draftId, entry.id, { numberId })}>
                        <SelectTrigger size="sm" className="w-full" aria-label={`내 감상 ${index + 1}의 ${isPlay ? "항목" : "넘버"}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={WHOLE_SHOW}>공연 전체</SelectItem>
                          {sections.map((section) => (
                            <SelectItem key={section.id} value={section.id}>
                              {section.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    <ToneToggle value={entry.tone} label={`내 감상 ${index + 1}`} onChange={(tone) => updateCustomEntry(draftId, entry.id, { tone })} />
                    <Textarea
                      aria-label={`내 감상 ${index + 1}`}
                      placeholder={sections.find((x) => x.id === entry.numberId)?.prompt}
                      autoFocus={entry.id === focusId}
                      value={entry.text}
                      onChange={(event) => updateCustomEntry(draftId, entry.id, { text: event.target.value })}
                      className="mt-1 min-h-48 resize-none py-3 leading-relaxed"
                    />
                  </CardContent>
                </Card>
              )
            })}
          </section>
        )}

        {freeEntries.length > 0 && (
          <Button variant="secondary" className="w-full" onClick={() => setFocusId(addCustomEntry(draftId, WHOLE_SHOW))}>
            <Plus data-icon="inline-start" strokeWidth={2} aria-hidden />
            감상 하나 더 쓰기
          </Button>
        )}

        {savedWhole.length > 0 && (
          // 넘버에 묶이지 않은(연극 등) 저장한 후기를 단서로 보여 주고, 바로 아래에 내 기억을 적게 한다.
          <section className="flex flex-col gap-3" aria-labelledby="saved-clue-title">
            <div className="flex flex-col gap-0.5 px-1">
              <h2 id="saved-clue-title" className="text-lg font-semibold">
                북마크한 후기 {savedWhole.length}
              </h2>
              <p className="text-sm text-muted-foreground">연한 글을 읽고 떠오르는 장면을 적어 보세요. 쓰기 시작하면 사라져요.</p>
            </div>
            {savedWhole.map((r) => {
              const entry = draft.custom.find((e) => e.clueReviewId === r.id)
              const entryId = () => entry?.id ?? (() => {
                const id = addCustomEntry(draftId, WHOLE_SHOW)
                updateCustomEntry(draftId, id, { clueReviewId: r.id })
                return id
              })()
              return (
                <Card key={r.id}>
                  <CardContent className="flex flex-col gap-3">
                    <ToneToggle value={entry?.tone} label={`${r.author}님 글로 떠올린 감상`} onChange={(tone) => updateCustomEntry(draftId, entryId(), { tone })} />
                    <ClueField
                      label={`${r.author}님 글을 보고 떠올린 내 감상`}
                      clue={{ kind: "bookmark", text: r.body, author: r.author }}
                      value={entry?.text ?? ""}
                      onChange={(t) => updateCustomEntry(draftId, entryId(), { text: t })}
                      minRows="min-h-32"
                    />
                  </CardContent>
                </Card>
              )
            })}
          </section>
        )}


        {sections.length > 0 && (
          <Progress
            value={(filled / sections.length) * 100}
            aria-label={`${sections.length}개 ${isPlay ? "항목" : "넘버"} 중 ${filled}개 기록`}
          />
        )}

        {isPlay && (
          // 연극은 넘버 대신 연출·스토리·대사·감정 네 갈래로 나눠 적는다. 항목이 적어 늘 펼쳐 둔다.
          <section className="flex flex-col gap-3" aria-labelledby="aspect-title">
            <h2 id="aspect-title" className="px-1 text-lg font-semibold">
              항목별로 남기기
            </h2>
            {sections.map((section) => (
              <Card key={section.id} id={`write-${section.id}`}>
                <CardHeader>
                  <CardTitle className="text-base font-semibold">{section.name}</CardTitle>
                </CardHeader>
                <CardContent>
                  <Textarea
                    aria-label={`${section.name} 기록`}
                    placeholder={section.prompt}
                    value={draft.texts[section.id] ?? ""}
                    onFocus={() => startDraft(draftId)}
                    onChange={(event) => setDraftText(draftId, section.id, event.target.value)}
                    className="min-h-32 resize-none leading-relaxed"
                  />
                </CardContent>
              </Card>
            ))}
          </section>
        )}

        {!isPlay && hasClues && (
          <ToggleGroup
            type="single"
            variant="outline"
            value={writeTab}
            onValueChange={(value) => value && setWriteTab(value as WriteTab)}
            aria-label="보기 방식"
          >
            <ToggleGroupItem value="clues">북마크한 후기 {bookmarkedNumbers.length}</ToggleGroupItem>
            <ToggleGroupItem value="all">넘버별</ToggleGroupItem>
          </ToggleGroup>
        )}

        {!isPlay && <div className="flex flex-col gap-6">
          {groupByAct(visibleNumbers).map(({ act, numbers }) => (
            <section key={act ?? "all"} className="flex flex-col gap-3">
              {act && <ActHeading act={act} />}
              {numbers.map((number) => {
                const clue = clueFor(show, number.id, store.bookmarks)
                const text = draft.texts[number.id] ?? ""
                const open = !!clue || text.length > 0 || opened.includes(number.id)
                const reviewCount = show.reviews.filter((r) => r.numberId === number.id).length
                if (!open) {
                  // 아직 기록하지 않은 넘버는 작은 제목 줄로만 두고, 옆의 + 버튼으로 기록 칸을 연다.
                  // 기억이 흐릿하면 그 넘버의 다른 관객 후기로 바로 갈 수 있게 한다.
                  return (
                    <div
                      key={number.id}
                      id={`write-${number.id}`}
                      className="flex items-center justify-between gap-3 rounded-xl bg-muted/50 px-4 py-3"
                    >
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-sm font-medium text-muted-foreground">{numberName(number)}</span>
                        {number.titleEn && <span lang="en" className="truncate text-xs text-muted-foreground">{number.titleEn}</span>}
                      </span>
                      {/* 오른쪽 끝에 + 버튼, 그 왼쪽에 '기억이 잘 안 난다면?' */}
                      <div className="flex shrink-0 items-center gap-3">
                        {reviewCount > 0 && (
                          <button
                            type="button"
                            onClick={() => nav.openNumber(show.id, number.id)}
                            className="text-xs font-medium text-primary"
                          >
                            기억이 잘 안 난다면?
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={`${number.title} 기록하기`}
                          onClick={() => enableNumber(number.id)}
                          className="grid size-7 place-items-center rounded-full bg-background text-foreground shadow-[0_0_0_1px_var(--border)]"
                        >
                          <Plus className="size-4" strokeWidth={2} aria-hidden />
                        </button>
                      </div>
                    </div>
                  )
                }
                return (
                  // 쓰는 중인 넘버는 후기(단서)와 입력란 위주로. '북마크한 후기' 탭에서는 제목 없이,
                  // '전체 순서' 탭에서는 어느 넘버인지 알 수 있게 작은 회색 넘버명만 둔다.
                  <Card key={number.id} id={`write-${number.id}`}>
                    <CardContent className="flex flex-col gap-2">
                      {writeTab === "all" && <p className="text-xs text-muted-foreground">{numberName(number)}</p>}
                      {
                        <>
                          <ClueField
                            label={`${number.title} 기록`}
                            clue={clue}
                            value={text}
                            onFocus={() => startDraft(draftId)}
                            onChange={(t) => setDraftText(draftId, number.id, t)}
                          />
                          <ContextHits
                            show={show}
                            numberId={number.id}
                            text={text}
                            exclude={store.bookmarks}
                          />
                        </>
                      }
                    </CardContent>
                  </Card>
                )
              })}
            </section>
          ))}
        </div>}

      </div>
    </MobileAppShell>
  )
}

/* ───────────── 다시 쓰기: 내 글과 맞닿은 앞뒤 맥락 ───────────── */

const RELATION: Record<"before" | "same" | "after", string> = { before: "바로 앞 장면", same: "같은 장면", after: "바로 뒤 장면" }

/** 내가 쓴 글이 길어질수록 앞뒤 장면의 다른 관객 후기를 붙여 보여, 이어지는 기억을 떠올리게 한다. */
function ContextHits({
  show,
  numberId,
  text,
  exclude,
}: {
  show: Show
  numberId: string
  text: string
  exclude: string[]
}) {
  const hits = useMemo(
    () => (text.trim().length >= 6 ? contextReviews(show, numberId, text, exclude) : []),
    [show, numberId, text, exclude],
  )
  if (hits.length === 0) return null
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-muted p-3" aria-live="polite">
      <p className="flex items-center gap-1.5 text-sm font-semibold">
        <Sparkles className="size-4" strokeWidth={2} aria-hidden />
        앞뒤 장면에서 다른 관객은 이렇게 기억했어요
      </p>
      {hits.map(({ review, relation }) => (
        <div key={review.id} className="flex flex-col gap-0.5">
          <span className="text-sm text-muted-foreground">
            {RELATION[relation]} · {numberLabel(show, review.numberId)} · {review.author}
          </span>
          <span className="line-clamp-3 leading-relaxed">{review.body}</span>
        </div>
      ))}
    </div>
  )
}

/* ───────────── 기록 삭제 확인 ───────────── */

function DeleteRecordDialog({
  record,
  onDeleted,
  children,
}: {
  record: ShowRecord
  onDeleted?: () => void
  children: ReactNode
}) {
  const show = getShow(record.showId)
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>기록을 삭제할까요?</AlertDialogTitle>
          <AlertDialogDescription>
            {show.title} · {formatDate(record.date)} 기록이 삭제되고 되돌릴 수 없어요.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>취소</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              deleteRecord(record.id)
              onDeleted?.()
            }}
          >
            삭제
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/* ───────────── 결과 ───────────── */

function previousRecord(record: ShowRecord, records: ShowRecord[]) {
  return records
    .filter((r) => r.id !== record.id && r.showId === record.showId && r.date < record.date)
    .sort((a, b) => b.date.localeCompare(a.date))[0]
}

function formatDuration(sec: number) {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return m > 0 ? `${m}분 ${s}초` : `${s}초`
}

function ResultScreen({
  record,
  records,
  justSaved,
  onBack,
  onRotation,
}: {
  record: ShowRecord
  records: ShowRecord[]
  justSaved: boolean
  onBack: () => void
  onRotation: (groupKey: string) => void
}) {
  const show = getShow(record.showId)
  const chars = countChars(record)
  const prev = previousRecord(record, records)
  const prevChars = prev ? countChars(prev) : 0
  const has = (r: ShowRecord | undefined, id: string) => r?.entries.some((e) => e.numberId === id) ?? false
  const compared = [...writeSections(show).map((n) => n.id), WHOLE_SHOW].filter((id) => has(record, id) || has(prev, id))
  const textsOf = (r: ShowRecord | undefined, id: string) =>
    r?.entries.filter((e) => e.numberId === id).map((e) => e.text) ?? []
  // 같은 시즌을 여러 번 봤다면 이번이 몇 번째인지, 시즌 평균과 비교해 보여 준다.
  const rotation = seasonStats(records, show.id, seasonOfRecord(show, record)?.id)
  const nth = rotation.records.length - rotation.records.findIndex((r) => r.id === record.id)

  return (
    <MobileAppShell
      title={formatDate(record.date)}
      leading={
        <MobileToolbarButton aria-label="마이페이지로" onClick={onBack}>
          <X strokeWidth={2} />
        </MobileToolbarButton>
      }
      trailing={
        <DeleteRecordDialog record={record} onDeleted={onBack}>
          <MobileToolbarButton aria-label="기록 삭제">
            <Trash2 strokeWidth={2} />
          </MobileToolbarButton>
        </DeleteRecordDialog>
      }
    >
      <div className="flex flex-col gap-6 pt-2 pb-8 break-keep">
        {justSaved && (
          <div className="flex flex-col items-center gap-4 pt-4 text-center">
            <SuccessMark label="저장 완료" />
            <MobileScreenHeading className="text-center">
              {record.date === TODAY ? "오늘의 순간을 남겼어요" : "그날의 순간을 남겼어요"}
            </MobileScreenHeading>
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">
              {show.title} · {formatDate(record.date)}
              {record.time && ` ${record.time}`}
            </CardTitle>
            {record.cast && <CardDescription>{record.cast}</CardDescription>}
            {record.board && (
              <div className="pt-2">
                <BoardImage id={record.id} />
              </div>
            )}
            {record.rating != null && (
              <div className="flex items-center gap-2 pt-1">
                <StarRating value={record.rating} size="size-4" />
                <span className="text-sm font-medium tabular-nums">{record.rating.toFixed(1)}</span>
              </div>
            )}
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-3 gap-2 text-center">
              <Stat
                label={show.kind === "연극" ? "기록한 항목" : "기록한 넘버"}
                value={`${countRecordedNumbers(record)}/${writeSections(show).length}`}
              />
              <Stat label="글자 수" value={chars.toLocaleString("ko-KR")} />
              <Stat label="작성 시간" value={formatDuration(record.durationSec)} />
            </dl>
          </CardContent>
          {rotation.records.length >= 2 && (
            <CardContent>
              <button
                type="button"
                onClick={() => onRotation(`${show.id}|${rotation.season?.id ?? ""}`)}
                className="flex w-full items-center justify-between gap-3 rounded-xl bg-muted/60 px-3 py-2.5 text-left"
              >
                <span className="flex flex-col">
                  <span className="text-sm font-semibold">
                    {rotation.season ? `${rotation.season.label} ` : ""}
                    {nth}번째 관람
                  </span>
                  {record.rating != null && rotation.average != null && rotation.rated >= 2 && (
                    <span className="text-sm text-muted-foreground">
                      {rotation.best?.id === record.id && record.rating !== rotation.worst?.rating
                        ? "이번 시즌 가장 좋았던 날이에요"
                        : rotation.worst?.id === record.id && record.rating !== rotation.best?.rating
                          ? "이번 시즌 가장 아쉬웠던 날이에요"
                          : record.rating > rotation.average
                            ? "평균보다 좋았던 날"
                            : record.rating < rotation.average
                              ? "평균보다 아쉬웠던 날"
                              : "평균과 같은 날"}
                    </span>
                  )}
                </span>
                <span className="flex items-center gap-1 text-sm">
                  {rotation.average != null && (
                    <>
                      <span className="text-muted-foreground">평균</span>
                      <span className="font-semibold tabular-nums">{rotation.average.toFixed(1)}</span>
                    </>
                  )}
                  <ChevronRight className="size-4 text-muted-foreground" strokeWidth={2} aria-hidden />
                </span>
              </button>
            </CardContent>
          )}
          {prev && (
            <CardFooter className="pb-(--card-spacing)">
              <p className="text-muted-foreground">
                {formatDate(prev.date)} 기록보다{" "}
                {chars >= prevChars ? `${chars - prevChars}자 더` : `${prevChars - chars}자 적게`} 남겼어요.
              </p>
            </CardFooter>
          )}
        </Card>

        <section aria-labelledby="compare-heading" className="flex flex-col gap-3">
          <h2 id="compare-heading" className="px-1 text-lg font-semibold">
            {prev ? `${formatDate(prev.date)} 회차와 비교` : "오늘의 감상"}
          </h2>
          {compared.map((id) => (
            <Card key={id} size="sm">
              <CardHeader>
                <CardTitle className="text-base font-semibold">{numberLabel(show, id)}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <Entry label={formatDate(record.date)} texts={textsOf(record, id)} current />
                {prev && (
                  <>
                    <Separator />
                    <Entry label={formatDate(prev.date)} texts={textsOf(prev, id)} />
                  </>
                )}
              </CardContent>
            </Card>
          ))}
        </section>

        <Button variant="tertiary" className="w-full" onClick={onBack}>
          마이페이지로
          <ArrowRight data-icon="inline-end" strokeWidth={2} aria-hidden />
        </Button>
      </div>
    </MobileAppShell>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums">{value}</dd>
    </div>
  )
}

function Entry({ label, texts, current }: { label: string; texts: string[]; current?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <div>
        <Badge variant={current ? "default" : "secondary"}>{label}</Badge>
      </div>
      {texts.length === 0 ? (
        <p className="text-muted-foreground">기록 없음</p>
      ) : (
        texts.map((text, i) => (
          <p key={i} className="leading-relaxed whitespace-pre-line">
            {text}
          </p>
        ))
      )}
    </div>
  )
}

/* ───────────── 내 기록 ───────────── */

function RecordCard({ record, onOpen }: { record: ShowRecord; onOpen: (recordId: string) => void }) {
  const show = getShow(record.showId)
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="text-base font-semibold">
          {show.title} · {formatDate(record.date)}
          {record.time && ` ${record.time}`}
        </CardTitle>
        <CardDescription>
          {record.rating != null && (
            <span className="mb-1 flex items-center gap-1.5">
              <StarRating value={record.rating} size="size-3.5" />
              <span className="font-medium text-foreground tabular-nums">{record.rating.toFixed(1)}</span>
            </span>
          )}
          {record.cast && (
            <>
              {record.cast}
              <br />
            </>
          )}
          {show.kind === "연극" ? "항목" : "넘버"} {countRecordedNumbers(record)}개 기록
        </CardDescription>
        <CardAction>
          <DeleteRecordDialog record={record}>
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground"
              aria-label={`${show.title} ${formatDate(record.date)} 기록 삭제`}
            >
              <Trash2 strokeWidth={2} aria-hidden />
            </Button>
          </DeleteRecordDialog>
        </CardAction>
      </CardHeader>
      <CardContent>
        <p className="line-clamp-2 leading-relaxed">{record.entries[0]?.text}</p>
      </CardContent>
      <CardFooter>
        <Button variant="tertiary" className="w-full" onClick={() => onOpen(record.id)}>
          감상 비교하기
        </Button>
      </CardFooter>
    </Card>
  )
}

/** 회전 요약: 같은 공연·시즌을 여러 번 봤을 때 평균 별점과 가장 좋았던 날/아쉬웠던 날 */
function SeasonSummaryCard({ stats, onOpen }: { stats: SeasonStats; onOpen: (recordId: string) => void }) {
  const { show, season, records, rated, average, best, worst } = stats
  const showExtremes = rated >= 2 && best && worst && best.rating !== worst.rating
  const day = (label: string, record: ShowRecord) => (
    <button type="button" onClick={() => onOpen(record.id)} className="flex items-center justify-between gap-3 py-2.5 text-left">
      <span className="flex flex-col">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className="font-semibold">
          {formatDate(record.date)}
          {record.time && ` ${record.time}`}
        </span>
      </span>
      <span className="flex items-center gap-1.5">
        <StarRating value={record.rating} size="size-3.5" />
        <span className="font-semibold tabular-nums">{record.rating!.toFixed(1)}</span>
        <ChevronRight className="size-4 text-muted-foreground" strokeWidth={2} aria-hidden />
      </span>
    </button>
  )
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg font-semibold">{show.title}</CardTitle>
        <CardDescription>
          {season ? `${season.label} · ` : ""}
          {records.length}회 관람
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-1">
        {average != null ? (
          <div className="flex items-end justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-sm text-muted-foreground">
                평균 별점{rated < records.length && ` · 별점 남긴 ${rated}회 기준`}
              </span>
              <StarRating value={Math.round(average * 2) / 2} size="size-5" />
            </div>
            <span className="text-3xl font-bold tabular-nums">{average.toFixed(1)}</span>
          </div>
        ) : (
          <p className="text-muted-foreground">별점을 남기면 회차별 평균을 볼 수 있어요.</p>
        )}
        {showExtremes && (
          <div className="mt-2 flex flex-col divide-y">
            {day("가장 좋았던 날", best!)}
            {day("가장 아쉬웠던 날", worst!)}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

const GROUP_PREVIEW = 3

/** 마이페이지 맨 위 요약: 관람·작품·평균 별점·북마크와 이번 달 관람, 가장 많이 본 공연 */
function RecordsOverview({ store, onTab }: { store: StoreState; onTab: (tab: Tab) => void }) {
  const records = store.records
  const showCount = new Set(records.map((r) => r.showId)).size
  const rated = records.filter((r) => r.rating != null)
  const average = rated.length ? rated.reduce((sum, r) => sum + r.rating!, 0) / rated.length : undefined
  // 가장 많이 본 공연(같으면 최근에 본 쪽). 두 번 이상 봤을 때만 보여 준다.
  const byShow = new Map<string, number>()
  for (const r of records) byShow.set(r.showId, (byShow.get(r.showId) ?? 0) + 1)
  const latest = [...records].sort((a, b) => b.date.localeCompare(a.date))
  const top = latest.reduce<{ id: string; n: number } | undefined>((best, r) => {
    const n = byShow.get(r.showId)!
    return !best || n > best.n ? { id: r.showId, n } : best
  }, undefined)
  const thisMonth = records.filter((r) => r.date.startsWith(TODAY.slice(0, 7))).length
  const stats: { label: string; value: string; tab?: Tab }[] = [
    { label: "관람", value: `${records.length}회` },
    { label: "작품", value: `${showCount}개` },
    { label: "평균 별점", value: average != null ? average.toFixed(1) : "–" },
    { label: "북마크", value: `${store.bookmarks.length}`, tab: "bookmarks" },
  ]
  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <dl className="grid grid-cols-4 gap-2">
          {stats.map((st) => {
            const body = (
              <>
                <dt className="text-xs text-muted-foreground">{st.label}</dt>
                <dd className="text-lg font-semibold tabular-nums">{st.value}</dd>
              </>
            )
            return st.tab ? (
              <button key={st.label} type="button" onClick={() => onTab(st.tab!)} className="flex flex-col items-center gap-0.5 text-center">
                {body}
              </button>
            ) : (
              <div key={st.label} className="flex flex-col items-center gap-0.5 text-center">
                {body}
              </div>
            )
          })}
        </dl>
        {records.length > 0 && (
          <p className="border-t pt-3 text-sm text-muted-foreground">
            이번 달 <span className="font-semibold text-foreground">{thisMonth}회</span> 관람
            {top && top.n >= 2 && (
              <>
                {" · "}최다 관람 <span className="font-semibold text-foreground">「{getShow(top.id).title}」 {top.n}회</span>
              </>
            )}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

/** 저장하지 않고 닫은 관극일기. 공연 상관없이 최근에 고친 순으로 모아 바로 이어 쓰게 한다. */
function DraftList({ store, onOpenDraft }: { store: StoreState; onOpenDraft: (draftId: string) => void }) {
  const list = Object.entries(store.drafts)
    .filter(([, d]) => draftHasContent(d))
    .sort(([, a], [, b]) => (b.updatedAt ?? b.startedAt ?? 0) - (a.updatedAt ?? a.startedAt ?? 0))
  if (list.length === 0) return null
  return (
    <section aria-labelledby="drafts-title" className="flex flex-col gap-2">
      <h2 id="drafts-title" className="px-1 text-lg font-semibold">
        쓰다 만 관극일기 {list.length}
      </h2>
      {list.map(([id, draft]) => {
        const show = getShow(showIdOfDraft(id))
        const performance = findPerformance(show, draft.performanceId)
        const firstText =
          draft.custom.find((e) => e.text.trim())?.text ?? Object.values(draft.texts).find((t) => t.trim()) ??
          (draft.board ? "캐스팅보드만 찍어 둔 글이에요" : "")
        return (
          <button
            key={id}
            type="button"
            onClick={() => onOpenDraft(id)}
            className="flex items-center gap-3 rounded-xl border border-dashed border-border px-3 py-2.5 text-left"
          >
            {draft.board && (
              <div className="w-11 shrink-0">
                <BoardImage id={id} className="h-11" thumb />
              </div>
            )}
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-sm font-semibold">
                {show.title}
                <span className="font-normal text-muted-foreground"> · {performance ? formatPerformance(performance) : "날짜 미선택"}</span>
              </span>
              <span className="truncate text-sm text-muted-foreground">{firstText}</span>
              <span className="text-xs text-muted-foreground">{formatEdited(draft.updatedAt)} 수정</span>
            </span>
            <span className="shrink-0 text-sm font-medium text-primary">이어 쓰기</span>
          </button>
        )
      })}
    </section>
  )
}

function RecordsScreen({
  store,
  focusGroup,
  onExplore,
  onOpen,
  onOpenDraft,
  onTab,
  onGuide,
}: {
  store: StoreState
  /** 공연 상세의 '내 관람'에서 들어왔을 때 펼쳐 보여 줄 묶음 ("showId|seasonId") */
  focusGroup?: string | null
  onExplore: () => void
  onOpen: (recordId: string) => void
  onOpenDraft: (draftId: string) => void
  onTab: (tab: Tab) => void
  /** 작성법 안내 다시 보기 */
  onGuide: () => void
}) {
  const groups = groupRecordsBySeason(store.records)
  const keyOf = (g: SeasonStats) => `${g.show.id}|${g.season?.id ?? ""}`
  const [expanded, setExpanded] = useState<string[]>(focusGroup ? [focusGroup] : [])
  useEffect(() => {
    if (focusGroup) window.setTimeout(() => scrollToId(`records-${focusGroup}`, { instant: true }), 30)
  }, [focusGroup])
  return (
    <div className="flex flex-col gap-6 pt-4 pb-6 break-keep">
      <MobileScreenHeading>마이페이지</MobileScreenHeading>
      <AccountCard />
      <RecordsOverview store={store} onTab={onTab} />
      <DraftList store={store} onOpenDraft={onOpenDraft} />
      <h2 className="-mb-3 px-1 text-lg font-semibold">관극 기록</h2>
      {groups.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">아직 남긴 기록이 없어요</CardTitle>
            <CardDescription className="leading-relaxed">
              {store.bookmarks.length > 0
                ? `북마크한 후기 ${store.bookmarks.length}개가 있어요. 공연을 보고 관극일기를 쓸 때 이 후기들이 기억을 떠올릴 힌트가 돼요.`
                : "관람 전에 마음에 드는 후기를 북마크해 두면, 나중에 관극일기를 쓰기 전 기억할 수 있는 힌트가 돼요."}
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button className="w-full" onClick={onExplore}>
              공연 둘러보기
            </Button>
          </CardFooter>
        </Card>
      ) : (
        <div className="flex flex-col gap-8">
          {groups.map((g) => {
            const key = keyOf(g)
            // 한 번만 본 공연은 요약 없이 기록 카드만. 두 번 이상(회전)부터 요약 카드를 위에 둔다.
            if (g.records.length === 1) return <div key={key} id={`records-${key}`}><RecordCard record={g.records[0]} onOpen={onOpen} /></div>
            const open = expanded.includes(key)
            const list = open ? g.records : g.records.slice(0, GROUP_PREVIEW)
            return (
              <section key={key} id={`records-${key}`} className="flex flex-col gap-3" aria-label={`${g.show.title} 관람 기록`}>
                <SeasonSummaryCard stats={g} onOpen={onOpen} />
                {list.map((record) => (
                  <RecordCard key={record.id} record={record} onOpen={onOpen} />
                ))}
                {g.records.length > GROUP_PREVIEW && (
                  <Button
                    variant="secondary"
                    className="w-full"
                    onClick={() => setExpanded(open ? expanded.filter((k) => k !== key) : [...expanded, key])}
                  >
                    {open ? "접기" : `${g.records.length}회 기록 모두 보기`}
                  </Button>
                )}
              </section>
            )
          })}
        </div>
      )}
      <FollowList store={store} />
      <MyPageFooter onGuide={onGuide} />
    </div>
  )
}

/* ───────────── 북마크함 ───────────── */

/** 한 공연에 북마크한 후기를 넘버 순서대로. 공연 보러 가기 전에 쭉 읽어 보는 용도 */
function savedOf(show: Show, store: StoreState) {
  const saved = show.reviews.filter((review) => store.bookmarks.includes(review.id))
  // 넘버에 묶이지 않은 후기(연극 등)는 맨 앞에 따로 모은다.
  const loose = saved.filter((review) => !show.numbers.some((n) => n.id === review.numberId))
  const byNumber = show.numbers
    .map((number) => ({ number, reviews: saved.filter((review) => review.numberId === number.id) }))
    .filter((g) => g.reviews.length > 0)
  return { saved, loose, byNumber }
}

function BookmarksScreen({ store, onExplore }: { store: StoreState; onExplore: () => void }) {
  const nav = useContext(NavCtx)
  const groups = shows.map((show) => ({ show, ...savedOf(show, store) })).filter((g) => g.saved.length > 0)

  return (
    <div className="flex flex-col gap-6 pt-4 pb-6 break-keep">
      <MobileScreenHeading>북마크함</MobileScreenHeading>
      {groups.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">아직 북마크한 후기가 없어요</CardTitle>
            <CardDescription className="leading-relaxed">
              공연 전에 다른 관객의 후기를 북마크하면, 나중에 관극일기를 쓰기 전 기억할 수 있는 힌트가 돼요.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button className="w-full" onClick={onExplore}>
              후기 둘러보기
            </Button>
          </CardFooter>
        </Card>
      ) : (
        <section aria-labelledby="bm-shows" className="flex flex-col gap-2">
          <h2 id="bm-shows" className="px-1 text-lg font-semibold">
            공연별 모음
          </h2>
          <ul className="flex flex-col gap-2">
            {groups.map(({ show, saved, byNumber }) => (
              <li key={show.id}>
                <button
                  type="button"
                  onClick={() => nav.openBookmarks(show.id)}
                  className="flex w-full items-center gap-3 rounded-2xl bg-muted/60 p-2.5 text-left"
                >
                  <div className="w-12 shrink-0 [&_span]:hidden">
                    <ShowPoster show={show} />
                  </div>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate font-semibold">{show.title}</span>
                    <span className="text-sm text-muted-foreground">
                      북마크 {saved.length}개{byNumber.length > 0 && ` · ${show.kind === "연극" ? "장면" : "넘버"} ${byNumber.length}개`}
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" strokeWidth={2} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <TasteProfile />
      <SimilarReviewers store={store} title="나와 맞는 관객" />
    </div>
  )
}

/** 공연별 북마크 모음: 저장한 후기만 넘버 순서대로 쭉 읽는다. 맨 아래에서 바로 관극일기로. */
function BookmarkCollectionScreen({ show, store }: { show: Show; store: StoreState }) {
  const nav = useContext(NavCtx)
  // 화면을 연 동안에는 북마크를 해제해도 목록에서 바로 빠지지 않게, 연 시점의 목록을 기준으로 한다.
  const [ids] = useState(() => store.bookmarks)
  const { saved, loose, byNumber } = savedOf(show, { ...store, bookmarks: ids })
  return (
    <MobileAppShell
      title="북마크 모아 보기"
      leading={
        <MobileToolbarButton aria-label="뒤로" onClick={() => window.history.back()}>
          <ChevronLeft strokeWidth={2} />
        </MobileToolbarButton>
      }
    >
      <div className="flex flex-col gap-6 pt-2 pb-6 break-keep">
        <div className="flex items-center gap-3 px-1">
          <div className="w-14 shrink-0 [&_span]:hidden">
            <ShowPoster show={show} />
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <h1 className="truncate text-xl font-bold">{show.title}</h1>
            <p className="text-sm text-muted-foreground">
              북마크 {saved.length}개 · 공연 보러 가기 전에 쭉 읽어 보세요
            </p>
          </div>
        </div>
        {saved.length === 0 && <p className="px-1 text-muted-foreground">이 공연에 북마크한 후기가 없어요.</p>}
        {loose.length > 0 && (
          <div className="flex flex-col">
            {loose.map((review) => (
              <ReviewCard key={review.id} review={review} show={show} store={store} />
            ))}
          </div>
        )}
        {byNumber.map(({ number, reviews }) => (
          <section key={number.id} aria-labelledby={`bmc-${number.id}`} className="flex flex-col">
            <h2
              id={`bmc-${number.id}`}
              className="sticky top-0 z-10 bg-background/95 px-1 py-2 text-base font-semibold backdrop-blur"
            >
              {numberName(number)}
              {number.titleEn && <span lang="en" className="block text-xs font-normal text-muted-foreground">{number.titleEn}</span>}
            </h2>
            {reviews.map((review) => (
              <ReviewCard key={review.id} review={review} show={show} store={store} />
            ))}
          </section>
        ))}
        {saved.length > 0 && (
          <Button size="md" className="w-full" onClick={() => nav.openWrite(show.id)}>
            <NotebookPen data-icon="inline-start" strokeWidth={2} aria-hidden />
            관람 후 관극일기 쓰기
          </Button>
        )}
      </div>
    </MobileAppShell>
  )
}

/* ───────────── 내 정보 (계정) ───────────── */

/** 로그인 상태. 로그인했으면 계정 한 줄, 아니면 가입·로그인 안내 */
function AccountCard() {
  const user = useAuthUser()
  if (user === undefined) {
    return (
      <p aria-busy="true" className="px-1 text-sm text-muted-foreground">
        로그인 상태를 확인하고 있어요
      </p>
    )
  }
  if (user) {
    return (
      <div className="flex flex-col gap-0.5 px-1">
        <p className="truncate font-semibold">{user.email}</p>
        <p className="text-sm text-muted-foreground">
          {user.created_at && `${new Date(user.created_at).toLocaleDateString("ko-KR")} 가입`}
          {user.email_confirmed_at ? " · 이메일 확인 완료" : " · 이메일 확인 전"}
        </p>
      </div>
    )
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base font-semibold">로그인하고 기록을 이어가세요</CardTitle>
        <CardDescription className="leading-relaxed">
          이메일로 가입하면 다른 기기에서도 같은 계정으로 로그인할 수 있어요.
        </CardDescription>
      </CardHeader>
      <CardFooter className="gap-2">
        <Button asChild className="flex-1">
          <Link href="/signup">회원가입</Link>
        </Button>
        <Button asChild variant="tertiary" className="flex-1">
          <Link href="/login">로그인</Link>
        </Button>
      </CardFooter>
    </Card>
  )
}

function FollowList({ store }: { store: StoreState }) {
  const nav = useContext(NavCtx)
  return (
    <section aria-labelledby="follows-title" className="flex flex-col gap-2">
      <h2 id="follows-title" className="px-1 text-lg font-semibold">
        팔로우한 관객 {store.follows.length > 0 && <span className="text-base font-medium text-muted-foreground">{store.follows.length}</span>}
      </h2>
      {store.follows.length === 0 ? (
        <p className="px-1 text-sm leading-relaxed text-muted-foreground">
          후기 작성자의 프로필에서 팔로우하면, 취향이 맞는 관객을 여기서 다시 찾을 수 있어요.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {store.follows.map((author) => (
            <Button key={author} size="sm" variant="outline" onClick={() => nav.openProfile(author)}>
              {author}
            </Button>
          ))}
        </div>
      )}
    </section>
  )
}

/** 마이페이지 맨 아래: 작성법 다시 보기, 로그아웃 */
function MyPageFooter({ onGuide }: { onGuide: () => void }) {
  const user = useAuthUser()
  const [pending, setPending] = useState(false)
  return (
    <div className="flex flex-col divide-y rounded-xl bg-muted/60">
      <button type="button" onClick={onGuide} className="flex items-center justify-between px-4 py-3 text-left">
        관극일기 작성법 다시 보기
        <ChevronRight className="size-4 text-muted-foreground" strokeWidth={2} aria-hidden />
      </button>
      {user && (
        <button
          type="button"
          disabled={pending}
          onClick={async () => {
            setPending(true)
            await signOut()
            setPending(false)
          }}
          className="flex items-center gap-2 px-4 py-3 text-left text-muted-foreground"
        >
          <LogOut className="size-4" strokeWidth={2} aria-hidden />
          {pending ? "로그아웃 중…" : "로그아웃"}
        </button>
      )}
    </div>
  )
}
