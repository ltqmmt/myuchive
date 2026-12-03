import { extraReviewRows } from "@/lib/review-data"

export type MusicalNumber = {
  id: string
  order: number
  /** 막 구분 (1막/2막). 없으면 막 구분 없이 보여준다. */
  act?: 1 | 2
  /** 출처의 넘버 번호(예: 1-8B). 있으면 순번 대신 보여준다. */
  code?: string
  title: string
  /** 이 넘버에 등장하는 인물(출처 표기 그대로). 있으면 제목 옆 토글로 보여준다. */
  characters?: string
  scene: string
  /** 이 넘버를 들어 볼 수 있는 유튜브 영상(공식 MV·프레스콜·방송 무대 위주) */
  youtube?: { id: string; title: string }
}

/** 정보(호불호 없는 사실 기록) / 호(좋았음) / 불호(아쉬웠음) */
export type Tone = "info" | "like" | "dislike"

export type AudienceReview = {
  id: string
  numberId: string
  author: string
  /** 관람일 MM.DD */
  watchedOn: string
  body: string
  /** 후기 출처. "x"면 X(트위터)에서 가져온 글, "sample"이면 화면 확인용으로 만든 예시 글. 둘 다 작게 표시한다. */
  source?: "x" | "sample"
  tone?: Tone
  /** 어느 시즌의 후기인지. 없으면 가장 최근 시즌 */
  seasonId?: string
  /** 다른 관객들이 누른 좋아요·북마크 수 (예시 값) */
  likes: number
  bookmarks: number
}

type ReviewSeed = Omit<AudienceReview, "likes" | "bookmarks">

type ShowSeed = Omit<Show, "reviews"> & { reviews: ReviewSeed[] }

export type Show = {
  id: string
  title: string
  venue: string
  /** 오늘 공연 시간 */
  todayLabel: string
  cast?: string
  /** 공연 기간(YYYY-MM-DD). 없으면 예시 공연 기간(RUN)을 쓴다. */
  run?: { start: string; end: string }
  /** 포스터 이미지 경로(public 기준). 없으면 색과 제목으로 만든 임시 포스터 */
  poster?: string
  /** 시즌(초연·재연…) 목록, 오래된 순. 시즌마다 공연장·기간·출연진·후기가 다르다. */
  seasons?: Season[]
  /** withSeason으로 고른 시즌 */
  season?: Season
  /** 공연 분류. 연극은 넘버가 없어 후기·기록을 공연 전체 단위로 다룬다. */
  kind: "뮤지컬" | "연극"
  numbers: MusicalNumber[]
  reviews: AudienceReview[]
}

export type Season = {
  id: string
  label: string
  venue: string
  run: { start: string; end: string }
  original?: string
  director?: string
  /** 역할별 배우. 없으면 공연 기본 캐스팅(castRoles)을 쓴다 */
  cast?: { role: string; actors: string[] }[]
}

/** 고른 시즌(없으면 가장 최근 시즌)의 공연장·기간·출연진·후기로 바꾼 공연 */
export function withSeason(show: Show, seasonId?: string): Show {
  const list = show.seasons
  if (!list?.length) return show
  const latest = list[list.length - 1]
  const season = list.find((s) => s.id === seasonId) ?? latest
  return {
    ...show,
    season,
    venue: season.venue,
    run: season.run,
    reviews: show.reviews.filter((r) => (r.seasonId ?? latest.id) === season.id),
  }
}

/** 넘버와 묶이지 않은 공연 전체 감상 */
export const WHOLE_SHOW = "all"

export type RecordEntry = {
  /** 넘버 id 또는 WHOLE_SHOW */
  numberId: string
  text: string
  /** 작성할 때 보였던 단서. own은 직접 작성하기로 추가한 감상 */
  clue: "bookmark" | "own"
  tone?: Tone
}

export type ShowRecord = {
  id: string
  showId: string
  date: string
  /** 관람한 회차 시간 HH:MM */
  time?: string
  cast?: string
  entries: RecordEntry[]
  durationSec: number
}

export const TODAY = "2026-11-12"

/* 모든 공연 데이터(넘버 구성, 장면 설명, 관객 후기)는 화면 확인용 예시입니다. */

