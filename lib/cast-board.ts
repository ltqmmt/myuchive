"use client"

import { useEffect, useState } from "react"

/*
 * 캐스팅보드 사진. 사진은 커서 localStorage(5MB 남짓)에 넣으면 금방 넘치므로
 * 이 기기의 IndexedDB에 따로 둔다. 키는 임시저장 글 id, 저장한 뒤에는 기록 id.
 */

const DB = "myuchive-boards"
const STORE = "boards"
const MAX_SIDE = 1600

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const req = fn(tx.objectStore(STORE))
    tx.oncomplete = () => resolve(req ? req.result : undefined)
    tx.onerror = () => reject(tx.error)
  })
}

const listeners = new Set<(id: string) => void>()
const changed = (id: string) => listeners.forEach((l) => l(id))

/** 폰 카메라 원본(수 MB)을 긴 변 1600px JPEG로 줄인다. 캐스팅보드 글씨는 이 정도면 충분히 읽힌다. */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("사진을 줄이지 못했어요"))), "image/jpeg", 0.82),
  )
}

export async function saveBoard(id: string, blob: Blob) {
  await run("readwrite", (s) => s.put(blob, id))
  changed(id)
}

export async function deleteBoard(id: string) {
  await run("readwrite", (s) => s.delete(id))
  changed(id)
}

/** 임시저장 글을 기록으로 저장할 때 사진도 기록 id로 옮긴다. */
export async function moveBoard(from: string, to: string) {
  const blob = await run<Blob>("readonly", (s) => s.get(from))
  if (!blob) return
  await saveBoard(to, blob)
  await deleteBoard(from)
}

/** 사진의 화면용 주소. 없으면 null, 읽는 중이면 undefined */
export function useBoardUrl(id: string | null | undefined) {
  const [url, setUrl] = useState<string | null | undefined>(undefined)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const onChange = (changedId: string) => changedId === id && setVersion((v) => v + 1)
    listeners.add(onChange)
    return () => {
      listeners.delete(onChange)
    }
  }, [id])
  useEffect(() => {
    if (!id) return
    let objectUrl: string | null = null
    let alive = true
    run<Blob>("readonly", (s) => s.get(id))
      .then((blob) => {
        if (!alive) return
        objectUrl = blob ? URL.createObjectURL(blob) : null
        setUrl(objectUrl)
      })
      .catch(() => alive && setUrl(null))
    return () => {
      alive = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [id, version])
  return id ? url : null
}
