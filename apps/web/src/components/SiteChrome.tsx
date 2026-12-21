import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Check, Menu, Moon, Sun, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { buttonStyles } from './Button'
import { Logo, LogoLockup } from './Logo'
import { ThemeToggle } from './ThemeToggle'
import { useTheme, type Theme } from '@/lib/theme'

const navItems = [
  { to: '/solo', label: 'Studio solo' },
  { to: '/app', label: 'Galeri' },
]

const mobileNavItems = [
  { to: '/solo', label: 'Studio solo', note: 'Jepret sendiri di browser' },
  { to: '/ruang/baru', label: 'Buat room', note: 'Ajak satu orang lewat kode' },
  { to: '/ruang/gabung', label: 'Gabung room', note: 'Masukkan kode 6 huruf' },
  { to: '/app', label: 'Galeri', note: 'Akun dan riwayat foto' },
]

const mobileSecondaryLinks = [
  { to: '/privasi', label: 'Kebijakan privasi' },
  { to: '/syarat', label: 'Syarat & ketentuan' },
]

function SiteHeader() {
  const [theme, setTheme] = useTheme()
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
  const menuButtonRef = useRef<HTMLButtonElement | null>(null)
  const panelRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    setMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        menuButtonRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    const firstLink = panelRef.current?.querySelector<HTMLElement>('a, button')
    firstLink?.focus()
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  const closeMenu = (): void => {
    setMenuOpen(false)
    menuButtonRef.current?.focus()
  }

  const isLanding = pathname === '/'
  const iconButtonClass = isLanding
    ? 'border-white/30 bg-transparent text-white hover:border-white hover:bg-white/10'
    : 'border-ink/25 bg-surface text-ink hover:border-ink hover:bg-paper-deep/60'

  return (
    <header
      className={cn(
        'sticky top-0 z-40 border-b backdrop-blur-md',
        isLanding ? 'border-white/10 bg-[#0d0c12]/95' : 'border-line bg-paper/90',
      )}
    >
      <div className="container-page flex h-16 items-center justify-between gap-2">
        <Link
          to="/"
          className="flex min-w-0 shrink-0 items-center rounded-md"
          aria-label="BarengBooth, ke beranda"
        >
          <LogoLockup light={isLanding} />
        </Link>

        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 text-sm md:flex">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'rounded-full px-4 py-2.5 font-medium transition-colors',
                  isLanding
                    ? isActive
                      ? 'bg-white/15 text-white'
                      : 'text-white/75 hover:bg-white/10 hover:text-white'
                    : isActive
                      ? 'bg-paper-deep text-ink'
                      : 'text-ink-soft hover:bg-paper-deep/60 hover:text-ink',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <ThemeToggle theme={theme} onChange={setTheme} className={iconButtonClass} />
          <div className="hidden items-center gap-2 md:flex">
            <Link
              to="/ruang/gabung"
              className={
                isLanding
                  ? 'inline-flex h-11 items-center justify-center rounded-full border-2 border-white/30 px-4 text-[13px] font-semibold text-white transition-colors hover:border-white hover:bg-white/10'
                  : buttonStyles('secondary', 'sm', 'px-4')
              }
            >
              Gabung
            </Link>
            <Link
              to="/ruang/baru"
              className={
                isLanding
                  ? 'inline-flex h-11 items-center justify-center rounded-full border-2 border-[#0d0c12] bg-[#c8ff3d] px-4 text-[13px] font-semibold text-[#14101c] shadow-[0_3px_0_#000] transition-[transform,box-shadow] hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none'
                  : buttonStyles('primary', 'sm', 'px-4')
              }
            >
              Buat room
            </Link>
          </div>
          <button
            ref={menuButtonRef}
            type="button"
            aria-expanded={menuOpen}
            aria-controls="menu-seluler"
            aria-label={menuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            onClick={() => setMenuOpen((open) => !open)}
            className={cn(
              'inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 transition-colors md:hidden',
              iconButtonClass,
            )}
          >
            {menuOpen ? (
              <X size={19} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Menu size={19} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <>
          <div
            aria-hidden="true"
            className="fixed inset-x-0 bottom-0 top-16 z-30 bg-[#0b0912]/60 md:hidden"
            onClick={closeMenu}
          />
          <div
            id="menu-seluler"
            ref={panelRef}
            className="absolute inset-x-0 top-full z-40 max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-line bg-surface shadow-sticker md:hidden"
          >
            <div className="container-page flex flex-col gap-5 py-5">
              <nav aria-label="Navigasi seluler" className="flex flex-col gap-1">
                {mobileNavItems.map((item) => {
                  const active =
                    pathname === item.to || (item.to === '/app' && pathname.startsWith('/app'))
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={cn(
                        'flex min-h-14 items-center justify-between gap-3 rounded-md px-3 py-2.5 transition-colors',
                        active ? 'bg-paper-deep' : 'hover:bg-paper',
                      )}
                    >
                      <span className="flex flex-col">
                        <span className="text-[15px] font-semibold text-ink">{item.label}</span>
                        <span className="text-[12px] text-ink-soft">{item.note}</span>
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          'h-2 w-2 shrink-0 rounded-full',
                          active ? 'bg-coral' : 'bg-line',
                        )}
                      />
                    </Link>
                  )
                })}
              </nav>

              <div className="flex flex-col gap-2.5 rounded-lg border border-line bg-paper p-3">
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
                  Tampilan
                </p>
                <div
                  role="group"
                  aria-label="Pilih tema tampilan"
                  className="grid grid-cols-2 gap-2"
                >
                  {(
                    [
                      ['light', 'Terang', Sun],
                      ['dark', 'Gelap', Moon],
                    ] as Array<[Theme, string, typeof Sun]>
                  ).map(([value, label, Icon]) => {
                    const active = theme === value
                    return (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setTheme(value)}
                        className={cn(
                          'inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border-2 text-[13px] font-semibold transition-colors',
                          active
                            ? 'border-ink bg-ink text-paper'
                            : 'border-field/60 bg-surface text-ink-soft hover:border-ink hover:text-ink',
                        )}
                      >
                        <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                        {label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-[13px]">
                {mobileSecondaryLinks.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="inline-flex min-h-11 items-center text-ink-soft underline decoration-line underline-offset-4 hover:text-ink"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </header>
  )
}

function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line bg-paper-deep/40">
      <div className="container-page grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-[1.25fr_0.6fr_0.6fr_0.9fr]">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <Logo className="h-8 w-8" />
            <span className="font-display text-base font-semibold">BarengBooth</span>
          </div>
          <p className="max-w-[28ch] text-[13px] leading-relaxed text-ink-soft">
            Photobooth online gratis untuk kamu dan satu orang favoritmu. Tanpa install, tanpa akun
            untuk mulai.
          </p>
        </div>

        <FooterColumn title="Mulai">
          <FooterLink to="/solo">Studio solo</FooterLink>
          <FooterLink to="/ruang/baru">Buat room</FooterLink>
          <FooterLink to="/ruang/gabung">Gabung dengan kode</FooterLink>
        </FooterColumn>

        <FooterColumn title="Lainnya">
          <FooterLink to="/app">Akun &amp; galeri</FooterLink>
          <FooterLink to="/privasi">Kebijakan privasi</FooterLink>
          <FooterLink to="/syarat">Syarat &amp; ketentuan</FooterLink>
        </FooterColumn>

        <div className="text-[13px] leading-relaxed text-ink-soft">
          <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">
            Tanpa ribet
          </p>
          <ul className="mt-3 flex flex-col gap-2">
            {['Tanpa install aplikasi', 'Tanpa login untuk mulai', 'Tanpa watermark'].map(
              (item) => (
                <li key={item} className="flex items-center gap-2">
                  <Check
                    size={14}
                    strokeWidth={2}
                    aria-hidden="true"
                    className="shrink-0 text-mint-deep"
                  />
                  {item}
                </li>
              ),
            )}
          </ul>
        </div>
      </div>

      <div className="container-page flex flex-col gap-2 border-t border-line py-5 text-[12px] text-ink-soft sm:flex-row sm:items-center sm:justify-between">
        <p>
          © {new Date().getFullYear()} BarengBooth. Dibuat untuk kesenangan, bukan untuk dijual.
        </p>
        <p>Simpan hasil fotomu sendiri, ya. Kami tidak menjual datamu.</p>
      </div>
    </footer>
  )
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">{title}</p>
      <ul className="mt-3 flex flex-col gap-2 text-[13px]">{children}</ul>
    </div>
  )
}

function FooterLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <li>
      <Link
        to={to}
        className="inline-flex min-h-11 items-center text-ink-soft transition-colors hover:text-coral-deep sm:min-h-0"
      >
        {children}
      </Link>
    </li>
  )
}

export function SiteLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  )
}
