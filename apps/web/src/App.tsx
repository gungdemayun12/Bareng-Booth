import { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { SiteLayout } from './components/SiteChrome'
import { Landing } from './pages/Landing'

const AppAccount = lazy(() => import('./pages/AppAccount').then((m) => ({ default: m.AppAccount })))
const CreateRoom = lazy(() => import('./pages/CreateRoom').then((m) => ({ default: m.CreateRoom })))
const JoinRoom = lazy(() => import('./pages/JoinRoom').then((m) => ({ default: m.JoinRoom })))
const Legal = lazy(() => import('./pages/Legal').then((m) => ({ default: m.Legal })))
const NotFound = lazy(() => import('./pages/NotFound').then((m) => ({ default: m.NotFound })))
const RoomLobby = lazy(() => import('./pages/RoomLobby').then((m) => ({ default: m.RoomLobby })))
const SoloStudio = lazy(() => import('./pages/SoloStudio').then((m) => ({ default: m.SoloStudio })))
const ThemeLanding = lazy(() =>
  import('./pages/ThemeLanding').then((m) => ({ default: m.ThemeLanding })),
)
const SharePage = lazy(() => import('./pages/SharePage').then((m) => ({ default: m.SharePage })))
const InvitePage = lazy(() => import('./pages/InvitePage').then((m) => ({ default: m.InvitePage })))
const FriendsPage = lazy(() =>
  import('./pages/FriendsPage').then((m) => ({ default: m.FriendsPage })),
)
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
)
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })))
const RemoteShutter = lazy(() =>
  import('./pages/RemoteShutter').then((m) => ({ default: m.RemoteShutter })),
)

function RouteFallback() {
  return (
    <div className="container-page flex min-h-[50vh] items-center justify-center py-12">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-coral border-t-transparent" />
    </div>
  )
}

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
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route element={<SiteLayout />}>
            {/* Sitemap mengikuti PRD §13.2 */}
            <Route index element={<Landing />} />
            <Route path="solo" element={<SoloStudio />} />
            <Route path="ruang/baru" element={<CreateRoom />} />
            <Route path="ruang/gabung" element={<JoinRoom />} />
            <Route path="ruang/gabung/:code" element={<JoinRoom />} />
            <Route path="ruang/:code" element={<RoomLobby />} />
            <Route path="tema/:slug" element={<ThemeLanding />} />
            <Route path="remote/:code" element={<RemoteShutter />} />
            <Route path="undangan/:token" element={<InvitePage />} />
            <Route path="masuk" element={<AppAccount />} />
            <Route path="daftar" element={<AppAccount />} />
            <Route path="app" element={<AppAccount />} />
            <Route path="app/teman" element={<FriendsPage />} />
            <Route path="app/galeri" element={<AppAccount />} />
            <Route path="app/galeri/:id" element={<AppAccount />} />
            <Route path="app/pengaturan" element={<SettingsPage />} />
            <Route path="g/:slug" element={<SharePage />} />
            <Route path="admin" element={<AdminPage />} />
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
      </Suspense>
    </BrowserRouter>
  )
}
