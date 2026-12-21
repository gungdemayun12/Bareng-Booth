import { useRef, useState } from 'react'
import {
  ArrowRight,
  Camera,
  Check,
  DoorOpen,
  Download,
  Film,
  Heart,
  LayoutTemplate,
  Palette,
  PartyPopper,
  Settings2,
  Sticker,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { FramePreview } from '@/components/editor/FramePreview'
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
  'grid-3x2',
  'strip-1x2',
  'grid-2x4',
  'single-4x5',
  'single-9x16',
]

const POP_INK = '#14101c'
const POP_PINK = '#ff2f8f'
const POP_LIME = '#c8ff3d'

const featureCards = [
  {
    icon: Camera,
    tile: POP_LIME,
    tag: 'LIVE WEBCAM',
    title: 'Ambil foto langsung dari kamera',
    body: 'Nyalakan kamera depan atau belakang dari browser. Atur hitung mundur, jeda, efek cermin, dan suara rana sebelum sesi dimulai. Tidak ada yang diunggah ke server.',
    cta: 'Mulai jepret',
    to: '/solo',
  },
  {
    icon: LayoutTemplate,
    tile: '#ffb3d9',
    tag: 'PILIH & BUAT',
    title: 'Pilih frame, atur sampai pas',
    body: `${TEMPLATE_COUNT} frame orisinal, ${LAYOUTS.length} layout, ${BACKGROUND_COUNT} latar, ${FILTER_COUNT} filter, ${STICKER_COUNT} stiker, dan ${BORDER_COUNT} bingkai. Ganti warna aksen, geser potongan, tambah teks, semua di browser.`,
    cta: 'Lihat koleksi frame',
    to: '#frame',
  },
  {
    icon: Users,
    tile: '#8fd0ff',
    tag: 'BERDUA',
    title: 'Satu strip walau beda kota',
    body: 'Buat room, bagikan kode 6 huruf, lalu jepret serentak dari dua perangkat. Hitung mundur dan status siap tampil di kedua layar.',
    cta: 'Buat room berdua',
    to: '/ruang/baru',
  },
  {
    icon: Film,
    tile: '#ffd84d',
    tag: 'VIDEO + UNDUH',
    title: 'Video loop dan unduhan penuh',
    body: 'Ubah fotomu jadi video loop pendek langsung di browser, lalu unduh PNG atau JPG sampai 2x tanpa watermark dan tanpa biaya.',
    cta: 'Coba editor',
    to: '/solo',
  },
]

const audienceCards = [
  {
    icon: Heart,
    title: 'Berdua jarak jauh',
    note: 'Kode room 6 huruf, jepret serentak, satu strip berdua.',
    to: '/ruang/baru',
  },
  {
    icon: PartyPopper,
    title: 'Momen & acara',
    note: 'Ulang tahun, wisuda, reuni, atau kumpul keluarga.',
    to: '/solo',
  },
  {
    icon: Film,
    title: 'Konten kreator',
    note: 'Frame orisinal dan video loop siap diunggah ke media sosial.',
    to: '/solo',
  },
  {
    icon: Camera,
    title: 'Iseng sendiri',
    note: 'Nyalakan kamera, pilih frame, unduh dalam hitungan menit.',
    to: '/solo',
  },
]

const guideSteps = [
  {
    icon: Settings2,
    tone: '#d4ff3f',
    title: 'Atur & ketuk mulai',
    body: 'Pilih layout, hitung mundur, jeda, filter awal, lalu nyalakan kamera.',
  },
  {
    icon: Camera,
    tone: '#8fd8ff',
    title: 'Ambil foto',
    body: 'Kamera menjepret otomatis sesuai hitung mundur. Bisa juga unggah dari galeri.',
  },
  {
    icon: LayoutTemplate,
    tone: '#ffc2e0',
    title: 'Pilih frame',
    body: 'Pasang frame favorit dan ganti layout kapan pun sebelum ekspor.',
  },
  {
    icon: Palette,
    tone: '#ffe27a',
    title: 'Terapkan filter',
    body: 'Pilih preset warna dan atur kehangatan, kontras, serta vignette.',
  },
  {
    icon: Sticker,
    tone: '#b9a8ff',
    title: 'Tambah stiker & teks',
    body: 'Tempel stiker, tulis nama, tanggal, dan pasang bingkai sesukamu.',
  },
  {
    icon: Download,
    tone: '#9ff5d2',
    title: 'Unduh hasil',
    body: 'Simpan PNG atau JPG resolusi penuh, atau jadikan video loop.',
  },
]

