"use client"

import { useSyncExternalStore } from "react"

import { deleteBoard, moveBoard } from "@/lib/cast-board"
import { findPerformance, pairLabel } from "@/lib/schedule"
import { getShow, seedRecords, shows, TODAY, writeSections, type RecordEntry, type Season, type Show, type ShowRecord, type Tone } from "@/lib/show-data"

export type CustomEntry = {
  id: string
  numberId: string
  text: string
  tone?: Tone
  /** 저장(북마크)한 관객 후기를 보고 떠올려 쓴 감상이면 그 후기 id */
  clueReviewId?: string
}

export type Draft = {
  texts: Record<string, string>
  custom: CustomEntry[]
  startedAt: number | null
  /** 기록 중인 회차 (공연 일정의 performance id) */
  performanceId?: string
  /** 별점 1~5 (0.5 단위) */
  rating?: number
  /** 마지막으로 고친 시각(ms) */
  updatedAt?: number
  /** 공연 전에 찍어 둔 캐스팅보드 사진이 있으면 true (사진은 기기 IndexedDB에 글 id로 저장) */
  board?: boolean
  /** 캐스팅보드를 보고 고친 오늘 캐스트. 없으면 공연 일정의 캐스트 */
  cast?: string
}

export type StoreState = {
  bookmarks: string[]
  /** 내가 좋아요한 후기 id */
  likes: string[]
  /** 내가 팔로우한 관객 닉네임 */
  follows: string[]
  records: ShowRecord[]
  /** 작성 중인(임시저장) 기록. 키는 글 id("공연id~생성시각", 예전 글은 공연id). 한 공연에 여러 개일 수 있다 */
  drafts: Record<string, Draft>
}

const STORAGE_KEY = "myuchive:v2"
const LEGACY_KEY = "myuchive:v1"

export const emptyDraft: Draft = { texts: {}, custom: [], startedAt: null }

const initialState: StoreState = {
  bookmarks: [],
  likes: [],
  follows: [],
  records: seedRecords,
  drafts: {},
}

let state: StoreState = initialState
let loaded = false
const listeners = new Set<() => void>()

/** v1(공연 1개)에 저장된 기록·북마크·작성 중인 기록을 겨울 정원 공연으로 옮긴다. */
function migrateV1(raw: string): StoreState {
  const v1 = JSON.parse(raw) as {
    bookmarks?: string[]
    records?: (Omit<ShowRecord, "showId"> & { showId?: string })[]
    draft?: Partial<Draft>
  }
  const num = (id: string) => (/^n\d+$/.test(id) ? `wg-${id.slice(1)}` : id)
  const rev = (id: string) => (/^r\d+$/.test(id) ? `wg-r${id.slice(1)}` : id)
  const records = (v1.records ?? seedRecords).map((r) => ({
    ...r,
    showId: r.showId ?? "winter-garden",
    entries: r.entries.map((e) => ({ ...e, numberId: num(e.numberId) })),
  }))
  const draft = v1.draft
  return {
    bookmarks: (v1.bookmarks ?? []).map(rev),
    likes: [],
    follows: [],
    records,
    drafts: draft
      ? {
          "winter-garden": {
            texts: Object.fromEntries(Object.entries(draft.texts ?? {}).map(([k, v]) => [num(k), v])),
            custom: (draft.custom ?? []).map((e) => ({ ...e, numberId: num(e.numberId) })),
            startedAt: draft.startedAt ?? null,
          },
        }
      : {},
  }
}

/** 엘리자벳 넘버를 1막·2막 전체 목록으로 바꾸기 전의 id를 새 id로 옮긴다. */
const ELISABETH_IDS: Record<string, string> = {
  "el-1": "el-1-0",
  "el-2": "el-1-1",
  "el-3": "el-1-2",
  "el-1-2a": "el-1-2",
  "el-1-2b": "el-1-2",
  "el-4": "el-1-7b",
  "el-5": "el-1-8b",
  "el-6": "el-2-1a",
  "el-7": "el-1-9c",
}