// 넘버 구성(한국 공연 기준 1막·2막 넘버 제목과 번호): 한국어 위키백과 「엘리자벳 (뮤지컬)」 (CC BY-SA 4.0)
// 장면 설명은 같은 문서의 줄거리를 바탕으로 새로 요약한 것이고, 관객 후기는 예시 문장이다.
const elisabeth: ShowSeed = {
  id: "elisabeth",
  title: "엘리자벳",
  venue: "블루스퀘어 우리은행홀",
  poster: "/posters/elisabeth.webp",
  todayLabel: "11월 12일 (목) 19:30",
  // 시즌 전환 확인용 예시 시즌. 공연장·기간·출연진은 예시 값이다.
  seasons: [
    {
      id: "el-2024",
      label: "2024 (예시)",
      venue: "예시 공연장 A",
      run: { start: "2024-10-27", end: "2024-12-13" },
      cast: [
        { role: "엘리자벳", actors: ["서지안", "민하윤"] },
        { role: "죽음", actors: ["유건우", "한도결"] },
        { role: "루케니", actors: ["백승호"] },
      ],
    },
    { id: "el-2026", label: "2026", venue: "블루스퀘어 우리은행홀", run: { start: "2026-10-27", end: "2026-12-13" } },
  ],
  kind: "뮤지컬",
  numbers: [
    {
      id: "el-1-0",
      order: 1,
      act: 1,
      code: "1-0",
      title: "프롤로그",
      characters: "루이지 루케니, 대공비 소피, 프란츠 요제프, 루돌프, 루도비카, 에스터하지 백작부인, 죽음 외",
      scene: "엘리자벳 암살 혐의로 100년째 재판을 받는 루케니가, 황후는 스스로 죽음을 원했다며 그 시대의 죽은 자들을 증인으로 깨운다.",
    },
    {
      id: "el-1-1",
      order: 2,
      act: 1,
      code: "1-1",
      title: "당신처럼",
      characters: "엘리자벳, 막스 공작, 루이지 루케니, 가정 교사",
      scene: "자유분방한 소녀 엘리자벳이 아버지 막스 공작처럼 얽매이지 않고 살고 싶다고 노래한다.",
    },
    {
      id: "el-1-2",
      order: 3,
      act: 1,
      code: "1-2",
      title: "모두 반가워요",
      characters: "루도비카, 엘리자벳, 루이지 루케니 외",
      scene: "바이에른 공작 가문에 친척들이 모여 인사를 나누고, 높은 곳에서 떨어진 엘리자벳 앞에 죽음이 처음 나타나 그녀를 살려 보낸다.",
    },
    {
      id: "el-1-3",
      order: 5,
      act: 1,
      code: "1-3",
      title: "신이시여 지키소서 우리 젊은 황제",
      characters: "프란츠 요제프, 대공비 소피, 루이지 루케니 외",
      scene: "젊은 황제 프란츠 요제프가 어머니 조피의 영향 아래 국정을 처리하며 청원과 판결을 내린다.",
    },
    {
      id: "el-1-4",
      order: 6,
      act: 1,
      code: "1-4",
      title: "계획이란 소용없어",
      characters: "대공비 소피, 루이지 루케니, 프란츠 요제프, 엘리자벳, 루도비카, 헬레네",
      scene: "언니 헬레네와의 맞선 자리에서 프란츠 요제프가 뜻밖에 엘리자벳에게 마음을 빼앗긴다.",
    },
    {
      id: "el-1-5",
      order: 7,
      act: 1,
      code: "1-5",
      title: "날 혼자 두지 말아요",
      characters: "엘리자벳, 프란츠 요제프",
      scene: "프란츠 요제프와 엘리자벳이 서로에게 의지하자고 약속하는 사랑의 듀엣.",
    },
    {
      id: "el-1-6",
      order: 8,
      act: 1,
      code: "1-6",
      title: "모든 질문은 던져졌다",
      characters: "루이지 루케니 외",
      scene: "두 사람의 결혼식이 치러지지만, 축복 속에 불길한 예감이 스며든다.",
    },
    {
      id: "el-1-7a",
      order: 9,
      act: 1,
      code: "1-7a",
      title: "그녀는 여기 어울리지 않아",
      characters: "대공비 소피, 막스 공작 외",
      scene: "결혼 축하 무도회에서 조피와 귀족들이 새 황후를 못마땅하게 수군거린다.",
    },
    {
      id: "el-1-7b",
      youtube: { id: "KitAVWNdFvA", title: "노민우 - '마지막 춤' MV (EMK MUSICAL)" },
      order: 10,
      act: 1,
      code: "1-7b",
      title: "마지막 춤",
      characters: "죽음 외",
      scene: "무도회에 죽음이 나타나 엘리자벳에게 마지막 춤은 결국 자신의 것이라고 경고한다.",
    },
    {
      id: "el-1-7c",
      order: 11,
      act: 1,
      code: "1-7c",
      title: "사랑과 구경꾼들",
      characters: "엘리자벳, 프란츠 요제프, 루이지 루케니",
      scene: "신혼의 사적인 순간마저 궁정 사람들의 시선과 참견 속에 놓인다.",
    },
    {
      id: "el-1-8a",
      order: 12,
      act: 1,
      code: "1-8a",
      title: "황후는 빛나야 해",
      characters: "대공비 소피, 엘리자벳, 에스터하지 백작부인, 프란츠 요제프 외",
      scene: "조피가 엘리자벳에게 황후로서 지켜야 할 엄격한 규칙과 일과를 강요한다.",
    },
    {
      id: "el-1-8b",
      youtube: { id: "Mok6CAFYwNk", title: "이지혜 - '나는 나만의 것' MV (EMK MUSICAL)" },
      order: 13,
      act: 1,
      code: "1-8b",
      title: "나는 나만의 것",
      characters: "엘리자벳",
      scene: "궁정의 규칙에 지친 엘리자벳이 누구의 소유도 아닌 자신으로 살겠다고 선언한다.",
    },
    {
      id: "el-1-9a",
      order: 14,
      act: 1,
      code: "1-9a",
      title: "결혼의 정거장들",
      characters: "엘리자벳, 프란츠 요제프, 대공비 소피, 루이지 루케니",
      scene: "결혼 생활의 세월이 흐르고, 아이들의 양육을 두고 엘리자벳과 조피의 갈등이 깊어진다.",
    },
    {
      id: "el-1-9b",
      order: 15,
      act: 1,
      code: "1-9b",
      title: "데브레첸",
      characters: "엘리자벳 외",
      scene: "황제 부부가 헝가리를 방문하지만 그곳 사람들의 냉담한 반응을 마주한다.",
    },
    {
      id: "el-1-9c",
      order: 16,
      act: 1,
      code: "1-9c",
      title: "그림자는 길어지고",
      characters: "죽음",
      scene: "헝가리에서 비극을 겪은 뒤 죽음이 다시 엘리자벳 곁에 모습을 드러내고, 그림자가 짙어진다.",
    },
    {
      id: "el-1-10",
      order: 17,
      act: 1,
      code: "1-10",
      title: "행복한 종말",
      scene: "빈의 카페에서 시민들이 제국의 앞날을 냉소적으로 이야기한다.",
    },
    {
      id: "el-1-11",
      order: 18,
      act: 1,
      code: "1-11",
      title: "어린애든 아니든",
      scene: "황태자 루돌프의 교육을 두고 엘리자벳과 조피가 대립한다.",
    },
    {
      id: "el-1-12",
      order: 19,
      act: 1,
      code: "1-12",
      title: "엘리자벳, 문을 열어주오",
      scene: "닫힌 문 앞에서 프란츠 요제프가 엘리자벳에게 간청하고, 엘리자벳은 자신의 조건을 내건다.",
    },
    {
      id: "el-1-13",
      order: 20,
      act: 1,
      code: "1-13",
      title: "밀크",
      scene: "굶주린 빈의 민중이 사치스러운 황실을 향해 분노하고, 루케니가 그 불만을 부추긴다.",
    },
    {
      id: "el-1-14",
      order: 21,
      act: 1,
      code: "1-14",
      title: "황후께선 외모를 가꾸신다",
      scene: "시녀들에 둘러싸인 엘리자벳이 아름다움을 가꾸는 의식을 치른다.",
    },
    {
      id: "el-1-15",
      order: 22,
      act: 1,
      code: "1-15",
      title: "나는 나만의 것 (REPRISE)",
      scene: "자신의 뜻을 관철한 엘리자벳이 눈부신 모습으로 나타나며 1막이 끝난다.",
    },
    {
      id: "el-2-1a",
      order: 23,
      act: 2,
      code: "2-1A",
      title: "키치",
      scene: "2막이 열리면 루케니가 황후의 기념품을 팔며 그녀의 이미지를 비꼰다.",
    },
    {
      id: "el-2-1b",
      order: 24,
      act: 2,
      code: "2-1B",
      title: "엘젠",
      scene: "헝가리 대관식에서 엘리자벳이 민중의 환호를 받는다.",
    },
    {
      id: "el-2-2",
      order: 25,
      act: 2,
      code: "2-2",
      title: "내가 춤추고 싶을 때",
      scene: "승리에 들뜬 엘리자벳이 죽음과 맞서며 이제는 자신이 원할 때 춤추겠다고 말한다.",
    },
    {
      id: "el-2-3",
      order: 26,
      act: 2,
      code: "2-3",
      title: "엄마 어디 있어요",
      scene: "외로운 어린 루돌프가 엄마를 찾고, 죽음이 친구처럼 그에게 다가온다.",
    },
    {
      id: "el-2-4a",
      order: 27,
      act: 2,
      code: "2-4A",
      title: "간주 1",
      scene: "장면을 잇는 짧은 간주.",
    },
    {
      id: "el-2-4b",
      order: 28,
      act: 2,
      code: "2-4B",
      title: "우리냐, 그녀냐",
      scene: "커져가는 엘리자벳의 영향력에 위기감을 느낀 조피와 측근들이 그녀를 견제할 계략을 꾸민다.",
    },
    {
      id: "el-2-5",
      order: 29,
      act: 2,
      code: "2-5",
      title: "내숭 따윈 집어치워요",
      scene: "조피 측의 계략으로 황제가 유흥가에 이끌려 간다.",
    },
    {
      id: "el-2-6",
      order: 30,
      act: 2,
      code: "2-6",
      title: "전염병",
      scene: "엘리자벳이 남편의 외도로 병을 얻었다는 사실을 알게 되고, 죽음이 다시 그녀를 유혹한다.",
    },
    {
      id: "el-2-7a",
      order: 31,
      act: 2,
      code: "2-7A",
      title: "벨라리아",
      scene: "엘리자벳과 끝내 화해하지 못한 조피가 홀로 지난 세월을 돌아본다.",
    },
    {
      id: "el-2-7b",
      order: 32,
      act: 2,
      code: "2-7B",
      title: "혼란한 시절들",
      scene: "궁정을 떠난 엘리자벳이 쉬지 않고 유럽 곳곳을 떠돈다.",
    },
    {
      id: "el-2-8a",
      order: 33,
      act: 2,
      code: "2-8A",
      title: "정신병원",
      scene: "엘리자벳이 정신병원을 방문해 환자들을 마주한다.",
    },
    {
      id: "el-2-8b",
      order: 34,
      act: 2,
      code: "2-8B",
      title: "아무것도",
      scene: "자신을 황후라 믿는 환자를 본 엘리자벳이 차라리 그녀가 더 자유롭다고 털어놓는다.",
    },
    {
      id: "el-2-9",
      order: 35,
      act: 2,
      code: "2-9",
      title: "아버지의 분노",
      scene: "정치적 견해가 다른 루돌프를 프란츠 요제프가 엄하게 꾸짖는다.",
    },
    {
      id: "el-2-10a",
      order: 36,
      act: 2,
      code: "2-10A",
      title: "그림자는 길어지고 (REPRISE)",
      scene: "죽음이 어른이 된 루돌프에게 다가가 아버지에게 맞서도록 부추긴다.",
    },
    {
      id: "el-2-10b",
      order: 37,
      act: 2,
      code: "2-10B",
      title: "음모",
      scene: "루돌프가 반정부 세력과 손잡은 사실이 드러난다.",
    },
    {
      id: "el-2-11a",
      order: 38,
      act: 2,
      code: "2-11A",
      title: "당신처럼 (REPRISE)",
      scene: "1막의 '당신처럼'이 다시 불리며 지나간 시간을 돌아보게 한다.",
    },
    {
      id: "el-2-11b",
      order: 39,
      act: 2,
      code: "2-11B",
      title: "내가 당신의 거울이라면",
      scene: "궁지에 몰린 루돌프가 어머니에게 도움을 청하지만 엘리자벳은 그를 외면한다.",
    },
    {
      id: "el-2-12",
      order: 40,
      act: 2,
      code: "2-12",
      title: "죽음의 춤",
      scene: "절망한 루돌프가 죽음의 품에서 생을 마감한다.",
    },
    {
      id: "el-2-13",
      order: 41,
      act: 2,
      code: "2-13",
      title: "추도곡",
      scene: "아들을 잃은 엘리자벳이 관 앞에서 무너져 슬픔과 후회를 쏟아낸다.",
    },
    {
      id: "el-2-14a",
      order: 42,
      act: 2,
      code: "2-14A",
      title: "나의 새로운 상품",
      scene: "루케니가 상복 차림 황후의 기념품을 새 상품이라며 팔기 시작한다.",
    },
    {
      id: "el-2-14b",
      order: 43,
      act: 2,
      code: "2-14B",
      title: "행복은 너무도 멀리에",
      scene: "늙은 프란츠 요제프와 엘리자벳이 끝내 가까워질 수 없는 서로를 노래한다.",
    },
    {
      id: "el-2-15",
      order: 44,
      act: 2,
      code: "2-15",
      title: "질문들은 던져졌다 (REPRISE)",
      scene: "프란츠 요제프의 악몽 속에서 죽음과 대면하고, 죽음이 루케니에게 칼을 건넨다.",
    },
    {
      id: "el-2-16a",
      order: 45,
      act: 2,
      code: "2-16A",
      title: "암살",
      scene: "제네바에서 루케니가 엘리자벳을 찌른다.",
    },
    {
      id: "el-2-16b",
      order: 46,
      act: 2,
      code: "2-16B",
      title: "베일은 떨어지고",
      scene: "엘리자벳이 마침내 죽음을 받아들이고 그의 품에 안기며 막이 내린다.",
    },
  ],
  reviews: [
    { id: "el-r1", numberId: "el-1-0", author: "합스부르크", watchedOn: "11.07", body: "3층 첫 줄에 앉아 막이 열리길 기다렸다. 프롤로그에서 죽은 이들이 하나둘 일어나는데, 오늘은 루케니 목소리가 유난히 거칠어서 시작부터 긴장됐다. 오늘 관극은 길게 가겠구나 싶었다." },
    { id: "el-r2", numberId: "el-1-2", author: "토드의그림자", watchedOn: "11.11", body: "죽음이 처음 등장할 때 엘리자벳 쪽으로 손을 뻗다가 거두는 동작이 있다. 이 손짓이 마지막 장면에서 다시 나온다." },
    { id: "el-r3", numberId: "el-1-7b", author: "빈의밤", watchedOn: "11.05", body: "무도회 장면에서 다른 인물들이 멈추고 두 사람만 움직이는 순간이 있는데, 그때 바닥 조명 색이 바뀐다." },
    { id: "el-r4", numberId: "el-1-15", author: "합스부르크", watchedOn: "11.07", body: "1막 마지막 넘버. 마지막 음을 끌 때 무대 뒤 거울에 비친 모습까지 보이도록 각도가 잡혀 있다. 인터미션 내내 이 장면이 머릿속에서 떠나지 않았다." },
    { id: "el-r5", numberId: "el-2-1a", author: "3층의자", watchedOn: "11.10", body: "키치 할 때 객석 통로까지 내려온다. 통로석이면 기념품 받는 연기에 같이 참여하게 될 수도." },
    { id: "el-r6", numberId: "el-1-8b", author: "빈의밤", watchedOn: "11.05", body: "1막에서 가장 기다리는 넘버. 노래 중간 숨 고르는 구간에서 객석이 같이 숨을 참는 게 느껴진다." },
    { id: "el-r7", numberId: "el-2-2", author: "토드의그림자", watchedOn: "11.11", body: "두 사람이 무대 양쪽에서 시작해 점점 가까워지는 동선. 마지막에 엘리자벳이 먼저 등을 돌린다." },
    { id: "el-r8", numberId: "el-2-11b", author: "3층의자", watchedOn: "11.10", body: "루돌프가 손을 내밀 때 엘리자벳이 반 박자 늦게 고개를 돌린다. 그 반 박자가 이 장면의 전부." },
    { id: "el-r9", numberId: "el-2-13", author: "합스부르크", watchedOn: "11.07", body: "추도곡에서 조명이 관 하나만 남기고 전부 꺼진다. 2막에서 가장 조용한데 가장 크게 울린다. 이쯤에서 이미 눈물이 났다." },
    { id: "el-r10", numberId: "el-2-16b", author: "빈의밤", watchedOn: "11.05", body: "마지막 장면은 1층보다 2층에서 볼 때 무대 바닥 조명 모양이 더 잘 보인다." },
  ],
}