const faqs = [
  {
    q: 'Beneran gratis?',
    a: 'Ya. Tidak ada langganan, tidak ada watermark tersembunyi, dan fitur frame, filter, stiker, sampai unduhan 2x semuanya terbuka.',
  },
  {
    q: 'Harus bikin akun dulu?',
    a: 'Tidak. Studio solo dan room berdua bisa dipakai sebagai tamu. Akun nanti dipakai untuk menyimpan galeri lebih lama dan menambah teman.',
  },
  {
    q: 'Pilih frame sebelum atau sesudah foto?',
    a: 'Sesudah. Kamu jepret dulu, cek hasilnya, lalu di editor pilih frame, filter, stiker, teks, bingkai, dan video. Frame dan layout tetap bisa diganti kapan pun sebelum diunduh.',
  },
  {
    q: 'Ada panggilan video di dalam room?',
    a: 'Belum. Room berjalan tanpa panggilan video: cukup kode room yang sama dan kamera masing-masing. Kalian tetap melihat hitung mundur dan progres unggahan pasangan secara langsung.',
  },
  {
    q: 'Fotoku dikirim ke mana?',
    a: 'Di studio solo, foto dan hasil hiasan diproses serta disimpan di perangkatmu sendiri. Di room berdua, foto hanya tersedia selama sesi room dan dihapus otomatis setelah 7 hari.',
  },
  {
    q: 'Bisa dipakai di HP?',
    a: 'Bisa. Kamera belakang dan depan sama-sama didukung lewat kamera browser. Untuk hasil terbaik, pakai mode potret dan cahaya dari depan.',
  },
]

type GalleryTab = 'foryou' | TemplateCategory

const collectionTemplates = FRAME_COLLECTIONS.map((collection) =>
  TEMPLATES.find((template) => template.id === collection.templateId),
).filter((template): template is (typeof TEMPLATES)[number] => Boolean(template))

const forYouTemplates = [
  ...collectionTemplates,
  ...TEMPLATES.filter(
    (template) =>
      template.popular && !collectionTemplates.some((picked) => picked.id === template.id),
  ),
]

const ctaFront = FRAME_COLLECTIONS[0]
const ctaBack = FRAME_COLLECTIONS[1]

const popCtaLime =
  'inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full border-2 border-[#0d0c12] bg-[#c8ff3d] px-6 text-[15px] font-bold text-[#14101c] shadow-[0_4px_0_#0d0c12] transition-[transform,box-shadow] hover:-translate-y-0.5 active:translate-y-1 active:shadow-none'
const popCtaDark =
  'inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full border-2 border-white/25 bg-[#14101c] px-6 text-[15px] font-bold text-white transition-colors hover:border-white/60 hover:bg-[#231d30]'