function migrateElisabeth(s: StoreState): StoreState {
  const map = (id: string) => ELISABETH_IDS[id] ?? id
  const draft = s.drafts.elisabeth
  return {
    ...s,
    records: s.records.map((r) =>
      r.showId === "elisabeth" ? { ...r, entries: r.entries.map((e) => ({ ...e, numberId: map(e.numberId) })) } : r,
    ),
    drafts: draft
      ? {
          ...s.drafts,
          elisabeth: {
            ...draft,
            texts: Object.fromEntries(Object.entries(draft.texts).map(([k, v]) => [map(k), v])),
            custom: draft.custom.map((e) => ({ ...e, numberId: map(e.numberId) })),
          },
        }
      : s.drafts,
  }
}

/** 삭제된 공연의 기록·작성 중인 글은 보여줄 수 없으니 정리한다. */
function dropRemovedShows(s: StoreState): StoreState {
  const known = (id: string) => shows.some((x) => x.id === id)
  return {
    ...s,
    records: s.records.filter((r) => known(r.showId)),
    drafts: Object.fromEntries(Object.entries(s.drafts).filter(([id]) => known(showIdOfDraft(id)))),
  }
}

function load() {
  if (loaded || typeof window === "undefined") return
  loaded = true
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const saved = JSON.parse(raw) as Partial<StoreState>
      state = {
        bookmarks: Array.isArray(saved.bookmarks) ? saved.bookmarks : initialState.bookmarks,
        likes: Array.isArray(saved.likes) ? saved.likes : [],
        follows: Array.isArray(saved.follows) ? saved.follows : [],
        records: Array.isArray(saved.records) ? saved.records : initialState.records,
        drafts: saved.drafts && typeof saved.drafts === "object" ? saved.drafts : {},
      }
      state = dropRemovedShows(migrateElisabeth(state))
      return
    }
    const legacy = window.localStorage.getItem(LEGACY_KEY)
    if (legacy) {
      state = dropRemovedShows(migrateV1(legacy))
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
      window.localStorage.removeItem(LEGACY_KEY)
    }
  } catch {
    state = initialState
  }
}