const deathNote: ShowSeed = {
  id: "death-note",
  title: "데스노트",
  venue: "예시 공연장 B",
  poster: "/posters/death-note.webp",
  todayLabel: "11월 12일 (목) 20:00",
  kind: "뮤지컬",
  numbers: [
    {
      id: "dn-1",
      order: 1,
      title: "정의는 어디에",
      scene: "모범생 라이토가 범죄가 처벌받지 않는 세상에 대한 회의를 털어놓는다.",
    },
    {
      id: "dn-2",
      youtube: { id: "LVAiAzfuwbA", title: "박정윤 - 데스노트 (2025 DIMF 뮤지컬스타, 채널A)" },
      order: 2,
      title: "데스노트",
      scene: "사신 류크가 떨어뜨린 노트를 라이토가 줍고, 노트의 규칙을 알게 된다.",
    },
    {
      id: "dn-3",
      order: 3,
      title: "놈의 마음속으로",
      scene: "탐정 L이 키라의 정체를 추리하며 상대의 생각을 따라 들어간다.",
    },
    {
      id: "dn-4",
      order: 4,
      title: "테니스 시합",
      scene: "라이토와 L이 테니스 경기를 하며 서로의 속내를 떠본다.",
    },
    {
      id: "dn-5",
      order: 5,
      title: "마지막 게임",
      scene: "라이토와 L의 대결이 끝을 향해 가고, 한 사람이 쓰러진다.",
    },
  ],
  reviews: [
    { id: "dn-r1", numberId: "dn-2", author: "사과는류크", watchedOn: "11.08", body: "노트를 처음 읽을 때 무대 뒤 스크린에 규칙이 한 줄씩 떠오른다. 2층에서 보면 글자가 더 잘 보인다." },
    { id: "dn-r2", numberId: "dn-3", author: "단것좋아", watchedOn: "11.06", body: "L이 의자 위에 웅크린 자세를 넘버 내내 유지한다. 손가락으로 무릎을 두드리는 박자가 반주랑 맞는다." },
    { id: "dn-r3", numberId: "dn-4", author: "코트사이드", watchedOn: "11.11", body: "테니스 장면은 조명이 공 역할을 한다. 공이 넘어갈 때마다 빛이 반대편으로 옮겨가니 시선 따라가 보세요." },
    { id: "dn-r4", numberId: "dn-5", author: "사과는류크", watchedOn: "11.08", body: "마지막 장면에서 류크가 노트에 뭔가를 적는 소리가 마이크로 크게 들린다. 그 소리가 끝이다." },
  ],
}

