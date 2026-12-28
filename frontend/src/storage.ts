// A browser can forbid a page to store anything. Everything still works then, but a choice is
// forgotten when the page closes.

export function readSaved(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Nothing to do, see above.
  }
}
