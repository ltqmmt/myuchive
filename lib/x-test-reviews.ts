import type { AudienceReview } from "@/lib/show-data"

/* [테스트 전용 · 공개 배포 전 삭제] X @doublepd_twt 님의 공개 게시물에서 짧게 발췌한 글.
   지울 때: 이 파일과 show-data.ts의 doublepdTestReviews 참조 두 줄을 지우면 된다.
   전문은 옮기지 않고 원문 링크를 함께 둔다. 좋아요·북마크 수는 2026-12-20에 본 원문 값이다.
   커튼콜·무대인사 글은 따로 둘 넘버가 없어 피날레에 붙였다. */
const base = { numberId: "ttc-30", author: "더블피디", watchedOn: "11.17", source: "x" } as const
const url = (id: string) => `https://x.com/doublepd_twt/status/${id}`

export const doublepdTestReviews: AudienceReview[] = [
  { ...base, id: "ttc-x-1", tone: "like", likes: 5, bookmarks: 1, sourceUrl: url("2123972678856167633"), body: "단 오르기 전 다짐하듯 한숨 푹 내쉬어서 어깨가 내려가네ㅠㅠ …" },
  { ...base, id: "ttc-x-2", tone: "like", likes: 11, bookmarks: 1, sourceUrl: url("2122694968364167565"), body: "공연하면서 울컥울컥했다고 얘기하다가 또 울컥하는 중 🥺" },
  { ...base, id: "ttc-x-3", tone: "info", likes: 9, bookmarks: 1, sourceUrl: url("2122722979637551160"), body: "… 은성이 우선 잠시... 하고 원래 앉아달라고 하려는 것 같은? …" },
]