const sweeneyTodd: ShowSeed = {
  id: "sweeney-todd",
  title: "스위니토드",
  venue: "예시 공연장 C",
  poster: "/posters/sweeney-todd.webp",
  todayLabel: "11월 12일 (목) 19:00",
  kind: "뮤지컬",
  numbers: [
    {
      id: "st-1",
      order: 1,
      title: "스위니 토드의 발라드",
      scene: "앙상블이 이발사 스위니 토드의 이야기를 예고하며 막을 연다.",
    },
    {
      id: "st-2",
      order: 2,
      title: "런던 최악의 파이",
      scene: "파이 가게 주인 러빗 부인이 손님이 없는 가게와 형편없는 파이를 넋두리한다.",
    },
    {
      id: "st-3",
      order: 3,
      title: "나의 친구들",
      scene: "토드가 되찾은 면도칼들을 꺼내 들고 오랜 친구를 대하듯 노래한다.",
    },
    {
      id: "st-4",
      youtube: { id: "we-T980NCko", title: "신성록·린아 - 프레스콜 'Epiphany'" },
      order: 4,
      title: "에피파니",
      scene: "복수의 기회를 놓친 토드가 분노를 터뜨리며 모든 사람을 향한 복수를 결심한다.",
    },
    {
      id: "st-5",
      order: 5,
      title: "어 리틀 프리스트",
      scene: "러빗 부인이 섬뜩한 사업 아이디어를 내고, 두 사람이 농담을 주고받으며 1막을 마친다.",
    },
    {
      id: "st-6",
      order: 6,
      title: "내가 곁에 있는 한",
      scene: "토비아스가 러빗 부인을 지키겠다고 약속하며 순수한 마음을 노래한다.",
    },
  ],
  reviews: [
    { id: "st-r1", numberId: "st-1", author: "플리트가", watchedOn: "11.06", body: "발라드 마지막에 호루라기 같은 날카로운 소리가 울리는데, 이 소리가 극 중 장면 전환마다 반복된다." },
    { id: "st-r2", numberId: "st-2", author: "파이한조각", watchedOn: "11.11", body: "반죽을 실제로 치대고 밀가루가 객석 앞줄까지 날린다. 오늘은 바퀴벌레 잡는 동작을 두 번 했다." },
    { id: "st-r3", numberId: "st-4", author: "이발소2층", watchedOn: "11.10", body: "에피파니 때 토드가 객석 쪽으로 걸어 나와 앞줄 관객을 한 명씩 본다. 1층 앞쪽이면 눈 마주칠 각오를." },
    { id: "st-r4", numberId: "st-5", author: "파이한조각", watchedOn: "11.11", body: "직업별 파이 농담을 주고받을 때 애드리브가 매 회차 다르다. 오늘은 관객 웃음 때문에 한 번 멈췄다." },
  ],
}