function setState(next: StoreState) {
  state = next
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // 저장소를 쓸 수 없어도 화면은 메모리 상태로 계속 동작한다.
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot() {
  load()
  return state
}

function getServerSnapshot() {
  return initialState
}

export function useRecordStore() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

/** 글 id에서 공연 id를 꺼낸다. 예전 글은 키가 곧 공연 id다. */
export function showIdOfDraft(draftId: string) {
  return draftId.split("~")[0]
}

/** 새 관극일기의 글 id. 첫 내용이 들어가는 순간 저장된다. */
export function newDraftId(showId: string) {
  return `${showId}~${Date.now()}`
}

export function draftOf(store: StoreState, draftId: string): Draft {
  return store.drafts[draftId] ?? emptyDraft
}

/** 이 공연의 임시저장 글(글이 한 줄이라도 있는 것), 최근에 고친 순 */
export function draftsOfShow(store: StoreState, showId: string) {
  return Object.entries(store.drafts)
    .filter(([id, d]) => showIdOfDraft(id) === showId && draftHasContent(d))
    .map(([id, draft]) => ({ id, draft }))
    .sort((a, b) => (b.draft.updatedAt ?? b.draft.startedAt ?? 0) - (a.draft.updatedAt ?? a.draft.startedAt ?? 0))
}

function updateDraft(draftId: string, update: (draft: Draft) => Draft) {
  setState({ ...state, drafts: { ...state.drafts, [draftId]: { ...update(draftOf(state, draftId)), updatedAt: Date.now() } } })
}

export function deleteDraft(draftId: string) {
  if (!state.drafts[draftId]) return
  if (state.drafts[draftId].board) deleteBoard(draftId).catch(() => {})
  const drafts = { ...state.drafts }
  delete drafts[draftId]
  setState({ ...state, drafts })
}

/** 글을 하나도 쓰지 않은 채 닫은 글은 목록에 남기지 않는다. */
export function discardEmptyDraft(draftId: string) {
  const d = state.drafts[draftId]
  if (d && !draftHasContent(d)) deleteDraft(draftId)
}

/** 공연 전에 캐스팅보드를 찍으면 그 회차로 관극일기를 미리 시작해 둔다. 사진은 호출한 쪽에서 글 id로 저장한다. */
export function startBoardDraft(showId: string, performanceId: string, cast?: string): string {
  const id = newDraftId(showId)
  setState({
    ...state,
    drafts: { ...state.drafts, [id]: { ...emptyDraft, performanceId, cast, board: true, updatedAt: Date.now() } },
  })
  return id
}

export function setDraftCast(draftId: string, cast: string | undefined) {
  updateDraft(draftId, (d) => ({ ...d, cast }))
}

export function toggleBookmark(reviewId: string) {
  const has = state.bookmarks.includes(reviewId)
  setState({
    ...state,
    bookmarks: has ? state.bookmarks.filter((id) => id !== reviewId) : [...state.bookmarks, reviewId],
  })
}

export function toggleFollow(author: string) {
  const has = state.follows.includes(author)
  setState({ ...state, follows: has ? state.follows.filter((a) => a !== author) : [...state.follows, author] })
}

export function toggleLike(reviewId: string) {
  const has = state.likes.includes(reviewId)
  setState({ ...state, likes: has ? state.likes.filter((id) => id !== reviewId) : [...state.likes, reviewId] })
}

export function setDraftPerformance(draftId: string, performanceId: string) {
  if (draftOf(state, draftId).performanceId === performanceId) return
  updateDraft(draftId, (d) => ({ ...d, performanceId }))
}

export function setDraftRating(draftId: string, rating: number | undefined) {
  updateDraft(draftId, (d) => ({ ...d, rating }))
}

export function startDraft(draftId: string) {
  if (draftOf(state, draftId).startedAt != null) return
  updateDraft(draftId, (d) => ({ ...d, startedAt: Date.now() }))
}

export function setDraftText(draftId: string, numberId: string, text: string) {
  updateDraft(draftId, (d) => ({ ...d, texts: { ...d.texts, [numberId]: text } }))
}

export function addCustomEntry(draftId: string, numberId: string) {
  const entry: CustomEntry = { id: `own-${Date.now()}`, numberId, text: "" }
  updateDraft(draftId, (d) => ({ ...d, startedAt: d.startedAt ?? Date.now(), custom: [...d.custom, entry] }))
  return entry.id
}

export function updateCustomEntry(draftId: string, id: string, patch: Partial<Omit<CustomEntry, "id">>) {
  updateDraft(draftId, (d) => ({ ...d, custom: d.custom.map((e) => (e.id === id ? { ...e, ...patch } : e)) }))
}

export function removeCustomEntry(draftId: string, id: string) {
  updateDraft(draftId, (d) => ({ ...d, custom: d.custom.filter((e) => e.id !== id) }))
}

export function draftHasText(draft: Draft) {
  return Object.values(draft.texts).some((t) => t.trim()) || draft.custom.some((e) => e.text.trim())
}

/** 글이나 캐스팅보드 중 하나라도 있으면 임시저장 글로 남긴다(저장 버튼은 글이 있어야 켜진다). */
export function draftHasContent(draft: Draft) {
  return draftHasText(draft) || !!draft.board
}

export function saveDraft(draftId: string, clueFor: (numberId: string) => RecordEntry["clue"]): string {
  const showId = showIdOfDraft(draftId)
  const show = getShow(showId)
  const draft = draftOf(state, draftId)
  const entries: RecordEntry[] = writeSections(show)
    .map((n) => ({ numberId: n.id, text: (draft.texts[n.id] ?? "").trim(), clue: clueFor(n.id) }))
    .filter((entry) => entry.text.length > 0)
  const own: RecordEntry[] = draft.custom
    .map((e) => ({ numberId: e.numberId, text: e.text.trim(), clue: "own" as const, tone: e.tone }))
    .filter((entry) => entry.text.length > 0)
  entries.push(...own)
  const startedAt = draft.startedAt ?? Date.now()
  const performance = findPerformance(show, draft.performanceId)
  const record: ShowRecord = {
    id: `rec-${Date.now()}`,
    showId,
    date: performance?.date ?? TODAY,
    time: performance?.time,
    cast: draft.cast ?? (performance ? pairLabel(performance) : show.cast),
    rating: draft.rating,
    entries,
    durationSec: Math.max(1, Math.round((Date.now() - startedAt) / 1000)),
    board: draft.board || undefined,
  }
  if (draft.board) moveBoard(draftId, record.id).catch(() => {})
  const drafts = { ...state.drafts }
  delete drafts[draftId]
  // 북마크는 그대로 둔다. 작성 화면에서만 단서가 사라진다.
  setState({ ...state, records: [record, ...state.records], drafts })
  return record.id
}

export function deleteRecord(recordId: string) {
  if (state.records.find((r) => r.id === recordId)?.board) deleteBoard(recordId).catch(() => {})
  setState({ ...state, records: state.records.filter((r) => r.id !== recordId) })
}

export function countRecordedNumbers(record: ShowRecord) {
  const show = getShow(record.showId)
  const sections = writeSections(show)
  return new Set(record.entries.map((e) => e.numberId).filter((id) => sections.some((n) => n.id === id))).size
}

export function countChars(record: ShowRecord) {
  return record.entries.reduce((sum, entry) => sum + entry.text.length, 0)
}

/* ───────────── 회전 통계: 같은 공연·같은 시즌의 관람 기록 ───────────── */

/** 기록 날짜가 속한 시즌. 기간 안에 없으면 그 날짜 이전에 시작한 가장 최근 시즌. 시즌이 없는 공연이면 undefined */
export function seasonOfRecord(show: Show, record: Pick<ShowRecord, "date">): Season | undefined {
  const list = show.seasons
  if (!list?.length) return undefined
  return (
    list.find((s) => s.run.start <= record.date && record.date <= s.run.end) ??
    [...list].reverse().find((s) => s.run.start <= record.date) ??
    list[0]
  )
}

export type SeasonStats = {
  show: Show
  season?: Season
  /** 이 시즌의 관람 기록(최근 순) */
  records: ShowRecord[]
  /** 별점을 남긴 관람 수 */
  rated: number
  average?: number
  best?: ShowRecord
  worst?: ShowRecord
}

export function seasonStats(records: ShowRecord[], showId: string, seasonId?: string): SeasonStats {
  const show = getShow(showId)
  const list = records
    .filter((r) => r.showId === showId && seasonOfRecord(show, r)?.id === seasonId)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
  const rated = list.filter((r) => r.rating != null)
  const average = rated.length ? rated.reduce((sum, r) => sum + r.rating!, 0) / rated.length : undefined
  // 같은 점수면 더 최근 관람을 고른다(list가 최근 순이라 처음 만난 것).
  const pick = (better: (a: number, b: number) => boolean) =>
    rated.reduce<ShowRecord | undefined>((top, r) => (!top || better(r.rating!, top.rating!) ? r : top), undefined)
  const season = list[0] ? seasonOfRecord(show, list[0]) : show.seasons?.find((s) => s.id === seasonId)
  return {
    show,
    season,
    records: list,
    rated: rated.length,
    average,
    best: pick((a, b) => a > b),
    worst: pick((a, b) => a < b),
  }
}

/** 내 기록 전체를 공연·시즌별로 묶는다. 가장 최근에 본 묶음이 먼저. */
export function groupRecordsBySeason(records: ShowRecord[]): SeasonStats[] {
  const keys = new Map<string, { showId: string; seasonId?: string }>()
  for (const r of [...records].sort((a, b) => b.date.localeCompare(a.date))) {
    const seasonId = seasonOfRecord(getShow(r.showId), r)?.id
    const key = `${r.showId}|${seasonId ?? ""}`
    if (!keys.has(key)) keys.set(key, { showId: r.showId, seasonId })
  }
  return [...keys.values()].map(({ showId, seasonId }) => seasonStats(records, showId, seasonId))
}
