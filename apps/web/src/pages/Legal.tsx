import { Link, useParams } from 'react-router-dom'
import { LIMITS } from '@barengbooth/shared'
import { cn } from '@/lib/cn'
import { Card, PageHeader } from '@/components/Section'
import { buttonStyles } from '@/components/Button'
import { usePageTitle } from '@/lib/usePageTitle'

interface LegalDoc {
  title: string
  updated: string
  intro: string
  sections: Array<{ heading: string; body: string[] }>
}

const documents: Record<string, LegalDoc> = {
  privasi: {
    title: 'Kebijakan privasi',
    updated: 'Versi awal, Desember 2026',
    intro:
      'BarengBooth dibuat sesederhana mungkin: sebisa mungkin foto tidak meninggalkan perangkatmu. Bagian ini menjelaskan data apa yang tetap kami simpan dan berapa lama.',
    sections: [
      {
        heading: 'Data yang disimpan',
        body: [
          'Saat kamu membuat atau bergabung ke room sebagai tamu, kami menyimpan nama panggilan, pengenal tamu acak, kode room, status peserta, dan waktu bergabung. Tidak ada email atau nomor telepon yang diminta.',
          'Foto hanya diunggah bila kamu memilih menyimpannya ke galeri. Pemrosesan kamera, latar, filter, dan penyusunan strip terjadi di browser.',
        ],
      },
      {
        heading: 'Berapa lama',
        body: [
          `Foto mentah sesi room dihapus setelah ${LIMITS.RAW_RETENTION_DAYS} hari. Galeri tamu berlaku ${LIMITS.GUEST_GALLERY_RETENTION_DAYS} hari, sedangkan galeri pengguna terdaftar ${LIMITS.USER_GALLERY_RETENTION_DAYS} hari.`,
          'Metadata room dihapus setelah room berakhir dan melewati masa tenggang pembersihan. Kamu bisa meminta penghapusan lebih awal lewat kontak di bawah.',
        ],
      },
      {
        heading: 'Pihak ketiga',
        body: [
          'Kami memakai penyedia layanan pihak ketiga untuk mengoperasikan situs ini. Mereka hanya memproses data seperlunya dan tidak memakainya untuk iklan.',
          'Bila kamu memakai login Google, Google memproses autentikasi sesuai kebijakan mereka. Kami hanya menerima profil dasar yang kamu setujui.',
        ],
      },
      {
        heading: 'Cookie dan penyimpanan lokal',
        body: [
          'Sesi tamu disimpan di sessionStorage dan hilang saat tab ditutup. Setelah login aktif, cookie sesi akan bersifat HttpOnly, Secure, dan SameSite=Lax.',
          'Kami tidak memasang cookie iklan dan tidak menjual data ke pihak lain.',
        ],
      },
      {
        heading: 'Hakmu',
        body: [
          'Kamu berhak meminta salinan, koreksi, atau penghapusan data yang terkait denganmu. Kirim permintaan ke kontak di bawah dan sebutkan kode room atau nama panggilan yang dipakai.',
        ],
      },
    ],
  },
  syarat: {
    title: 'Syarat & ketentuan',
    updated: 'Versi awal, Desember 2026',
    intro:
      'Dengan memakai BarengBooth, kamu setuju pada aturan sederhana berikut. Tujuannya menjaga layanan tetap ringan dan aman untuk semua orang.',
    sections: [
      {
        heading: 'Penggunaan yang wajar',
        body: [
          'Jangan mengunggah atau mengambil foto orang lain tanpa izin. Jangan memakai layanan untuk konten ilegal, pelecehan, atau penipuan.',
          'Jangan mencoba membebani layanan secara berlebihan, memindai celah keamanan tanpa izin, atau mengotomatiskan pembuatan room dalam jumlah besar.',
        ],
      },
      {
        heading: 'Ketersediaan',
        body: [
          'Layanan gratis ini bisa berubah, melambat, atau berhenti tanpa pemberitahuan. Tidak ada jaminan ketersediaan maupun kompensasi.',
          'Pada hari ramai, pembuatan room bisa dibatasi sementara. Bila itu terjadi, coba lagi beberapa saat kemudian.',
        ],
      },
      {
        heading: 'Kontenmu',
        body: [
          'Kamu tetap pemilik foto yang kamu buat. Kami hanya menyimpan salinan bila kamu memilih menyimpannya ke galeri, dan menghapusnya sesuai masa retensi.',
          'Kamu bertanggung jawab atas siapa pun yang kamu undang ke room-mu.',
        ],
      },
      {
        heading: 'Perubahan',
        body: [
          'Ketentuan ini bisa diperbarui seiring fitur baru. Perubahan penting akan ditandai dengan tanggal versi di halaman ini.',
        ],
      },
    ],
  },
}