// 기본 정보: NOL 티켓 공연 페이지, 톱스타뉴스(2026.11.17) 보도. 원작 알렉시 미샬릭.
// 연극이라 넘버가 없다. 후기는 공연 전체(WHOLE_SHOW) 단위로 둔다.
const intraMuros: ShowSeed = {
  id: "intra-muros",
  title: "인트라 무로스",
  venue: "충무아트센터 중극장 블랙",
  poster: "/posters/intra-muros.webp",
  todayLabel: "11월 12일 (목) 20:00",
  run: { start: "2026-11-10", end: "2027-02-14" },
  kind: "연극",
  seasons: [
    {
      id: "im-2026",
      label: "초연",
      venue: "충무아트센터 중극장 블랙",
      run: { start: "2026-11-10", end: "2027-02-14" },
      original: "Alexis Michalik",
      director: "김태형",
      cast: [
        { role: "앙쥬", actors: ["이석준", "오대석", "김도빈"] },
        { role: "케빈", actors: ["최석진", "정재환", "박두호"] },
        { role: "알리스", actors: ["홍나현", "유낙원", "이정화"] },
        { role: "리샤르", actors: ["김재범", "오정택", "안창용"] },
        { role: "쟌느", actors: ["한수림", "오유민", "이서현"] },
      ],
    },
  ],
  numbers: [],
  // 화면 확인용 예시 후기. 실제 관객 글이 아니며 화면에 '예시 후기'로 표시된다.
  // 공개된 작품 정보(교도소 연극 수업, 키네틱 조명, 바닥 라인 조명, 120분, 17세 이상)만 바탕으로 썼고 배우 평가는 넣지 않았다.
  reviews: [
    { id: "im-r1", numberId: WHOLE_SHOW, author: "교도소가침실", watchedOn: "11.12", tone: "info", source: "sample", body: "무대가 거의 비어 있고 의자 몇 개가 전부다. 천장의 키네틱 조명이 내려오고 올라가면서 교도소가 되었다가 집이 되었다가 한다. 조명이 공간을 다 만든다." },
    { id: "im-r2", numberId: WHOLE_SHOW, author: "블랙석", watchedOn: "11.14", tone: "like", source: "sample", body: "연극 수업 첫날 장면에서 객석을 수감자 쪽으로 대하는 순간이 있다. 나도 수업을 듣는 사람이 된 느낌이라 첫 10분부터 빨려 들어갔다." },
    { id: "im-r3", numberId: WHOLE_SHOW, author: "앙쥬의축제", watchedOn: "11.15", tone: "like", source: "sample", body: "앙쥬의 과거 회상에서 축제 장면이 나올 때 키네틱 조명이 전구 줄처럼 늘어진다. 밝은데 슬픈 장면이라 조명이 더 아프게 느껴졌다." },
    { id: "im-r4", numberId: WHOLE_SHOW, author: "중극장블랙", watchedOn: "11.16", tone: "info", source: "sample", body: "바닥을 가로지르는 라인 조명이 인물 사이의 거리를 보여 준다. 두 사람 사이 선이 끊길 때 대사보다 먼저 관계가 바뀐 게 보인다. 1층 뒷줄이나 2층이면 바닥 선이 잘 보인다." },
    { id: "im-r5", numberId: WHOLE_SHOW, author: "케빈편", watchedOn: "11.18", tone: "like", source: "sample", body: "케빈이 처음엔 수업을 비웃다가 조금씩 대사를 따라 하는 과정이 좋았다. 웃기다가 갑자기 조용해지는 장면 전환이 많다." },
    { id: "im-r6", numberId: WHOLE_SHOW, author: "의자다섯개", watchedOn: "11.19", tone: "info", source: "sample", body: "의자 배치가 장면마다 바뀌는데 그게 곧 공간 전환이다. 의자 위치를 기억해 두면 지금이 현재인지 과거인지 헷갈리지 않는다." },
    { id: "im-r7", numberId: WHOLE_SHOW, author: "극중극러버", watchedOn: "11.20", tone: "like", source: "sample", body: "극중극 구조라 수업에서 연기하는 장면과 실제 과거가 겹친다. 어느 순간 연습이 아니라 진짜 고백이 되는데, 그 경계가 무너지는 장면에서 소름." },
    { id: "im-r8", numberId: WHOLE_SHOW, author: "두시간", watchedOn: "11.21", tone: "dislike", source: "sample", body: "120분 인터미션 없이 가는데 중반에 수업 장면이 반복되는 구간이 조금 길게 느껴졌다. 후반 몰입은 좋았지만 중간 템포는 아쉬움." },
    { id: "im-r9", numberId: WHOLE_SHOW, author: "블랙석", watchedOn: "11.22", tone: "info", source: "sample", body: "17세 이상 관람가. 과거 이야기가 꽤 무거운 편이라 관람 전에 줄거리 정도는 알고 가면 좋겠다." },
    { id: "im-r10", numberId: WHOLE_SHOW, author: "리샤르의수업", watchedOn: "11.23", tone: "like", source: "sample", body: "리샤르가 수업을 이끄는 장면들이 극의 리듬을 잡는다. 대사가 많은 인물인데 수업 장면마다 객석을 향해 말하는 시선이 있어서 계속 집중하게 된다." },
    { id: "im-r11", numberId: WHOLE_SHOW, author: "쟌느쪽좌석", watchedOn: "11.25", tone: "info", source: "sample", body: "알리스와 쟌느가 교도소 밖 사람으로 등장하는데, 과거 장면에서는 다른 인물을 연기하기도 한다. 소품과 의상이 바뀌는 걸 보면 지금 누구를 연기하는지 알기 쉽다." },
    { id: "im-r12", numberId: WHOLE_SHOW, author: "교도소가침실", watchedOn: "11.26", tone: "like", source: "sample", body: "두 번째 관극. 처음엔 놓쳤던 복선이 첫 수업 대사에 다 있었다. 재관람하면 앙쥬가 처음 한 말이 다르게 들린다." },
    { id: "im-r13", numberId: WHOLE_SHOW, author: "조명파", watchedOn: "11.27", tone: "like", source: "sample", body: "키네틱 조명이 교도소 창살처럼 일렬로 내려오는 장면이 있다. 포스터의 빛줄기가 무대에서 그대로 재현되는 순간이라 반가웠다." },
    { id: "im-r14", numberId: WHOLE_SHOW, author: "시야러", watchedOn: "11.28", tone: "dislike", source: "sample", body: "1층 앞쪽 사이드는 천장 조명 변화가 잘 안 보인다. 이 작품은 조명이 공간을 다 만드니까 가운데 블록이나 조금 뒤를 추천." },
    { id: "im-r15", numberId: WHOLE_SHOW, author: "앙쥬의축제", watchedOn: "11.30", tone: "like", source: "sample", body: "마지막 수업 장면에서 앙쥬가 과거를 마주하는데, 조명이 처음 장면과 같은 위치로 돌아온다. 처음과 끝이 이어지는 구조라 여운이 길다." },
    { id: "im-r16", numberId: WHOLE_SHOW, author: "케빈편", watchedOn: "12.01", tone: "info", source: "sample", body: "공연장이 신당역 근처라 끝나고 지하철까지 가깝다. 커튼콜 촬영 가능 여부는 회차마다 공지를 확인하자." },
  ],
}

