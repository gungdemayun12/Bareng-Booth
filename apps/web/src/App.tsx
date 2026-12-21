import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { SiteLayout } from './components/SiteChrome'
import { AppPlaceholder } from './pages/AppPlaceholder'
import { CreateRoom } from './pages/CreateRoom'
import { JoinRoom } from './pages/JoinRoom'
import { Landing } from './pages/Landing'
import { Legal } from './pages/Legal'
import { NotFound } from './pages/NotFound'
import { AdminPlaceholder, InvitePlaceholder, SharePlaceholder } from './pages/Placeholders'
import { RoomLobby } from './pages/RoomLobby'
import { SoloStudio } from './pages/SoloStudio'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [pathname])
  return null
}

/** Rute lama `/gabung/:code` diarahkan ke rute PRD `/ruang/gabung/:code`. */
function LegacyJoinRedirect() {
  const { code } = useParams<{ code: string }>()
  return <Navigate to={code ? `/ruang/gabung/${code}` : '/ruang/gabung'} replace />
}

export function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route element={<SiteLayout />}>
          {/* Sitemap mengikuti PRD §13.2 */}
          <Route index element={<Landing />} />
          <Route path="solo" element={<SoloStudio />} />
          <Route path="ruang/baru" element={<CreateRoom />} />
          <Route path="ruang/gabung" element={<JoinRoom />} />
          <Route path="ruang/gabung/:code" element={<JoinRoom />} />
          <Route path="ruang/:code" element={<RoomLobby />} />
          <Route path="undangan/:token" element={<InvitePlaceholder />} />
          <Route path="masuk" element={<AppPlaceholder />} />
          <Route path="daftar" element={<AppPlaceholder />} />
          <Route path="app" element={<AppPlaceholder />} />
          <Route path="app/teman" element={<AppPlaceholder />} />
          <Route path="app/galeri" element={<AppPlaceholder />} />
          <Route path="app/galeri/:id" element={<AppPlaceholder />} />
          <Route path="app/pengaturan" element={<AppPlaceholder />} />
          <Route path="g/:slug" element={<SharePlaceholder />} />
          <Route path="admin" element={<AdminPlaceholder />} />
          <Route path="syarat" element={<Legal slug="syarat" />} />
          <Route path="privasi" element={<Legal slug="privasi" />} />

          {/* Redirect rute lama agar tautan yang sudah tersebar tidak 404 */}
          <Route path="buat" element={<Navigate to="/ruang/baru" replace />} />
          <Route path="gabung" element={<Navigate to="/ruang/gabung" replace />} />
          <Route path="gabung/:code" element={<LegacyJoinRedirect />} />
          <Route path="aplikasi" element={<Navigate to="/app" replace />} />
          <Route path="legal/privasi" element={<Navigate to="/privasi" replace />} />
          <Route path="legal/ketentuan" element={<Navigate to="/syarat" replace />} />

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
