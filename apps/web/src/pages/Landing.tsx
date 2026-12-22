import { useEffect, useRef, useState } from 'react'
import {
  Aperture,
  ArrowRight,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  DoorOpen,
  Palette,
  SlidersHorizontal,
  Timer,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { buttonStyles } from '@/components/Button'
import { HeroCollage } from '@/components/HeroCollage'
import { FramePreview } from '@/components/editor/FramePreview'
import { Card, Eyebrow, SectionHeading } from '@/components/Section'
import { FRAME_COLLECTIONS } from '@/lib/editor/collections'
import {
  BACKGROUND_COUNT,
  BORDER_COUNT,
  FILTER_COUNT,
  STICKER_COUNT,
  TEMPLATE_CATEGORIES,
  TEMPLATE_COUNT,
  TEMPLATES,
  type TemplateCategory,
} from '@/lib/editor/catalog'
import type { LayoutId } from '@barengbooth/shared'
import { LAYOUTS } from '@barengbooth/shared'

const GALLERY_LAYOUTS: LayoutId[] = [
  'strip-1x3',
  'grid-2x2',
  'strip-1x4',
  'grid-2x3',
  'duo-2x1',
  'trio-3x1',
  'quad-4x1',
  'grid-3x2',
  'strip-1x2',
  'grid-2x4',
  'grid-4x2',
  'single-4x5',
  'single-3x4',
  'single-9x16',
  'single-16x9',
]

const steps = [
  {
    icon: DoorOpen,
    title: 'Buka room',
    body: 'Buat room, salin kode 6 hurufnya, lalu kirim ke satu orang yang mau kamu ajak.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Atur gayanya',
    body: 'Pilih layout strip, jumlah jepretan, hitung mundur, dan filter. Semua bisa diubah sebelum mulai.',
  },
  {
    icon: Camera,
    title: 'Jepret dan simpan',
    body: 'Hitung mundur berjalan di dua layar sekaligus. Hasil strip langsung tersusun dan siap diunduh.',
  },
]

const features = [
  {
    icon: Aperture,
    title: `${LAYOUTS.length} layout ala bilik foto`,
    body: 'Dari strip 1×2 sampai strip 1×6, duo, trio, kuartet, grid 2×2 sampai grid 4×2, potret 3:4 dan 4:5, story 9:16, sampai lanskap 16:9.',
  },
  {
    icon: Users,
    title: 'Room untuk dua orang',
    body: 'Satu host, satu tamu. Tanpa akun untuk mulai, tanpa daftar panjang sebelum jepret.',
  },
  {
    icon: Timer,
    title: 'Hitung mundur yang sama',
    body: 'Jam room yang sama dipakai di dua layar, jadi kalian menekan jepret di detik yang sama.',
  },
  {
    icon: Palette,
    title: 'Editor tujuh langkah di browser',
    body: `${TEMPLATE_COUNT} frame, ${BACKGROUND_COUNT} latar, ${FILTER_COUNT} filter, ${STICKER_COUNT} stiker, dan ${BORDER_COUNT} bingkai. Ekspor PNG atau JPG sampai 2x tanpa watermark.`,
  },
]

const faqs = [
  {
    q: 'Beneran gratis?',
    a: 'Ya. Tidak ada langganan, tidak ada watermark tersembunyi, dan tidak ada fitur yang dikunci di balik bayar.',
  },
  {
    q: 'Harus bikin akun dulu?',
    a: 'Tidak. Kamu bisa membuat room sebagai tamu dan langsung foto. Akun Google nanti dipakai untuk menyimpan galeri lebih lama dan menambah teman.',
  },
  {
    q: 'Bisa lihat wajah teman saat foto di dalam room?',
    a: 'Bisa. Begitu pasanganmu masuk ke room yang sama, kamera kalian tampil berdampingan secara langsung (live preview) sehingga kalian bisa mengatur pose bareng sebelum dan saat hitung mundur.',
  },
  {
    q: 'Fotoku dikirim ke mana?',
    a: 'Di studio solo, foto diproses di perangkatmu sendiri. Di room berdua, foto sesi dihapus otomatis setelah 2 hari (atau bisa kamu simpan hingga 90 hari ke Galeri Akun Google).',
  },
  {
    q: 'Bisa dipakai di HP?',
    a: 'Bisa. Kamera belakang dan depan sama-sama didukung lewat kamera browser. Untuk hasil terbaik, pakai mode potret dan cahaya dari depan.',
  },
]

type GalleryTab = 'foryou' | TemplateCategory

const ctaFront = FRAME_COLLECTIONS[0]
const ctaBack = FRAME_COLLECTIONS[1]

const collectionTemplates = FRAME_COLLECTIONS.map((collection) =>
  TEMPLATES.find((template) => template.id === collection.templateId),
).filter((template): template is (typeof TEMPLATES)[number] => Boolean(template))

const forYouTemplates = [
  ...collectionTemplates,
  ...TEMPLATES.filter(
    (template) =>
      template.popular && !collectionTemplates.some((picked) => picked.id === template.id),
  ),
].slice(0, 8)

function FrameGallery() {
  const [tab, setTab] = useState<GalleryTab>('foryou')
  const railRef = useRef<HTMLUListElement | null>(null)
  const [railState, setRailState] = useState({ prev: false, next: true })

  const updateRail = (): void => {
    const rail = railRef.current
    if (!rail) return
    const maxScroll = rail.scrollWidth - rail.clientWidth
    setRailState({
      prev: rail.scrollLeft > 4,
      next: rail.scrollLeft < maxScroll - 4,
    })
  }

  useEffect(() => {
    updateRail()
    const rail = railRef.current
    if (!rail) return
    const observer = new ResizeObserver(() => updateRail())
    observer.observe(rail)
    window.addEventListener('resize', updateRail)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', updateRail)
    }
  }, [])

  const scrollRail = (direction: -1 | 1): void => {
    const rail = railRef.current
    if (!rail) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    rail.scrollBy({
      left: direction * Math.max(240, Math.round(rail.clientWidth * 0.8)),
      behavior: reduced ? 'auto' : 'smooth',
    })
  }

  const visible =
    tab === 'foryou' ? forYouTemplates : TEMPLATES.filter((template) => template.category === tab)

  return (
    <section className="border-b border-line bg-surface">
      <div className="container-page py-16 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionHeading
            eyebrow="Koleksi frame"
            title="Pilih suasana, lihat hasilnya."
            description={`Ada ${TEMPLATE_COUNT} frame orisinal dengan ${BACKGROUND_COUNT} latar, ${STICKER_COUNT} stiker, dan ${BORDER_COUNT} bingkai. Semua digambar langsung di browser, jadi pratinjau di sini sama dengan hasil ekspor.`}
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Geser koleksi ke kiri"
              onClick={() => scrollRail(-1)}
              disabled={!railState.prev}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-ink/50 bg-paper text-ink transition-colors hover:border-ink hover:bg-paper-deep/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:border-ink/25 disabled:text-ink/35 disabled:hover:bg-paper"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Geser koleksi ke kanan"
              onClick={() => scrollRail(1)}
              disabled={!railState.next}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-ink/50 bg-paper text-ink transition-colors hover:border-ink hover:bg-paper-deep/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:border-ink/25 disabled:text-ink/35 disabled:hover:bg-paper"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="relative mt-8">
          <ul
            ref={railRef}
            tabIndex={0}
            aria-label="Koleksi frame"
            onScroll={updateRail}
            className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 pt-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {FRAME_COLLECTIONS.map((collection) => (
              <li
                key={collection.id}
                className="w-[216px] shrink-0 snap-start sm:w-[244px] lg:w-[264px]"
              >
                <Link
                  to={`/solo?template=${collection.templateId}&layout=${collection.layoutId}`}
                  aria-label={`Coba ${collection.label} di studio solo`}
                  title={collection.description}
                  className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
                >
                  <span className="relative flex h-[320px] items-center justify-center overflow-hidden rounded-xl border border-line/80 bg-paper-deep/75 p-4 transition-[background-color,box-shadow] group-hover:bg-paper-deep group-hover:shadow-sticker sm:h-[348px]">
                    <FramePreview
                      templateId={collection.templateId}
                      layoutId={collection.layoutId}
                      maxEdge={560}
                    />
                    {collection.badge ? (
                      <span
                        className={`absolute left-3 top-3 rounded-md px-2 py-1 text-[10px] font-bold uppercase tracking-[0.12em] ${
                          collection.badge === 'hot'
                            ? 'bg-[#c92a2f] text-white'
                            : 'bg-ink text-paper'
                        }`}
                      >
                        {collection.badge === 'hot' ? 'HOT' : 'BARU'}
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-3 flex items-center justify-between gap-3 px-0.5">
                    <span className="text-[15px] font-semibold leading-snug tracking-tight text-ink">
                      {collection.label}
                    </span>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface text-ink-soft transition-colors group-hover:bg-ink group-hover:text-paper">
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <p className="mt-4 text-[13px] leading-relaxed text-ink-soft">
          Geser untuk melihat semua koleksi. Klik kartu untuk membuka studio solo dengan frame dan
          layout yang sudah dipilih.
        </p>

        <div className="mt-12 border-t border-line pt-10">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionHeading
              eyebrow="Galeri lengkap"
              title="Semua frame dalam satu tempat."
              description="Saring berdasarkan suasana hati, lalu buka frame mana pun langsung di studio solo."
            />
            <Link to="/solo" className={buttonStyles('secondary', 'md', 'shrink-0')}>
              Coba di studio solo
            </Link>
          </div>

          <div role="group" aria-label="Kategori frame" className="mt-6 flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={tab === 'foryou'}
              onClick={() => setTab('foryou')}
              className={`inline-flex h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                tab === 'foryou'
                  ? 'border-ink bg-ink text-paper'
                  : 'border-ink/50 bg-paper text-ink-soft hover:border-ink hover:text-ink'
              }`}
            >
              Untuk Anda
            </button>
            {TEMPLATE_CATEGORIES.map((category) => (
              <button
                key={category.id}
                type="button"
                aria-pressed={tab === category.id}
                onClick={() => setTab(category.id)}
                className={`inline-flex h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                  tab === category.id
                    ? 'border-ink bg-ink text-paper'
                    : 'border-ink/50 bg-paper text-ink-soft hover:border-ink hover:text-ink'
                }`}
              >
                {category.label}
              </button>
            ))}
          </div>

          <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {visible.map((template) => {
              const previewLayout =
                GALLERY_LAYOUTS[TEMPLATES.indexOf(template) % GALLERY_LAYOUTS.length] ?? 'grid-2x2'
              const categoryLabel =
                TEMPLATE_CATEGORIES.find((category) => category.id === template.category)?.label ??
                ''
              return (
                <li key={template.id} className="min-w-0">
                  <Link
                    to={`/solo?template=${template.id}&layout=${previewLayout}`}
                    aria-label={`Coba frame ${template.name} di studio solo`}
                    className="group flex h-full flex-col rounded-xl border border-line bg-surface p-2.5 shadow-[0_1px_0_rgba(31,27,45,0.05)] transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-sticker focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:hover:translate-y-0"
                  >
                    <span className="flex h-56 items-center justify-center overflow-hidden rounded-lg bg-paper-deep/70 p-3 transition-colors group-hover:bg-paper-deep sm:h-64 lg:h-72">
                      <FramePreview
                        templateId={template.id}
                        layoutId={previewLayout}
                        maxEdge={520}
                      />
                    </span>
                    <span className="mt-3 flex items-center justify-between gap-2 px-1 pb-1">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-ink">
                          {template.name}
                        </span>
                        <span className="mt-0.5 block text-[11px] font-medium text-ink-soft">
                          {categoryLabel}
                        </span>
                      </span>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-paper text-ink-soft transition-colors group-hover:bg-ink group-hover:text-paper">
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
          <p className="mt-4 text-[13px] text-ink-soft">
            Menampilkan {visible.length} dari {TEMPLATE_COUNT} frame. Buka editor untuk memasang
            frame, mengganti warna aksen, dan mengatur latar.
          </p>
        </div>
      </div>
    </section>
  )
}

export function Landing() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(var(--bb-dot)_1px,transparent_1px)] [background-size:20px_20px] [mask-image:linear-gradient(to_bottom_right,black,transparent_70%)]"
        />
        <div className="container-page relative grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[0.95fr_1.05fr] lg:gap-14">
          <div className="flex flex-col gap-6">
            <Eyebrow>Photobooth online · gratis</Eyebrow>
            <h1 className="max-w-[16ch] text-balance text-[2.6rem] leading-[1.02] tracking-[-0.02em] sm:text-6xl">
              Foto bareng, tanpa harus satu kota.
            </h1>
            <p className="max-w-[46ch] text-[16px] leading-relaxed text-ink-soft">
              BarengBooth membuka bilik foto langsung di browser. Buat room lalu ajak satu orang
              lewat kode 6 huruf, atau gabung ke room temanmu. Tunggu hitungan yang sama, lalu bawa
              pulang strip fotonya.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link to="/ruang/baru" className={buttonStyles('primary', 'lg')}>
                Buat room
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link to="/ruang/gabung" className={buttonStyles('secondary', 'lg')}>
                <DoorOpen className="h-4 w-4" aria-hidden="true" />
                Gabung room
              </Link>
            </div>
            <p className="text-[14px] leading-relaxed text-ink-soft">
              Dapat kode dari teman? Tekan Gabung room lalu masukkan 6 hurufnya. Mau sendirian dulu?{' '}
              <Link
                to="/solo"
                className="font-semibold text-ink underline decoration-coral decoration-2 underline-offset-4 hover:text-coral-deep"
              >
                Coba studio solo
              </Link>
              .
            </p>
            <ul className="flex flex-wrap gap-2" aria-label="Keunggulan singkat">
              {['Tanpa install', 'Tanpa login untuk mulai', 'Gratis tanpa watermark'].map(
                (item) => (
                  <li
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/80 px-3 py-1.5 text-[12px] font-medium text-ink-soft"
                  >
                    <Check
                      size={13}
                      strokeWidth={2}
                      aria-hidden="true"
                      className="text-mint-deep"
                    />
                    {item}
                  </li>
                ),
              )}
            </ul>
          </div>

          <div className="flex flex-col items-center gap-3">
            <HeroCollage />
            <p className="max-w-[44ch] text-center text-[12px] leading-relaxed text-ink-soft">
              Contoh hasil dari {TEMPLATE_COUNT} frame dan {LAYOUTS.length} layout. Semua dirender
              di browser dengan foto contoh.
            </p>
          </div>
        </div>
      </section>

      <FrameGallery />

      <section className="container-page py-16 sm:py-20">
        <SectionHeading
          eyebrow="Cara kerjanya"
          title="Tiga langkah, lalu jepret."
          description="Tidak ada wizard berlapis. Setelah room dibuat, kamu hanya perlu mengatur tampilan dan menekan mulai."
        />
        <ol className="mt-10 grid gap-4 sm:grid-cols-3 sm:gap-6">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="relative flex flex-col rounded-lg border border-line bg-surface p-5 shadow-sticker sm:p-6"
            >
              <span className="flex items-center justify-between gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-md bg-coral-soft text-coral-deep">
                  <step.icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span className="font-display text-2xl leading-none text-coral">0{index + 1}</span>
              </span>
              <h3 className="mt-4 text-xl tracking-tight">{step.title}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-line bg-paper-deep/35">
        <div className="container-page grid gap-10 py-16 sm:py-20 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div className="flex flex-col gap-6">
            <SectionHeading
              eyebrow="Untuk yang berjauhan"
              title="Satu room, dua kamera, satu strip."
              description="Kode 6 huruf cukup dikirim lewat chat. Tidak perlu mengatur panggilan video, tidak perlu install aplikasi di dua HP."
            />
            <ul className="flex flex-col gap-3 text-[14px] text-ink-soft">
              <li className="flex gap-3">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-coral" />
                Host mengatur layout dan hitungan mundur; tamu melihat perubahan seketika.
              </li>
              <li className="flex gap-3">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-coral" />
                Status siap ditandai di kedua sisi, jadi tidak ada yang tertinggal saat lampu
                menyala.
              </li>
              <li className="flex gap-3">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-coral" />
                Kalau satu orang putus koneksi, host bisa menunggu atau melanjutkan sendiri.
              </li>
            </ul>
            <Link to="/ruang/gabung" className={buttonStyles('secondary', 'md', 'self-start')}>
              Punya kode? Gabung di sini
            </Link>
          </div>

          <Card className="relative overflow-hidden bg-surface">
            <div className="mb-5 flex items-center justify-between gap-3 border-b border-dashed border-line pb-4">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-soft">
                  Kode room
                </span>
                <p className="mt-1 font-display text-[2.1rem] leading-none tracking-[0.24em] text-ink">
                  K7M2QP
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-mint-soft px-3 py-1 text-[11px] font-semibold text-mint-deep">
                <span className="h-1.5 w-1.5 rounded-full bg-mint" />2 dari 2 online
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3 rounded-sm border border-line bg-paper px-3 py-2.5">
                <span className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-[12px] font-semibold text-paper">
                    KA
                  </span>
                  <span className="text-[14px] font-medium">Kamu</span>
                </span>
                <span className="rounded-full bg-mint-soft px-2.5 py-1 text-[11px] font-semibold text-mint-deep">
                  siap
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-sm border border-line bg-paper px-3 py-2.5">
                <span className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-coral-soft text-[12px] font-semibold text-coral-deep">
                    DP
                  </span>
                  <span className="text-[14px] font-medium">Dia</span>
                </span>
                <span className="rounded-full bg-mint-soft px-2.5 py-1 text-[11px] font-semibold text-mint-deep">
                  siap
                </span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2 border-t border-dashed border-line pt-4 text-center">
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-ink-soft">Layout</p>
                <p className="mt-1 text-[13px] font-semibold">Strip 1×3</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-ink-soft">Jepretan</p>
                <p className="mt-1 text-[13px] font-semibold">3 foto</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-ink-soft">Countdown</p>
                <p className="mt-1 text-[13px] font-semibold">3 detik</p>
              </div>
            </div>
          </Card>
        </div>
      </section>

      <section className="container-page py-16 sm:py-20">
        <SectionHeading
          eyebrow="Yang kamu dapat"
          title="Cukup lengkap untuk satu malam iseng."
          description="Semua pemrosesan foto berjalan di browser. Tidak ada yang perlu diinstal, dan hasil akhirnya bisa langsung diunduh."
        />
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="flex gap-4 rounded-lg border border-line bg-surface p-5 shadow-[0_1px_0_rgba(31,27,45,0.05)] sm:p-6"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-coral-soft text-coral-deep">
                <feature.icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-[17px] tracking-tight">{feature.title}</h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-ink-soft">{feature.body}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[12px] font-semibold text-ink-soft">Layout tersedia</span>
          {LAYOUTS.map((layout) => (
            <span
              key={layout.id}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[12px] font-medium text-ink"
            >
              {layout.name}
              <span className="text-ink-soft">{layout.aspectRatio}</span>
            </span>
          ))}
        </div>
      </section>

      <section className="border-y border-line bg-paper-deep/35">
        <div className="container-page grid gap-10 py-16 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <SectionHeading eyebrow="Tanya jawab" title="Hal yang biasanya ditanya duluan." />
          <Card className="px-5 py-1 sm:px-6 sm:py-2">
            <div className="divide-y divide-line">
              {faqs.map((faq) => (
                <details key={faq.q} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-sm py-1 text-[15px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink">
                    {faq.q}
                    <span
                      aria-hidden="true"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink-soft transition-transform group-open:rotate-45"
                    >
                      <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none">
                        <path
                          d="M6 1v10M1 6h10"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                        />
                      </svg>
                    </span>
                  </summary>
                  <p className="mt-1 max-w-[62ch] pb-1 text-[14px] leading-relaxed text-ink-soft">
                    {faq.a}
                  </p>
                </details>
              ))}
            </div>
          </Card>
        </div>
      </section>

      <section className="container-page py-16 sm:py-24">
        <div className="relative overflow-hidden rounded-lg border border-inverse-ink/15 bg-inverse px-6 py-10 text-inverse-ink sm:px-10 sm:py-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 hidden w-[42%] lg:block"
          >
            {ctaFront && ctaBack ? (
              <>
                <div className="absolute right-44 top-1/2 -translate-y-[48%] -rotate-[7deg] drop-shadow-[0_12px_24px_rgba(0,0,0,0.35)]">
                  <FramePreview
                    templateId={ctaBack.templateId}
                    layoutId={ctaBack.layoutId}
                    maxEdge={340}
                  />
                </div>
                <div className="absolute -right-8 top-1/2 -translate-y-[46%] rotate-[6deg] drop-shadow-[0_12px_24px_rgba(0,0,0,0.35)]">
                  <FramePreview
                    templateId={ctaFront.templateId}
                    layoutId={ctaFront.layoutId}
                    maxEdge={380}
                  />
                </div>
              </>
            ) : null}
          </div>
          <div className="relative flex flex-col items-start gap-6 lg:max-w-[58%]">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-inverse-soft">
              Bilik fotonya sudah buka
            </p>
            <h2 className="max-w-[22ch] text-balance text-3xl leading-[1.08] sm:text-4xl">
              Tinggal pilih: sendiri dulu, atau ajak dia sekarang.
            </h2>
            <div className="flex flex-wrap gap-3">
              <Link to="/ruang/baru" className={buttonStyles('primary', 'lg')}>
                Buat room
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/solo"
                className={buttonStyles(
                  'secondary',
                  'lg',
                  'border-inverse-ink/30 bg-transparent text-inverse-ink hover:border-inverse-ink/60 hover:bg-inverse-ink/10',
                )}
              >
                Studio solo
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
