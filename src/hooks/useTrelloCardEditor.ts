import { useCallback, useEffect, useRef, useState } from 'react'
import type { TrelloCard } from '../types/trello-api'
import { useEt2Autosave } from './useEt2Autosave'

function dueInputValue(due: string | null): string {
  if (!due) return ''
  const d = new Date(due)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function dueFromInput(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const d = new Date(trimmed)
  if (Number.isNaN(d.getTime())) return null
  return d.toISOString()
}

export function useTrelloCardEditor(
  card: TrelloCard | null,
  canWrite: boolean,
  saveCard: (cardId: string, patch: { name?: string; desc?: string; due?: string | null; idList?: string }) => Promise<void>,
) {
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [dueLocal, setDueLocal] = useState('')
  const [idList, setIdList] = useState('')
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const cardIdRef = useRef<string | null>(null)

  useEffect(() => {
    if (!card) {
      cardIdRef.current = null
      setName('')
      setDesc('')
      setDueLocal('')
      setIdList('')
      setDirty(false)
      setError(null)
      return
    }
    cardIdRef.current = card.id
    setName(card.name)
    setDesc(card.desc ?? '')
    setDueLocal(dueInputValue(card.due))
    setIdList(card.idList)
    setDirty(false)
    setError(null)
  }, [card?.id, card?.name, card?.desc, card?.due, card?.idList, card])

  const markDirty = useCallback(() => setDirty(true), [])

  const save = useCallback(async () => {
    const cardId = cardIdRef.current
    if (!cardId || !canWrite) return
    setSaving(true)
    setError(null)
    try {
      await saveCard(cardId, {
        name: name.trim() || 'Karte',
        desc,
        due: dueFromInput(dueLocal),
        idList: idList || undefined,
      })
      setDirty(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen')
    } finally {
      setSaving(false)
    }
  }, [canWrite, desc, dueLocal, idList, name, saveCard])

  useEt2Autosave({
    enabled: canWrite && !!card,
    dirty,
    loading: saving,
    save,
    watch: [name, desc, dueLocal, idList],
  })

  return {
    name,
    desc,
    dueLocal,
    idList,
    dirty,
    saving,
    error,
    setName: (v: string) => {
      setName(v)
      markDirty()
    },
    setDesc: (v: string) => {
      setDesc(v)
      markDirty()
    },
    setDueLocal: (v: string) => {
      setDueLocal(v)
      markDirty()
    },
    setIdList: (v: string) => {
      setIdList(v)
      markDirty()
    },
    saveNow: save,
  }
}