import { flushSync } from 'react-dom'
import { create } from 'zustand'

/** The dashboard with all panels, or the map alone. */
export type Page = 'dashboard' | 'map'

/** The address says which page it is, so that it can be saved, and the back button works. */
const HASH = '#map'

const pageInAddress = (): Page => (location.hash === HASH ? 'map' : 'dashboard')

const usePageStore = create<{ page: Page }>()(() => ({ page: pageInAddress() }))

window.addEventListener('popstate', () =>
  usePageStore.setState({ page: pageInAddress() }),
)

export const usePage = () => usePageStore((state) => state.page)

export const currentPage = () => usePageStore.getState().page

/** When this returns, the page is there and can get the focus. */
export function openPage(page: Page) {
  if (page === currentPage()) return
  history.pushState(
    null,
    '',
    page === 'map' ? HASH : location.pathname + location.search,
  )
  flushSync(() => usePageStore.setState({ page }))
}
