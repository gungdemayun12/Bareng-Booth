import { useEffect } from 'react'

const BASE_TITLE = 'BarengBooth : photobooth online gratis'

/** Set judul tab; tanpa cleanup agar tidak bertabrakan antar halaman. */
export function usePageTitle(title?: string): void {
  useEffect(() => {
    document.title = title ? `${title} · BarengBooth` : BASE_TITLE
  }, [title])
}
