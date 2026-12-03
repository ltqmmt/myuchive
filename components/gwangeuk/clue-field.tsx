"use client"

import { useId } from "react"

import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

export type Clue = {
  kind: "bookmark"
  text: string
  author?: string
}

type ClueFieldProps = {
  label: string
  clue?: Clue
  value: string
  onChange: (value: string) => void
  onFocus?: () => void
}

/**
 * 비어 있을 때만 단서를 50% 불투명도로 겹쳐 보여주는 기록 입력란.
 * 한 글자라도 쓰면 단서가 사라지고, 지우면 다시 나타난다.
 */
export function ClueField({ label, clue, value, onChange, onFocus, minRows = "min-h-40" }: ClueFieldProps & { minRows?: string }) {
  const clueId = useId()
  const showClue = !!clue && value.length === 0

  // 북마크한 후기를 입력란 안에 아주 연하게 깔아 둔다(직접 쓰는 글과 한눈에 구분되게).
  // 작성자 닉네임은 입력란 오른쪽 아래 작은 글자로. 한 글자라도 쓰면 둘 다 사라진다.
  return (
    <div className="relative">
      <Textarea
        aria-label={label}
        aria-describedby={showClue ? clueId : undefined}
        value={value}
        onFocus={onFocus}
        onChange={(event) => onChange(event.target.value)}
        className={cn(minRows, "resize-none leading-relaxed")}
      />
      <div
        id={clueId}
        className={cn(
          "pointer-events-none absolute inset-0 flex flex-col justify-between overflow-hidden border border-transparent px-[calc(.625rem+4pt)] py-[4pt] select-none",
          "transition-opacity duration-200 motion-reduce:transition-none",
          showClue ? "opacity-100" : "opacity-0",
        )}
      >
        <p className="text-base leading-relaxed text-muted-foreground/55">{clue?.text}</p>
        {clue?.author && <span className="self-end pb-1 text-xs text-muted-foreground/60">{clue.author}</span>}
      </div>
    </div>
  )
}
