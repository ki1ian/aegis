import { create } from 'zustand'

interface OpenLog {
  isOpen: boolean
  /** What to look for right away. */
  text: string
}

export const LOG_CLOSED: OpenLog = { isOpen: false, text: '' }

export const useOpenLog = create<OpenLog>()(() => LOG_CLOSED)

export function openEventLog(text = '') {
  useOpenLog.setState({ isOpen: true, text })
}

export function closeEventLog() {
  useOpenLog.setState(LOG_CLOSED)
}
