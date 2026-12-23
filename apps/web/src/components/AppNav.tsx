import { NavLink } from 'react-router-dom'
import { Images, Settings, Users } from 'lucide-react'
import { cn } from '@/lib/cn'

const items = [
  { to: '/app', label: 'Galeri', icon: Images, end: true },
  { to: '/app/teman', label: 'Teman', icon: Users, end: false },
  { to: '/app/pengaturan', label: 'Pengaturan', icon: Settings, end: false },
]

/** Sub-navigasi halaman akun (`/app/*`) agar pengguna bisa berpindah antar panel. */
export function AppNav() {
  return (
    <nav aria-label="Navigasi akun" className="flex flex-wrap gap-1.5">
      {items.map((item) => {
        const Icon = item.icon
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold transition-colors',
                isActive
                  ? 'bg-ink text-paper'
                  : 'border border-line bg-surface text-ink-soft hover:bg-paper-deep/60 hover:text-ink',
              )
            }
          >
            <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
            {item.label}
          </NavLink>
        )
      })}
    </nav>
  )
}
