import { useEffect, useEffectEvent } from 'react'
import { create } from 'zustand'
import { readSaved, save } from '../storage.ts'

export interface Shortcut {
  /** The keys as the browser calls them, letters in lower case. */
  keys: string[]
  /** What is printed on the keys. */
  shown: string[]
  /** What it does, in a word or two. */
  does: string
  /** Left out if the browser does this by itself. Returns false if the key was not meant for it. */
  run?: () => void | false
}

const STORAGE_KEY = 'aegis.shortcuts'

/**
 * Whether single letters and signs do something. Someone who controls the computer by voice or hits
 * keys by accident can turn them off (WCAG 2.1.4).
 */
export const useLetterKeys = create<{ on: boolean }>()(() => ({
  on: readSaved(STORAGE_KEY) !== 'off',
}))

export function turnLetterKeys(on: boolean) {
  useLetterKeys.setState({ on })
  save(STORAGE_KEY, on ? 'on' : 'off')
}

/** Whether a shortcut is a letter or a sign, and not a key such as Escape. */
export const isLetter = ({ keys }: Shortcut) => keys[0].length === 1

/** Listens to the whole page. A panel that uses a key itself comes first. */
export function useShortcuts(shortcuts: Shortcut[]) {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.altKey) return
    if (event.ctrlKey || event.metaKey || isTaken(event.target)) return

    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
    const shortcut = shortcuts.find(({ keys }) => keys.includes(key))
    if (!shortcut?.run) return
    if (isLetter(shortcut) && !useLetterKeys.getState().on) return
    if (shortcut.run() !== false) event.preventDefault()
  })

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])
}

/** An open dialog has the keyboard to itself, too. */
function isTaken(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    target.closest('input:not([type=radio]), textarea, select, dialog') !== null
  )
}
