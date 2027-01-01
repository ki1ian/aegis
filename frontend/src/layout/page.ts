import { flushSync } from 'react-dom'
import { create } from 'zustand'

/** The dashboard with all panels, or the map alone. */
export type Page = 'dashboard' | 'map'

/** What a phone shows one at a time. In a wider window, only the map is a page of its own. */
export type Screen = 'agents' | 'attention' | 'map' | 'activity' | 'agent'

/** The address says what is open, so that it can be saved, and the back button works. */
const HASHES: Record<Screen, string> = {
  agents: '',
  attention: '#attention',
  map: '#map',
  activity: '#activity',
  agent: '#agent',
}

const screenInAddress = () =>
  (Object.keys(HASHES) as Screen[]).find(
    (screen) => HASHES[screen] === location.hash,
  ) ?? 'agents'

const useScreenStore = create<{ screen: Screen }>()(() => ({
  screen: screenInAddress(),
}))

window.addEventListener('popstate', () =>
  useScreenStore.setState({ screen: screenInAddress() }),
)

const pageOf = ({ screen }: { screen: Screen }): Page =>
  screen === 'map' ? 'map' : 'dashboard'

export const useScreen = () => useScreenStore(({ screen }) => screen)
export const usePage = () => useScreenStore(pageOf)
export const currentScreen = () => useScreenStore.getState().screen
export const currentPage = () => pageOf(useScreenStore.getState())

export const addressOf = (screen: Screen) =>
  HASHES[screen] || location.pathname + location.search

/** Where the back button leads, or undefined if that is not a part of this app. */
const cameFrom = () => (history.state as { from?: Screen } | null)?.from

/** When this returns, the screen is there and can get the focus. */
export function openScreen(screen: Screen) {
  if (screen === currentScreen()) return
  history.pushState({ from: currentScreen() }, '', addressOf(screen))
  flushSync(() => useScreenStore.setState({ screen }))
}

/** When this returns, the page is there and can get the focus. */
export function openPage(page: Page) {
  if (page !== currentPage()) openScreen(page === 'map' ? 'map' : 'agents')
}

/** Changes the screen without a pile of steps to go back through, as people expect of a tab bar. */
export function switchScreen(screen: Screen) {
  const from = cameFrom()
  if (screen === currentScreen()) return
  if (screen === from) {
    history.back()
  } else if (currentScreen() === 'agents') {
    openScreen(screen)
  } else {
    replaceScreen(screen)
  }
}

/** Goes back to the screen before, or to the agents if the app was opened right here. */
export function leaveScreen() {
  if (cameFrom()) history.back()
  else replaceScreen('agents')
}

function replaceScreen(screen: Screen) {
  history.replaceState(history.state, '', addressOf(screen))
  useScreenStore.setState({ screen })
}