export function Legal({ slug: slugProp }: { slug?: string }) {
  const { slug: slugParam } = useParams<{ slug: string }>()
  const activeSlug = slugProp ?? slugParam ?? ''
  const doc = documents[activeSlug]

  usePageTitle(doc?.title ?? 'Legal')

  if (!doc) {
    return (
      <>
        <PageHeader
          eyebrow="Legal"
          title="Dokumen legal ini belum ada."
          description="Pilih kebijakan privasi atau ketentuan layanan lewat tautan di bawah."
        >
          <div className="mt-2 flex flex-wrap gap-3">
            <Link to="/privasi" className={buttonStyles('secondary', 'md')}>
              Kebijakan privasi
            </Link>
            <Link to="/syarat" className={buttonStyles('secondary', 'md')}>
              Syarat &amp; ketentuan
            </Link>
          </div>
        </PageHeader>
      </>
    )
  }

  return (
    <>
      <PageHeader eyebrow="Legal" title={doc.title} description={doc.intro} />
      <div className="container-page grid gap-8 py-10 sm:py-14 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-12">
        <nav aria-label="Dokumen legal" className="lg:sticky lg:top-24 lg:self-start">
          <p className="px-1 text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-soft">
            Dokumen
          </p>
          <ul className="mt-3 flex flex-col gap-1">
            {Object.entries(documents).map(([slug, item]) => (
              <li key={slug}>
                <Link
                  to={`/${slug}`}
                  aria-current={activeSlug === slug ? 'page' : undefined}
                  className={cn(
                    'flex min-h-11 items-center rounded-md px-3 text-sm font-medium transition-colors',
                    activeSlug === slug
                      ? 'bg-ink text-paper'
                      : 'text-ink-soft hover:bg-paper-deep/60 hover:text-ink',
                  )}
                >
                  {item.title}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-4 px-1 text-[12px] leading-relaxed text-ink-soft">{doc.updated}</p>
        </nav>

        <article className="min-w-0 max-w-[68ch]">
          <Card className="p-6 sm:p-8">
            <div className="flex flex-col gap-8">
              {doc.sections.map((section, index) => (
                <section key={section.heading}>
                  <h2 className="flex items-baseline gap-3 text-xl tracking-tight">
                    <span className="font-display text-[15px] text-coral-deep">0{index + 1}</span>
                    {section.heading}
                  </h2>
                  {section.body.map((paragraph) => (
                    <p
                      key={paragraph.slice(0, 24)}
                      className="mt-2 text-[14px] leading-relaxed text-ink-soft"
                    >
                      {paragraph}
                    </p>
                  ))}
                </section>
              ))}
            </div>
          </Card>
          <div className="mt-6 rounded-lg border border-dashed border-line bg-paper-deep/40 p-5 text-[13px] leading-relaxed text-ink-soft">
            <p className="font-semibold text-ink">Kontak</p>
            <p className="mt-1">
              Pertanyaan soal data atau ketentuan bisa dikirim ke{' '}
              <span className="font-medium text-ink">kontak@barengbooth.com</span>. Sebutkan kode
              room bila pertanyaannya terkait sesi tertentu.
            </p>
          </div>
        </article>
      </div>
    </>
  )
}