function hash(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

/** 예시 후기를 합치고, 좋아요·북마크 수 예시 값을 붙인다. */
function build(seed: ShowSeed): Show {
  const extra: ReviewSeed[] = (extraReviewRows[seed.id] ?? []).map(([numberId, author, watchedOn, body], i) => ({
    id: `${seed.id}-x${i + 1}`,
    numberId,
    author,
    watchedOn,
    body,
  }))
  const reviews = [...seed.reviews, ...extra].map((r) => {
    const h = hash(r.id)
    const likes = 4 + (h % 236)
    // 정보/호/불호도 예시 값. 대략 다섯 개 중 하나는 불호, 하나는 정보로 둔다.
    const t = (h >>> 16) % 5
    const tone: Tone = r.tone ?? (t === 0 ? "dislike" : t === 1 ? "info" : "like")
    // 시즌 전환 확인용 예시: 엘리자벳 후기 일부를 이전 시즌 후기로 나눈다.
    const seasonId = r.seasonId ?? (seed.id === "elisabeth" && (h >>> 4) % 3 === 0 ? "el-2024" : undefined)
    return { ...r, tone, seasonId, likes, bookmarks: 1 + Math.floor(((h >>> 8) % 100) / 100 * likes * 0.45) }
  })
  return { ...seed, reviews }
}

export const shows: Show[] = [elisabeth, deathNote, sweeneyTodd, intraMuros].map(build)

export function numberName(number: MusicalNumber) {
  return `${number.code ?? number.order}. ${number.title}`
}

/** 막 구분이 있는 공연은 1막/2막으로 묶고, 없으면 한 묶음으로 돌려준다. */
export function groupByAct(list: MusicalNumber[]) {
  const acts = [1, 2] as const
  if (!list.some((n) => n.act)) return [{ act: undefined, numbers: list }]
  return acts.map((act) => ({ act, numbers: list.filter((n) => n.act === act) })).filter((g) => g.numbers.length > 0)
}

export function getShow(showId: string) {
  return shows.find((s) => s.id === showId) ?? shows[0]
}

/** 지난 회차에 남긴 기록 (비교용 예시 데이터) */
export const seedRecords: ShowRecord[] = [
  {
    id: "rec-1028",
    showId: "elisabeth",
    date: "2026-10-28",
    cast: "엘리자벳 한서윤 · 죽음 도하준 · 루케니 강민혁",
    durationSec: 1260,
    entries: [
      { numberId: "el-1-0", text: "프롤로그에서 죽은 이들이 일어나는 장면부터 소름이 돋았다. 루케니의 첫 대사가 인상적이었다.", clue: "own" },
      { numberId: "el-1-8b", text: "마지막 고음에서 울컥했다.", clue: "own" },
      { numberId: "el-2-13", text: "조명이 거의 꺼진 추도곡이 가장 오래 남았다.", clue: "own" },
    ],
  },
]

export function formatDate(iso: string) {
  const [, m, d] = iso.split("-")
  return `${Number(m)}월 ${Number(d)}일`
}