function TemplateGallery() {
  const [tab, setTab] = useState<GalleryTab>('foryou')
  const [showAll, setShowAll] = useState(false)
  const railRef = useRef<HTMLUListElement | null>(null)

  const visible =
    tab === 'foryou' ? forYouTemplates : TEMPLATES.filter((template) => template.category === tab)
  const shown = showAll || tab !== 'foryou' ? visible : visible.slice(0, 8)
  const hasMore = shown.length < visible.length

  return (
    <section id="frame" className="rounded-t-[2.5rem] bg-[#0d0c12] text-white">
      <div className="container-fun py-14 sm:py-20">
        <div className="flex flex-col gap-3">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#c8ff3d]">
            Koleksi frame
          </p>
          <h2 className="max-w-[18ch] font-sans text-[2rem] font-extrabold uppercase leading-[0.98] tracking-[-0.02em] text-white sm:text-5xl">
            Pilih suasana, sisanya kami siapkan
          </h2>
          <p className="max-w-[52ch] text-[15px] leading-relaxed text-[#b9b2c9]">
            {FRAME_COLLECTIONS.length} koleksi pilihan dari total {TEMPLATE_COUNT} frame yang
            digambar langsung di browser. Pratinjau di sini sama persis dengan hasil ekspor.
          </p>
        </div>

        <ul
          ref={railRef}
          aria-label="Koleksi frame populer"
          className="scrollbar-none -mx-5 mt-7 flex snap-x gap-4 overflow-x-auto px-5 pb-2 pt-1 sm:mx-0 sm:px-0"
        >
          {FRAME_COLLECTIONS.map((collection) => (
            <li key={collection.id} className="w-[184px] shrink-0 snap-start sm:w-[224px]">
              <Link
                to={`/solo?template=${collection.templateId}&layout=${collection.layoutId}`}
                aria-label={`Coba ${collection.label} di studio solo`}
                title={collection.description}
                className="group block rounded-2xl"
              >
                <span className="relative flex h-[268px] items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-[#17151f] p-3 transition-colors group-hover:border-[#c8ff3d] sm:h-[300px]">
                  <FramePreview
                    templateId={collection.templateId}
                    layoutId={collection.layoutId}
                    maxEdge={560}
                  />
                  {collection.badge ? (
                    <span
                      className="absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em]"
                      style={
                        collection.badge === 'hot'
                          ? { backgroundColor: POP_PINK, color: POP_INK }
                          : { backgroundColor: POP_LIME, color: POP_INK }
                      }
                    >
                      {collection.badge === 'hot' ? 'HOT' : 'BARU'}
                    </span>
                  ) : null}
                </span>
                <span className="mt-3 flex items-center justify-between gap-2 px-0.5">
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-bold text-white">
                      {collection.label}
                    </span>
                    <span className="mt-0.5 block truncate text-[12px] text-[#b9b2c9]">
                      {collection.description}
                    </span>
                  </span>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-colors group-hover:bg-[#c8ff3d] group-hover:text-[#14101c]">
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[13px] text-[#b9b2c9]">
          Geser untuk melihat semua koleksi. Ketuk kartu untuk membuka studio solo dengan frame dan
          layout yang sudah dipilih.
        </p>

        <div className="mt-14 border-t border-white/10 pt-10">
          <div className="flex flex-col gap-2">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#ff7ab8]">
              Galeri lengkap
            </p>
            <h3 className="font-sans text-2xl font-extrabold uppercase tracking-[-0.01em] text-white sm:text-3xl">
              Semua frame dalam satu tempat
            </h3>
          </div>

          <div
            role="group"
            aria-label="Kategori frame"
            className="scrollbar-none -mx-5 mt-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
          >
            <button
              type="button"
              aria-pressed={tab === 'foryou'}
              onClick={() => {
                setTab('foryou')
                setShowAll(false)
              }}
              className={`inline-flex h-11 shrink-0 cursor-pointer items-center rounded-full border-2 px-4 text-sm font-bold transition-colors ${
                tab === 'foryou'
                  ? 'border-[#c8ff3d] bg-[#c8ff3d] text-[#14101c]'
                  : 'border-white/25 text-white hover:border-white'
              }`}
            >
              Untuk Anda
            </button>
            {TEMPLATE_CATEGORIES.map((category) => (
              <button
                key={category.id}
                type="button"
                aria-pressed={tab === category.id}
                onClick={() => {
                  setTab(category.id)
                  setShowAll(false)
                }}
                className={`inline-flex h-11 shrink-0 cursor-pointer items-center rounded-full border-2 px-4 text-sm font-bold transition-colors ${
                  tab === category.id
                    ? 'border-[#c8ff3d] bg-[#c8ff3d] text-[#14101c]'
                    : 'border-white/25 text-white hover:border-white'
                }`}
              >
                {category.label}
              </button>
            ))}
          </div>

          <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {shown.map((template) => {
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
                    className="group flex h-full flex-col rounded-2xl border border-white/10 bg-[#17151f] p-2.5 transition-colors hover:border-[#c8ff3d]"
                  >
                    <span className="flex h-48 items-center justify-center overflow-hidden rounded-xl bg-[#0d0c12] p-3 sm:h-60 lg:h-64">
                      <FramePreview
                        templateId={template.id}
                        layoutId={previewLayout}
                        maxEdge={520}
                      />
                    </span>
                    <span className="mt-3 flex items-center justify-between gap-2 px-1 pb-1">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold text-white">
                          {template.name}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] font-semibold uppercase tracking-[0.08em] text-[#b9b2c9]">
                          {categoryLabel}
                        </span>
                      </span>
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-colors group-hover:bg-[#c8ff3d] group-hover:text-[#14101c]">
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[13px] text-[#b9b2c9]">
              Menampilkan {shown.length} dari {visible.length} frame di kategori ini (total{' '}
              {TEMPLATE_COUNT} frame).
            </p>
            <div className="flex flex-wrap gap-2">
              {hasMore ? (
                <button
                  type="button"
                  onClick={() => setShowAll(true)}
                  className="inline-flex h-11 cursor-pointer items-center justify-center rounded-full border-2 border-[#c8ff3d] px-5 text-sm font-bold text-[#c8ff3d] transition-colors hover:bg-[#c8ff3d] hover:text-[#14101c]"
                >
                  Tampilkan semua ({visible.length})
                </button>
              ) : showAll && visible.length > 8 ? (
                <button
                  type="button"
                  onClick={() => setShowAll(false)}
                  className="inline-flex h-11 cursor-pointer items-center justify-center rounded-full border-2 border-white/25 px-5 text-sm font-bold text-white transition-colors hover:border-white"
                >
                  Ringkas lagi
                </button>
              ) : null}
              <Link to="/solo" className={popCtaLime}>
                Coba di studio solo
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export function Landing() {
  return (
    <div className="booth-pop overflow-hidden bg-[#ff2f8f]">
      <section className="pop-ink-focus relative overflow-hidden bg-[#ff2f8f]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(20,16,28,0.16)_1.5px,transparent_1.5px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_75%)]"
        />
        <div className="container-fun relative grid items-center gap-10 pb-14 pt-8 sm:pb-20 sm:pt-12 lg:grid-cols-[1.04fr_0.96fr] lg:gap-12 lg:pt-16">
          <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#14101c] px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#c8ff3d]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#c8ff3d]" aria-hidden="true" />
              Photobooth online
            </span>
            <h1 className="mt-5 max-w-[17ch] text-balance font-sans text-[2.7rem] font-extrabold uppercase leading-[0.92] tracking-[-0.025em] text-white sm:text-6xl lg:text-[4.25rem]">
              Photobooth online
              <span className="mt-1 block text-[#14101c]">langsung dari browser</span>
            </h1>
            <p className="mt-5 max-w-[44ch] text-[16px] leading-relaxed text-[#14101c] sm:text-[17px]">
              Jepret sendiri atau berdua lewat kode room, lalu pilih frame, filter, stiker, dan
              video sebelum diunduh. Tanpa install, tanpa watermark, dan tanpa biaya.
            </p>
            <div className="mt-7 flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:justify-center lg:justify-start">
              <Link to="/solo" className={popCtaLime}>
                Mulai sekarang
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link to="/ruang/baru" className={popCtaDark}>
                <Users className="h-4 w-4" aria-hidden="true" />
                Buat room berdua
              </Link>
            </div>
            <p className="mt-4 text-[14px] font-medium text-[#14101c]">
              Punya kode dari teman?{' '}
              <Link
                to="/ruang/gabung"
                className="font-bold underline decoration-[#14101c] decoration-2 underline-offset-4 hover:text-white"
              >
                Gabung di sini
              </Link>
            </p>
            <ul className="mt-6 flex flex-wrap justify-center gap-2 lg:justify-start">
              {['Tanpa install', 'Tanpa login untuk mulai', 'Gratis tanpa watermark'].map(
                (item) => (
                  <li
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#14101c] px-3.5 py-1.5 text-[12px] font-bold text-white"
                  >
                    <Check
                      size={13}
                      strokeWidth={2.5}
                      aria-hidden="true"
                      className="text-[#c8ff3d]"
                    />
                    {item}
                  </li>
                ),
              )}
            </ul>
          </div>

          <div className="relative mx-auto w-full max-w-[420px] lg:max-w-[500px]">
            <div
              aria-hidden="true"
              className="absolute inset-0 translate-x-2.5 translate-y-2.5 rounded-[28px] bg-[#14101c]"
            />
            <picture>
              <source
                type="image/webp"
                srcSet="/art/booth-hero-512.webp 512w, /art/booth-hero-1024.webp 1024w"
                sizes="(min-width: 1024px) 500px, 420px"
              />
              <img
                src="/art/booth-hero-1024.webp"
                width={1024}
                height={1024}
                alt="Dua teman tersenyum dan membentuk pose peace di depan laptop sambil memegang strip foto berwarna pink dan limau"
                loading="eager"
                fetchPriority="high"
                decoding="async"
                className="relative aspect-square w-full rounded-[28px] border-2 border-[#14101c] object-cover"
              />
            </picture>
            <span className="absolute -bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border-2 border-[#14101c] bg-white px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#14101c] shadow-[0_4px_0_#14101c]">
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              {LAYOUTS.length} layout, {TEMPLATE_COUNT} frame
            </span>
          </div>
        </div>
      </section>

      <section className="pop-ink-focus bg-[#ff2f8f] pb-14 sm:pb-20">
        <div className="container-fun">
          <div className="max-w-[40ch]">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#14101c]">
              Kenapa BarengBooth
            </p>
            <h2 className="mt-2 font-sans text-[2rem] font-extrabold uppercase leading-[0.96] tracking-[-0.02em] text-[#14101c] sm:text-[2.6rem]">
              Semua yang kamu butuh untuk jepret
            </h2>
          </div>

          <div className="mt-7 grid gap-4 sm:grid-cols-2">
            {featureCards.map((card) => {
              const Icon = card.icon
              const external = card.to.startsWith('#')
              const inner = (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className="flex h-12 w-12 items-center justify-center rounded-2xl text-[#14101c]"
                      style={{ backgroundColor: card.tile }}
                    >
                      <Icon className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
                    </span>
                    <span className="rounded-full border border-[#c8ff3d]/50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#c8ff3d]">
                      {card.tag}
                    </span>
                  </div>
                  <h3 className="mt-5 font-sans text-[1.45rem] font-extrabold uppercase leading-[1.02] tracking-[-0.01em] text-white sm:text-2xl">
                    {card.title}
                  </h3>
                  <p className="mt-2.5 text-[14px] leading-relaxed text-[#c9c3d8]">{card.body}</p>
                  <span className="mt-5 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-[#c8ff3d] underline decoration-[#c8ff3d]/40 underline-offset-4 group-hover:decoration-[#c8ff3d]">
                    {card.cta}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </>
              )
              return external ? (
                <a
                  key={card.title}
                  href={card.to}
                  className="group flex flex-col rounded-[26px] border border-white/10 bg-[#111017] p-5 transition-colors hover:border-[#c8ff3d]/60 sm:p-6"
                >
                  {inner}
                </a>
              ) : (
                <Link
                  key={card.title}
                  to={card.to}
                  className="group flex flex-col rounded-[26px] border border-white/10 bg-[#111017] p-5 transition-colors hover:border-[#c8ff3d]/60 sm:p-6"
                >
                  {inner}
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      <section className="pop-ink-focus bg-[#ff2f8f] pb-14 sm:pb-20">
        <div className="container-fun">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#14101c]">
            Untuk siapa?
          </p>
          <h2 className="mt-2 max-w-[18ch] font-sans text-[2rem] font-extrabold uppercase leading-[0.96] tracking-[-0.02em] text-[#14101c] sm:text-[2.6rem]">
            Untuk siapa BarengBooth?
          </h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 sm:gap-4">
            {audienceCards.map((card) => {
              const Icon = card.icon
              return (
                <Link
                  key={card.title}
                  to={card.to}
                  className="group flex items-start justify-between gap-4 rounded-[24px] border border-white/10 bg-[#111017] p-5 transition-colors hover:border-[#c8ff3d]/60"
                >
                  <span className="min-w-0">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#c8ff3d] text-[#14101c]">
                      <Icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                    </span>
                    <span className="mt-4 block font-sans text-lg font-extrabold uppercase leading-tight tracking-[-0.01em] text-white">
                      {card.title}
                    </span>
                    <span className="mt-1.5 block text-[13px] leading-relaxed text-[#c9c3d8]">
                      {card.note}
                    </span>
                  </span>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 text-white transition-colors group-hover:bg-[#c8ff3d] group-hover:text-[#14101c]">
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      <section className="pop-ink-focus bg-[#ff2f8f] pb-14 sm:pb-20">
        <div className="container-fun">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#14101c]">
            Alur foto
          </p>
          <h2 className="mt-2 max-w-[16ch] font-sans text-[2rem] font-extrabold uppercase leading-[0.96] tracking-[-0.02em] text-[#14101c] sm:text-[2.6rem]">
            Cara kerjanya
          </h2>
          <p className="mt-3 max-w-[48ch] text-[15px] leading-relaxed text-[#14101c]">
            Enam langkah berurutan dari kamera sampai unduhan. Tidak ada menu tersembunyi dan setiap
            langkah bisa dikembalikan.
          </p>

          <ol className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-3 sm:gap-5">
            {guideSteps.map((step, index) => {
              const Icon = step.icon
              return (
                <li
                  key={step.title}
                  className="flex flex-col rounded-[24px] border-2 border-[#14101c] p-4 text-[#14101c] shadow-[0_4px_0_#14101c] sm:p-5"
                  style={{ backgroundColor: step.tone }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#14101c] bg-[#14101c] text-sm font-extrabold tabular-nums text-white">
                      {index + 1}
                    </span>
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#14101c] bg-white/70">
                      <Icon className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
                    </span>
                  </div>
                  <h3 className="mt-4 font-sans text-[1.05rem] font-extrabold uppercase leading-tight tracking-[-0.01em] sm:text-xl">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-[13px] font-medium leading-relaxed text-[#14101c]/85">
                    {step.body}
                  </p>
                </li>
              )
            })}
          </ol>

          <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            <Link to="/solo" className={popCtaLime}>
              Mulai sekarang
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <p className="text-[13px] font-semibold leading-relaxed text-[#14101c]">
              Mode berdua memakai langkah yang sama, ditambah kode room dan status siap.
            </p>
          </div>
        </div>
      </section>

      <TemplateGallery />

      <section className="bg-[#0d0c12] pb-16 text-white sm:pb-24">
        <div className="container-fun">
          <div className="grid gap-6 rounded-[28px] border border-white/10 bg-[#17151f] p-5 sm:p-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-10">
            <div className="flex flex-col">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#ff7ab8]">
                Mode berdua
              </p>
              <h2 className="mt-2 font-sans text-[2rem] font-extrabold uppercase leading-[0.96] tracking-[-0.02em] text-white sm:text-[2.4rem]">
                Satu room, dua kamera, satu strip
              </h2>
              <p className="mt-3 max-w-[46ch] text-[15px] leading-relaxed text-[#b9b2c9]">
                Kirim kode 6 huruf lewat chat. Tidak perlu panggilan video dan tidak perlu install
                aplikasi di dua HP.
              </p>
              <ul className="mt-5 flex flex-col gap-3 text-[14px] leading-relaxed text-[#d7d2e4]">
                <li className="flex gap-3">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#c8ff3d]" />
                  Host mengatur layout dan hitungan mundur; tamu melihat perubahan seketika.
                </li>
                <li className="flex gap-3">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#c8ff3d]" />
                  Status siap ditandai di kedua sisi, jadi tidak ada yang tertinggal saat lampu
                  menyala.
                </li>
                <li className="flex gap-3">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#c8ff3d]" />
                  Kalau satu orang putus koneksi, host bisa menunggu atau melanjutkan sendiri.
                </li>
              </ul>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link to="/ruang/baru" className={popCtaLime}>
                  <Users className="h-4 w-4" aria-hidden="true" />
                  Buat room
                </Link>
                <Link
                  to="/ruang/gabung"
                  className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full border-2 border-white/25 px-6 text-[15px] font-bold text-white transition-colors hover:border-white hover:bg-white/10"
                >
                  <DoorOpen className="h-4 w-4" aria-hidden="true" />
                  Gabung pakai kode
                </Link>
              </div>
            </div>

            <div className="rounded-[24px] border border-white/10 bg-[#0d0c12] p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3 border-b border-dashed border-white/15 pb-4">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#b9b2c9]">
                    Kode room
                  </span>
                  <p className="mt-1 font-sans text-[2rem] font-extrabold leading-none tracking-[0.22em] text-[#c8ff3d] sm:text-[2.3rem]">
                    K7M2QP
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#143229] px-3 py-1.5 text-[11px] font-bold text-[#7de8c1]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#57c7a3]" />2 dari 2 online
                </span>
              </div>

              <div className="mt-4 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#17151f] px-3 py-2.5">
                  <span className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#c8ff3d] text-[12px] font-extrabold text-[#14101c]">
                      KA
                    </span>
                    <span className="text-[14px] font-semibold text-white">Kamu</span>
                  </span>
                  <span className="rounded-full bg-[#143229] px-2.5 py-1 text-[11px] font-bold text-[#7de8c1]">
                    siap
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#17151f] px-3 py-2.5">
                  <span className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#ff2f8f] text-[12px] font-extrabold text-[#14101c]">
                      DP
                    </span>
                    <span className="text-[14px] font-semibold text-white">Dia</span>
                  </span>
                  <span className="rounded-full bg-[#143229] px-2.5 py-1 text-[11px] font-bold text-[#7de8c1]">
                    siap
                  </span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-dashed border-white/15 pt-4 text-center">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b9b2c9]">
                    Layout
                  </p>
                  <p className="mt-1 text-[13px] font-bold text-white">Strip 1×3</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b9b2c9]">
                    Jepretan
                  </p>
                  <p className="mt-1 text-[13px] font-bold text-white">3 foto</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b9b2c9]">
                    Countdown
                  </p>
                  <p className="mt-1 text-[13px] font-bold text-white">3 detik</p>
                </div>
              </div>
              <p className="mt-3 text-center text-[11px] text-[#8f89a3]">
                Gambaran tampilan room. Kode asli muncul setelah room dibuat.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="pop-ink-focus relative -mt-6 rounded-t-[2.5rem] bg-[#fff4e8] pb-16 pt-14 text-[#14101c] sm:pb-20 sm:pt-20">
        <div className="container-fun">
          <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#14101c]">
                Tanya jawab
              </p>
              <h2 className="mt-2 max-w-[16ch] font-sans text-[2rem] font-extrabold uppercase leading-[0.96] tracking-[-0.02em] sm:text-[2.5rem]">
                Hal yang biasanya ditanya duluan
              </h2>
              <p className="mt-3 max-w-[36ch] text-[15px] leading-relaxed text-[#4a4358]">
                Masih ada pertanyaan lain? Baca{' '}
                <Link to="/privasi" className="font-bold underline decoration-2 underline-offset-4">
                  kebijakan privasi
                </Link>{' '}
                atau langsung coba saja.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              {faqs.map((faq) => (
                <details
                  key={faq.q}
                  className="group rounded-2xl border-2 border-[#14101c]/10 bg-white px-5 open:border-[#14101c]/30"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[15px] font-bold">
                    {faq.q}
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-[#14101c]/15 bg-[#fff4e8] transition-transform group-open:rotate-45"
                    >
                      <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none">
                        <path
                          d="M6 1v10M1 6h10"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                    </span>
                  </summary>
                  <p className="max-w-[62ch] pb-4 text-[14px] leading-relaxed text-[#4a4358]">
                    {faq.a}
                  </p>
                </details>
              ))}
            </div>
          </div>

          <div className="relative mt-14 overflow-hidden rounded-[28px] border-2 border-[#14101c] bg-[#0d0c12] px-5 py-9 text-white shadow-[0_6px_0_#14101c] sm:px-10 sm:py-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 hidden w-[40%] lg:block"
            >
              {ctaFront && ctaBack ? (
                <>
                  <div className="absolute right-44 top-1/2 -translate-y-[48%] -rotate-[7deg] drop-shadow-[0_12px_24px_rgba(0,0,0,0.5)]">
                    <FramePreview
                      templateId={ctaBack.templateId}
                      layoutId={ctaBack.layoutId}
                      maxEdge={340}
                    />
                  </div>
                  <div className="absolute -right-8 top-1/2 -translate-y-[46%] rotate-[6deg] drop-shadow-[0_12px_24px_rgba(0,0,0,0.5)]">
                    <FramePreview
                      templateId={ctaFront.templateId}
                      layoutId={ctaFront.layoutId}
                      maxEdge={380}
                    />
                  </div>
                </>
              ) : null}
            </div>
            <div className="relative flex flex-col items-start gap-5 lg:max-w-[56%]">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#c8ff3d]">
                Bilik fotonya sudah buka
              </p>
              <h2 className="max-w-[18ch] font-sans text-[2rem] font-extrabold uppercase leading-[0.95] tracking-[-0.02em] text-white sm:text-[2.6rem]">
                Tinggal pilih: sendiri dulu, atau ajak dia sekarang
              </h2>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap">
                <Link to="/solo" className={popCtaLime}>
                  Mulai sekarang
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/ruang/baru"
                  className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full border-2 border-white/25 px-6 text-[15px] font-bold text-white transition-colors hover:border-white hover:bg-white/10"
                >
                  <Users className="h-4 w-4" aria-hidden="true" />
                  Buat room berdua
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
