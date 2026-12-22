# PRD — BarengBooth: Photobooth Online Gratis untuk Semua & Pejuang LDR

> **WAJIB DIBACA SEBELUM MULAI KERJA: PUSH DAN DEPLOY SAMPAI LIVE**
> Setiap perubahan wajib diuji di lokal, lalu di-build, di-deploy ke Cloudflare, di-commit, dan di-push ke GitHub sampai live di https://barengbooth.zenvara.workers.dev. Jangan berhenti di localhost. Urutan lengkap, aturan keamanan, dan checklist ada di [CATATAN-DEPLOY-LIVE.md](./CATATAN-DEPLOY-LIVE.md).

> **Nama kerja produk:** BarengBooth (bisa diganti — lihat §22 Pertanyaan Terbuka)
> **Jenis dokumen:** Product Requirements Document (PRD) + Rencana Teknis + Task List
> **Versi:** 1.0 — 20 Desember 2026
> **Status:** Draft untuk direview & dieksekusi
> **Platform:** Web app mobile-first, 100% berjalan di Cloudflare (Workers Free Plan)
> **Bahasa produk:** Bahasa Indonesia (utama), arsitektur siap i18n

---

## Daftar Isi

0. [Ringkasan Eksekutif](#0-ringkasan-eksekutif)
1. [Latar Belakang & Masalah](#1-latar-belakang--masalah)
2. [Tujuan, Sasaran & Metrik Keberhasilan](#2-tujuan-sasaran--metrik-keberhasilan)
3. [Persona & Skenario Pengguna](#3-persona--skenario-pengguna)
4. [Prinsip Produk & Batasan](#4-prinsip-produk--batasan)
5. [Lingkup Produk](#5-lingkup-produk)
6. [Arsitektur Sistem](#6-arsitektur-sistem)
7. [Arsitektur Data](#7-arsitektur-data)
8. [Spesifikasi Fungsional](#8-spesifikasi-fungsional)
9. [Spesifikasi Real-time (Durable Object & WebSocket)](#9-spesifikasi-real-time-durable-object--websocket)
10. [Spesifikasi REST API](#10-spesifikasi-rest-api)
11. [Storage, Upload & Retensi File](#11-storage-upload--retensi-file)
12. [Desain Video Call (WebRTC + Cloudflare Realtime)](#12-desain-video-call-webRTC--cloudflare-realtime)
13. [UI/UX Specification](#13-uiux-specification)
14. [Non-Functional Requirements](#14-non-functional-requirements)
15. [Anggaran Free Tier & Strategi Biaya](#15-anggaran-free-tier--strategi-biaya)
16. [Observability & Analytics](#16-observability--analytics)
17. [Strategi Testing & QA](#17-strategi-testing--qa)
18. [Roadmap & Fase Rilis](#18-roadmap--fase-rilis)
19. [Task List Detail](#19-task-list-detail)
20. [Kriteria Penerimaan, DoD & Release Checklist](#20-kriteria-penerimaan-dod--release-checklist)
21. [Risiko & Mitigasi](#21-risiko--mitigasi)
22. [Pertanyaan Terbuka & Keputusan yang Dibutuhkan](#22-pertanyaan-terbuka--keputusan-yang-dibutuhkan)
23. [Lampiran](#23-lampiran)

---

## 0. Ringkasan Eksekutif

**BarengBooth** adalah website photobooth online **gratis, tanpa watermark, dan tanpa paywall** untuk dua kelompok utama:

1. **Orang yang ingin foto ala photobooth tapi tidak punya anggaran** untuk datang ke photobooth fisik (mulai Rp30–50 ribu per sesi).
2. **Pasangan, sahabat, atau keluarga LDR (Long Distance Relationship)** yang ingin "foto bareng" di satu frame yang sama walaupun terpisah jarak — cukup dengan membagikan **kode room / ID teman**.

Pengguna dapat langsung **foto solo tanpa daftar**, atau **membuat room** lalu mengundang pasangan/teman untuk masuk ke room yang sama. Di dalam room, kamera masing-masing peserta tampil sebagai live preview (video call ringan via WebRTC), lalu **hitungan mundur berjalan serempak** di semua perangkat. Setiap peserta memotret dari kamera lokalnya masing-masing dengan resolusi penuh, foto dirakit otomatis menjadi satu strip/grid di browser, lalu pengguna bebas berkreasi di **editor Konva**: ganti latar, pilih grid, pilih template border, tambah stiker, teks, filter, dan warna. Hasil akhir diunduh sebagai **soft file** — foto mentah biasa, grid polos, atau versi ber-template — dalam format PNG/JPG, satu per satu atau ZIP.

**Seluruh sistem 100% berjalan di Cloudflare** memakai Workers (frontend static assets + backend Hono), D1 (database), R2 (storage), Durable Objects SQLite-backed (satu room = satu DO, WebSocket hibernation), dan Cloudflare Realtime (TURN/SFU untuk WebRTC). **Tidak ada server di luar Cloudflare**; satu-satunya layanan eksternal adalah **Google OAuth** untuk fitur "Login dengan Google" (opsional, hanya untuk akun).

| Aspek | Keputusan |
|---|---|
| Model bisnis | Gratis sepenuhnya, tanpa iklan & tanpa watermark |
| Target biaya | Rp0/bulan di Workers Free Plan (hanya domain yang berbayar) |
| Frontend | React + Vite + TypeScript, Tailwind CSS, React Router, Zustand, Konva.js + react-konva, MediaPipe Tasks Vision (Selfie Segmentation) |
| Backend | Hono di Cloudflare Workers + Zod; Better Auth (Google + email/password) |
| Database | Cloudflare D1 + Drizzle ORM/drizzle-kit |
| Storage | Cloudflare R2 (bucket publik untuk aset katalog via custom domain; bucket privat untuk foto, diakses lewat Worker) |
| Real-time | Cloudflare Durable Objects (SQLite-backed, WebSocket Hibernation API), 1 room = 1 DO |
| Video call | WebRTC P2P dengan STUN Cloudflare + TURN Cloudflare Realtime (fallback relay); SFU untuk ≥3 peserta di fase berikutnya |
| Pemrosesan gambar | **100% di browser** (Canvas, Konva, MediaPipe) — Worker tidak pernah memproses gambar (hemat CPU 10 ms free plan) |
| MVP | Fase 0–3 (Solo Booth + Akun + Room + Sesi Foto Tersinkron), lalu Fase 4–6 (WebRTC, Teman, Katalog/Template lengkap, Galeri, Hardening) |

---

## 1. Latar Belakang & Masalah

### 1.1 Masalah

| # | Masalah | Dampak |
|---|---|---|
| M1 | Photobooth fisik mahal (Rp30–50 ribu/sesi) dan hanya ada di mall/tempat hiburan tertentu | Banyak remaja, mahasiswa, dan keluarga muda tidak bisa merasakannya |
| M2 | Pasangan/teman LDR tidak bisa berfoto bersama dalam satu frame yang terasa "nyata" | Alternatif yang ada (edit manual di aplikasi edit foto) ribet, hasilnya tidak rapi, dan tidak ada momen kebersamaan |
| M3 | Aplikasi photobooth online populer sering memakai watermark, paywall ekspor, atau minta langganan | Pengguna hanya bisa menyimpan hasil dengan kualitas terbatas |
| M4 | Tidak ada momen "hitungan mundur bareng" yang seru saat foto jarak jauh | Foto terasa terpisah-pisah, bukan sesi bersama |

### 1.2 Peluang

- Photobooth fisik sedang tren di kalangan Gen Z Indonesia (gaya hidup "photo strip" 2×6 inci).
- Tidak ada pemain lokal yang menggabungkan **room real-time + countdown serempak + editor template lengkap + gratis penuh** dalam satu web app yang ringan dan bisa dibuka dari HP.
- Cloudflare Free Plan (Workers, D1, R2, Durable Objects SQLite, Realtime 1.000 GB egress/bulan) cukup untuk melayani ribuan sesi per hari tanpa biaya infrastruktur.

### 1.3 Solusi yang Diusulkan

Satu web app dengan tiga pintu masuk:

1. **Solo Booth** — foto sendiri sekarang juga, tanpa akun, tanpa room.
2. **Buat Room** — atur sesi, dapat kode 6 karakter, bagikan ke pasangan/teman.
3. **Gabung Room** — masukkan kode (atau klik link undangan), siap-siap, lalu sesi foto serempak.

Setelah sesi, semua peserta (dan pembuat room) bisa mengedit di browser dan mengunduh soft file tanpa batas.

---

## 2. Tujuan, Sasaran & Metrik Keberhasilan

### 2.1 Product Goals

| ID | Tujuan | Alasan |
|---|---|---|
| G1 | Pengguna baru bisa menyelesaikan sesi foto solo pertamanya dalam **< 60 detik** sejak membuka halaman | Mengurangi friksi, membuktikan nilai dalam sekali coba |
| G2 | Dua orang di perangkat berbeda bisa **masuk room dan menyelesaikan sesi foto bareng** dengan mulus (target: ≥ 70% room yang dibuat mencapai sesi foto pertama) | Ini pembeda utama produk |
| G3 | Hasil akhir terasa **seperti photobooth asli**: strip, grid, border, countdown, momen kebersamaan | Nostalgia & keaslian pengalaman |
| G4 | Semua fitur inti **gratis tanpa watermark** dan hasil bisa diedit sebebas-bebasnya | Janji utama ke pengguna |
| G5 | Biaya operasional **Rp0/bulan** di Cloudflare Free Plan untuk skala beta (≤ 50 sesi/hari rata-rata) | Keberlanjutan proyek |

### 2.2 Metrik Keberhasilan (North Star & KPI)

**North Star Metric:** jumlah **soft file hasil foto yang diunduh** per minggu (bukti nilai sampai ke tangan pengguna).

| Kategori | Metrik | Target Beta (3 bulan) |
|---|---|---|
| Akuisisi | Pengunjung unik / minggu | 1.000 |
| Aktivasi | % pengunjung yang mulai sesi solo | ≥ 35% |
| Aktivasi | % sesi solo yang menghasilkan ≥ 1 unduhan | ≥ 60% |
| Room | % room yang mencapai sesi foto pertama | ≥ 70% |
| Room | % link undangan yang dibuka → join | ≥ 50% |
| Retensi | % pengguna terdaftar yang kembali dalam 7 hari | ≥ 25% |
| Kualitas | Crash rate klien (error boundary) | < 1% sesi |
| Kualitas | Tingkat keberhasilan koneksi WebRTC (terhubung < 10 dtk) | ≥ 90% |
| Performa | LCP landing page (mobile 4G) | < 2,5 dtk |
| Performa | Waktu dari izin kamera sampai preview siap | < 3 dtk |
| Akurasi | Selisih waktu capture antar peserta | ≤ 150 ms (p50), ≤ 400 ms (p95) |
| Biaya | Pemakaian kuota free tier | < 60% kuota per hari |

### 2.3 Non-Goals (Bukan Tujuan Sekarang)

- Aplikasi native Android/iOS (cukup web/PWA).
- Fitur sosial kompleks (feed publik, komentar, follower).
- Monetisasi, langganan, iklan, atau fitur premium.
- AI generatif gambar (biaya di luar free plan).
- Server-side image rendering (menghabiskan CPU Worker & biaya).

---

## 3. Persona & Skenario Pengguna

### 3.1 Persona

| Persona | Profil | Kebutuhan Utama | Batasan |
|---|---|---|---|
| **Rani (19) — Mahasiswa, Solo Player** | Ingin foto estetik ala photobooth tapi uang jajan mepet | Foto solo cepat tanpa daftar, latar & template lucu, unduh gratis | HP Android mid-range, kuota terbatas, kadang kamera depan kurang bagus |
| **Dimas (22) & Salsa (21) — Pasangan LDR** | Dimas di Jakarta, Salsa di Surabaya; sering video call | Foto bareng dalam satu strip pada momen yang sama, bisa diulang, hasil rapi & bisa dipajang | Jaringan tidak selalu stabil, beda zona waktu (WIB/WITA) |
| **Puput (27) — Kakak yang jauh dari adik** | Adik di kampung, ingin foto bareng saat ulang tahun | Room sederhana, tidak perlu instal aplikasi, ada template "Happy Birthday" | Kurang paham teknologi, butuh alur sesederhana mungkin |
| **Bagas (24) — Sahabat gamer** | Sering voice call dengan teman satu guild | Room dengan live preview, stiker lucu, bisa berdua saja | Suka hal-hal custom (warna, teks, stiker) |

### 3.2 User Journey Utama

**J1 — Solo tanpa akun (happy path):**
Landing → klik "Foto Sekarang (Gratis)" → izin kamera → pilih latar & layout (opsional, ada default) → hitung mundur → foto 3 pose → review → editor (pilih template/border/teks) → unduh PNG/JPG → selesai. Total target < 60 detik.

**J2 — Buat Room (host) & Undang Pasangan:**
Landing → "Buat Room" → isi nama panggilan (boleh tanpa login) → room dibuat, muncul kode `K7M2QX` + link + tombol "Salin"/"Bagikan ke WhatsApp" → di lobby host mengatur layout, latar, jumlah pose, timer, template → peserta kedua join → keduanya klik "Siap" → host klik "Mulai Sesi" → hitung mundur serempak → 3–4 pose terfoto → otomatis masuk layar hasil & editor → host & peserta bisa mengedit & mengunduh (split strip, file mentah, versi template).

**J3 — Gabung Room (tamu):**
Menerima link `https://barengbooth.id/ruang/K7M2QX` atau kode dari pasangan → buka → isi nama panggilan → di lobby melihat host + live preview → "Siap" → ikut sesi yang dimulai host.

**J4 — Akun & Teman:**
Login Google → dapat **Friend ID** (mis. `RANI-7K2P`) → buka `/app/teman` → "Tambah Teman" masukkan Friend ID pasangan → pasangan menerima & menyetujui → saat membuat room, host tinggal pilih teman → undangan masuk (notifikasi in-app & link) → langsung join.

**J5 — Simpan & Berbagi:**
Setelah export, pengguna login klik "Simpan ke Galeri" → hasil tersimpan di `/app/galeri` → bisa klik "Bagikan" → link publik acak `/g/AbC123...` untuk dikirim ke keluarga (bisa dicabut).

### 3.3 Kebutuhan Emosional

- **Aman & nyaman:** tidak ada foto yang tampil ke orang lain tanpa izin; kamera hanya aktif setelah izin; tidak ada rekaman video call.
- **Seru:** countdown besar, bunyi shutter, efek kilat, pesan pose lucu, animasi hasil.
- **Bangga:** hasil terlihat rapi & "layak posting" (template estetik, teks nama & tanggal).

---

## 4. Prinsip Produk & Batasan

### 4.1 Prinsip Produk

| Prinsip | Implikasi Desain |
|---|---|
| **Gratis itu janji, bukan umpan** | Tidak ada watermark, tidak ada batas unduhan, tidak ada fitur terkunci |
| **Zero-friction first** | Pengguna bisa foto tanpa daftar; akun hanya untuk menyimpan, berteman, dan mengundang |
| **Semua di browser** | Segmentasi latar, komposisi, filter, dan export dikerjakan di klien → privasi lebih baik + hemat biaya |
| **Mobile-first, desktop-friendly** | Semua alur dirancang untuk layar 360–430 px dulu |
| **Tahan jaringan jelek** | Room tetap bisa dipakai walau video call gagal; upload punya retry; state pulih setelah refresh |
| **Hemat kuota free tier** | Static assets gratis; API seminimal mungkin; WebSocket menggantikan polling; cache agresif untuk katalog |
| **Aksesibel** | Bisa dioperasikan dengan keyboard, ada teks status `aria-live`, dukung `prefers-reduced-motion` |

### 4.2 Batasan Teknis Wajib (Hard Constraints)

1. **100% Cloudflare**: frontend static assets & backend di Workers; database D1; storage R2; real-time Durable Objects; WebRTC relay via Cloudflare Realtime.
2. **Dilarang**: PHP/Laravel, MySQL/Postgres, Node.js server persisten, Express, VPS, Firebase, Supabase, layanan storage/DB di luar Cloudflare.
3. **Bahasa**: TypeScript di seluruh frontend, backend, dan shared package; strict mode.
4. **Target biaya**: Rp0/bulan di Workers Free Plan (di luar biaya domain).
5. **Versi stabil terbaru** semua library; setiap keputusan API mengacu ke dokumentasi resmi.
6. **Satu-satunya layanan eksternal**: Google OAuth (Identitas) — dan hanya jika pengguna memilih login. Tidak ada CDN font/model eksternal (font & model MediaPipe di-self-host).

### 4.3 Batasan Cloudflare Free Plan (angka kunci, dicek Des 2026)

| Layanan | Kuota Gratis | Catatan |
|---|---|---|
| **Workers** | 100.000 request/hari (per akun, reset 00:00 UTC), CPU 10 ms/request, 128 MB RAM, 50 subrequest/request, 100 Worker | **Request ke static assets gratis & tak terbatas** |
| **D1** | 5 juta baris dibaca/hari, 100.000 baris ditulis/hari, 5 GB total, 10 database, maks 500 MB/database | Baris hasil `SELECT` terfilter yang tidak terindeks tetap dihitung scan |
| **R2** | 10 GB-bulan storage, 1 juta Class A/bulan, 10 juta Class B/bulan, **egress gratis** | Free tier hanya untuk Standard storage |
| **Durable Objects (SQLite)** | 100.000 request/hari, 13.000 GB-s/hari, 5 juta baris baca/hari, 100.000 baris tulis/hari, 5 GB storage | Hanya SQLite-backed yang tersedia di free plan; pesan WS masuk ditagih 20:1 |
| **Cloudflare Realtime (TURN/SFU)** | 1.000 GB egress/bulan (gabungan TURN+SFU), lalu $0,05/GB | STUN `stun.cloudflare.com` gratis tanpa batas |
| **Cloudflare Turnstile** | Gratis | Untuk anti-bot saat buat/join room anonim |
| **Cloudflare Web Analytics** | Gratis | Analitik dasar tanpa cookie pihak ketiga |

> Sumber & tanggal pengecekan ada di §23.8 Referensi. Angka dapat berubah — verifikasi ulang di dashboard sebelum rilis.

### 4.4 Asumsi

- Domain sudah/akan dibeli dan diarahkan ke Cloudflare (DNS + Registrar). Biaya domain ±Rp150–250 ribu/tahun (satu-satunya biaya).
- Pengguna memakai browser modern (2 versi terakhir Chrome/Edge/Firefox/Safari; iOS ≥ 16; Android ≥ 10).
- Kamera diakses lewat HTTPS (syarat `getUserMedia`), disediakan otomatis oleh Cloudflare.
- Trafik beta awal ≤ 50 sesi/hari.

## 5. Lingkup Produk

### 5.1 In-Scope (Fase 0–6)

| Area | Fitur |
|---|---|
| Landing & onboarding | Landing page, penjelasan 3 cara mulai, FAQ, halaman legal, 404, error boundary |
| Solo Booth | Foto tanpa akun, pilih kamera, countdown, 1–6 shot, retake, ganti latar (preset/upload/blur), pilih layout, editor, export PNG/JPG/ZIP |
| Akun | Login Google, email/password, profil (nama, username, avatar opsional), Friend ID, hapus akun |
| Teman | Tambah via Friend ID/username, terima/tolak, daftar teman, hapus teman, blokir |
| Room | Buat room (guest/login), kode 6 karakter + link, join, lobby, ready, host controls, kick, migrasi host, end room |
| Sesi foto | Konfigurasi bersama, sinkronisasi jam, countdown serempak, capture lokal resolusi tinggi, upload paralel, status per shot, ulangi sesi |
| Video call | Live preview 1:1 (WebRTC + TURN), mic on/off, kamera on/off, indikator koneksi, fallback tanpa video |
| Katalog | 6 layout, 24 latar preset, 8 template, 6 border, 20 stiker, 7 filter (angka target awal) |
| Editor | Template, border, latar, filter, teks dinamis, stiker, warna aksen, crop/zoom per sel, undo/redo, reset |
| Output | Soft file mentah, grid polos, versi template; PNG/JPG; resolusi 1×/2×; unduh satuan & ZIP |
| Galeri | Simpan hasil (login), daftar, detail, hapus, share link publik acak, cabut share |
| Admin | CRUD katalog + upload aset (role admin), seed script |
| Operasional | Retensi & cron cleanup, rate limit, Turnstile, analytics, log & error tracking, dokumentasi deploy |

### 5.2 Out-of-Scope (V2 / Fase 7+)

- Room > 2 peserta di MVP (dirancang agar mudah dinaikkan ke 4 lewat SFU).
- Mode komposisi "cutout collage" (orang dipotong dan ditempel ke satu latar bersama).
- Custom grid bebas (baris × kolom) & template builder buatan pengguna.
- Retake per-shot individual, boomerang/GIF/video, filter AR wajah.
- Verifikasi email / magic link / reset password via email (butuh penyedia email di luar Cloudflare).
- Moderasi konten publik lanjutan, komentar, feed.
- Aplikasi native, offline penuh (PWA offline hanya opsional).
- Pembayaran/monetisasi.

### 5.3 Ketergantungan (Dependencies)

| Dependency | Dipakai untuk | Risiko jika gagal |
|---|---|---|
| Cloudflare account + domain | Semua | Blocker total |
| Google Cloud Console (OAuth Client) | Login Google | Login Google mati; login email tetap jalan |
| Model MediaPipe + WASM (self-host) | Ganti latar | Latar asli/blur tetap bisa; capture tetap jalan |
| Cloudflare Realtime (TURN key/app) | Video call | Room tetap jalan tanpa video (foto tetap bisa) |
| Browser `getUserMedia`, Canvas, WebGL | Kamera & editor | Tanpa kamera → opsi upload foto (solo) |

### 5.4 Scope Prioritas (MoSCoW)

| Prioritas | Item |
|---|---|
| **Must** | Solo booth (capture, latar, layout, template dasar, export), Room 2 orang (kode, lobby, ready, countdown sinkron, upload, hasil split), Editor inti (template/border/teks/stiker/filter), Export PNG/JPG, retensi & cleanup, keamanan dasar |
| **Should** | Login Google, Friend ID & teman, galeri & share link, ZIP download, video call live preview, admin katalog |
| **Could** | Turnstile, notifikasi realtime undangan, crop per sel, undo/redo, analytics produk, PWA install |
| **Won't (sekarang)** | Cutout collage, SFU >2 peserta, AI background, video/GIF, custom template builder |

---

## 6. Arsitektur Sistem

### 6.1 Diagram Komponen

```mermaid
flowchart LR
  subgraph B["Browser (React + Vite + TS)"]
    UI["UI React / Router / Zustand"]
    CAM["getUserMedia + Canvas"]
    MP["MediaPipe Selfie Segmentation"]
    ED["Konva Editor + Export"]
    RTC["WebRTC PeerConnection"]
    WSC["WebSocket Client"]
  end

  subgraph CF["Cloudflare Edge (satu Worker)"]
    AS["Static Assets (React build)"]
    API["Hono API /api/*"]
    DO["RoomDO (1 room = 1 DO, SQLite + WS Hibernation)"]
    D1[("D1 (SQLite)")]
    R2P[("R2 Public + CDN domain")]
    R2X[("R2 Private")]
  end

  TURN["Cloudflare Realtime TURN/SFU"]

  UI --> AS
  UI --> API
  API --> D1
  API --> R2X
  API --> DO
  DO --> D1
  WSC <--> DO
  CAM --> MP --> ED
  CAM --> RTC
  RTC <--> TURN
  WSC -. "signaling SDP/ICE" .-> RTC
  AS --> R2P
```

### 6.2 Prinsip Arsitektur

1. **Satu Worker, dua peran**: menyajikan static assets React dan menangani `/api/*`. Routing `run_worker_first` hanya untuk `/api/*` supaya request halaman tidak menghabiskan kuota.
2. **Frontend berat, backend ringan**: tidak ada pemrosesan gambar di server. Worker hanya validasi, metadata, auth, storage, dan signaling.
3. **Durable Object = sumber kebenaran state room**: peserta, status siap, konfigurasi, jadwal capture, hasil upload. D1 = catatan permanen (history, galeri, katalog).
4. **Aset publik di bucket publik** (custom domain R2) supaya tidak melewati Worker; **foto privat di bucket privat** yang hanya bisa diakses lewat Worker dengan otorisasi.
5. **Idempoten & tahan reconnect**: setiap aksi room punya `clientMsgId`; klien bisa reconnect dan menerima `room.state` penuh.
6. **Degradasi bertahap**: video call opsional; jika WebRTC gagal, sesi foto tetap berjalan.

### 6.3 Alur Data Utama (Sesi Foto Room)

```mermaid
sequenceDiagram
  participant H as Host (Browser)
  participant G as Guest (Browser)
  participant W as Worker API
  participant D as RoomDO
  participant R as R2 Private
  participant DB as D1

  H->>W: POST /api/rooms (buat room)
  W->>DB: INSERT rooms + room_participants
  W->>D: inisialisasi room (idempotent)
  W-->>H: { code, participantToken }
  G->>W: POST /api/rooms/:code/join
  W->>D: cek kapasitas/status
  W-->>G: { participantToken }
  H->>D: WS connect + hello
  G->>D: WS connect + hello
  D-->>H: room.state (peserta, config)
  D-->>G: room.state
  H->>D: config.update {layout, background, shots, countdown}
  D-->>G: config.updated
  H->>D: session.start
  D-->>H: session.schedule {shots:[{index, at}], serverTime}
  D-->>G: session.schedule
  Note over H,G: Klien menunggu timestamp server, capture lokal di `at`
  H->>W: POST /api/sessions/:id/shots/0 (binary)
  W->>R: PUT shot
  W->>DB: INSERT session_photos
  W->>D: /internal/shot-uploaded
  G->>W: POST /api/sessions/:id/shots/0
  D-->>H: shot.status {uploaded: 2/2}
  D-->>G: shot.status
  D->>DB: finalisasi photo_sessions + session_photos
  D-->>H: session.capture_complete
  D-->>G: session.capture_complete
  Note over H,G: Komposisi & edit dilakukan lokal (Konva), export PNG/JPG
```

### 6.4 Peta Deployment

| Komponen | Nama di Cloudflare | Catatan |
|---|---|---|
| Worker | `barengbooth` | Satu script: API + assets + DO class `RoomDO` |
| D1 | `barengbooth-db` | Migrasi via drizzle-kit + `wrangler d1 migrations apply` |
| R2 publik | `barengbooth-public` | Custom domain `cdn.<domain>`; berisi template, border, background preset, stiker |
| R2 privat | `barengbooth-private` | Tanpa public access; hanya lewat Worker; lifecycle rule untuk retensi |
| DO namespace | `ROOMS` (class `RoomDO`) | `idFromName(roomCode)` |
| Realtime | TURN Key / App | Kredensial sementara dibuat Worker |
| Domain | `barengbooth.id` (contoh) | Custom domain Worker + Universal SSL gratis |

### 6.5 Struktur Repository (usulan monorepo ringan)

```
barengbooth/
├─ apps/
│  ├─ web/                     # React + Vite
│  │  ├─ src/
│  │  │  ├─ pages/             # landing, solo, room, app/*, admin
│  │  │  ├─ components/        # ui/, booth/, editor/, room/
│  │  │  ├─ features/          # camera, segmentation, editor, export, rtc
│  │  │  ├─ stores/            # zustand
│  │  │  ├─ lib/               # api client, clock sync, utils
│  │  │  └─ styles/
│  │  └─ public/models, public/wasm, public/sounds
│  └─ worker/                  # Hono + DO + Drizzle
│     ├─ src/
│     │  ├─ routes/            # auth, rooms, sessions, gallery, catalog, uploads
│     │  ├─ durable/room.ts    # RoomDO
│     │  ├─ db/schema.ts
│     │  ├─ lib/               # jwt, r2, ratelimit, turn, errors
│     │  └─ index.ts
│     ├─ drizzle/              # migrasi SQL
│     └─ wrangler.jsonc
├─ packages/
│  └─ shared/                  # tipe, skema Zod, konstanta WS & API
├─ scripts/                    # seed katalog, upload aset, cleanup
├─ tests/                      # playwright e2e
└─ package.json (pnpm workspaces)
```

---

## 7. Arsitektur Data

### 7.1 Prinsip Data

- **D1** menyimpan data relasional yang perlu dicari/difilter: user, teman, room, peserta, sesi, foto (metadata), galeri, katalog.
- **Durable Object** menyimpan state hidup room (status peserta, config aktif, jadwal capture). State ini **tidak** dipakai untuk listing.
- **R2** menyimpan semua file biner. D1 hanya menyimpan key, ukuran, dimensi, dan MIME.
- Semua waktu disimpan sebagai `INTEGER` epoch milidetik (UTC). Tampilan waktu lokal dihitung di klien.
- Semua ID berupa string acak (`nanoid` 21 karakter, prefix tipe: `usr_`, `rom_`, `ses_`, `gal_`, dst.) kecuali room code.
- Soft delete untuk galeri (`deleted_at`), hard delete untuk foto mentah setelah retensi.

### 7.2 Tabel D1 (skema inti)

> Tabel `users`, `sessions`, `accounts`, `verifications` dikelola Better Auth (di-generate lewat CLI). Field kustom ditambahkan via `additionalFields` dan dipetakan ke tabel `users`.

#### `users`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | TEXT PK | `usr_...` |
| `name` | TEXT NOT NULL | Nama tampilan |
| `email` | TEXT NOT NULL UNIQUE | Dari Google/email |
| `email_verified` | INTEGER (bool) | Default 0 |
| `image` | TEXT | URL avatar (opsional) |
| `username` | TEXT UNIQUE | Opsional, huruf kecil, 3–20 karakter |
| `friend_code` | TEXT NOT NULL UNIQUE | 8 karakter, mis. `RANI7K2P` |
| `role` | TEXT NOT NULL DEFAULT 'user' | `user` \| `admin` |
| `created_at` | INTEGER | epoch ms |
| `updated_at` | INTEGER | epoch ms |

Index: `email` (unique), `friend_code` (unique), `username` (unique).

#### `friends`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | TEXT PK | `frd_...` |
| `requester_id` | TEXT NOT NULL → users.id | Pengirim permintaan |
| `addressee_id` | TEXT NOT NULL → users.id | Penerima permintaan |
| `status` | TEXT NOT NULL | `pending` \| `accepted` \| `declined` \| `blocked` |
| `created_at` | INTEGER | |
| `responded_at` | INTEGER NULL | |

Constraint: `UNIQUE(requester_id, addressee_id)`; cek tidak boleh `requester_id = addressee_id`. Index: `addressee_id, status`, `requester_id, status`.
Aturan: relasi pertemanan bersifat dua arah; untuk query daftar teman gunakan `status='accepted'` dan ambil lawan dari pasangan.

#### `rooms`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | TEXT PK | `rom_...` |
| `code` | TEXT NOT NULL UNIQUE | 6 karakter alfabet aman |
| `name` | TEXT NULL | Nama room opsional |
| `host_user_id` | TEXT NULL → users.id | Null jika host guest |
| `host_guest_id` | TEXT NULL | Guest id host (cookie) |
| `max_participants` | INTEGER NOT NULL DEFAULT 2 | MVP: 2 |
| `status` | TEXT NOT NULL | `waiting` \| `active` \| `ended` \| `expired` |
| `created_at` | INTEGER | |
| `started_at` | INTEGER NULL | Sesi foto pertama dimulai |
| `ended_at` | INTEGER NULL | |
| `expires_at` | INTEGER | Default +24 jam |
| `last_activity_at` | INTEGER | Untuk cleanup |

Index: `code` (unique), `host_user_id`, `status, expires_at`.

#### `room_participants`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | TEXT PK | `par_...` |
| `room_id` | TEXT NOT NULL → rooms.id | |
| `user_id` | TEXT NULL → users.id | |
| `guest_id` | TEXT NULL | Untuk peserta tanpa akun |
| `participant_key` | TEXT NOT NULL | `user:<id>` atau `guest:<uuid>` |
| `display_name` | TEXT NOT NULL | 1–24 karakter |
| `role` | TEXT NOT NULL | `host` \| `member` |
| `joined_at` | INTEGER | |
| `left_at` | INTEGER NULL | |
| `last_seen_at` | INTEGER | Heartbeat |

Constraint: `UNIQUE(room_id, participant_key)`; `CHECK (user_id IS NOT NULL OR guest_id IS NOT NULL)`. Index: `room_id`.

#### `photo_sessions`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | TEXT PK | `ses_...` |
| `room_id` | TEXT NULL → rooms.id | Null untuk mode solo |
| `mode` | TEXT NOT NULL | `solo` \| `room` |
| `host_user_id` | TEXT NULL | |
| `host_guest_id` | TEXT NULL | |
| `layout_id` | TEXT NOT NULL | mis. `strip-1x3` |
| `composition_mode` | TEXT NOT NULL | `split` \| `individual` |
| `background_id` | TEXT NULL | `original` jika tanpa ganti latar |
| `template_id` | TEXT NULL | |
| `border_id` | TEXT NULL | |
| `shots_count` | INTEGER NOT NULL | 1–6 |
| `countdown_seconds` | INTEGER NOT NULL | 1–10 |
| `interval_seconds` | INTEGER NOT NULL | 1–10 |
| `config_json` | TEXT NOT NULL | Snapshot lengkap konfigurasi |
| `status` | TEXT NOT NULL | `capturing` \| `completed` \| `abandoned` |
| `started_at` | INTEGER | |
| `completed_at` | INTEGER NULL | |
| `created_at` | INTEGER | |

Index: `room_id`, `host_user_id`, `status, created_at`.

#### `session_photos`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | TEXT PK | `pho_...` |
| `session_id` | TEXT NOT NULL → photo_sessions.id | |
| `shot_index` | INTEGER NOT NULL | 0-based |
| `participant_key` | TEXT NOT NULL | Sama seperti di room_participants |
| `participant_id` | TEXT NULL → room_participants.id | |
| `r2_key` | TEXT NOT NULL | `rooms/<room>/sessions/<ses>/<key>/shot-0.jpg` |
| `mime` | TEXT NOT NULL | `image/jpeg` \| `image/png` \| `image/webp` |
| `width` | INTEGER | |
| `height` | INTEGER | |
| `size_bytes` | INTEGER | |
| `created_at` | INTEGER | |
| `expires_at` | INTEGER | Retensi (default +7 hari) |

Constraint: `UNIQUE(session_id, shot_index, participant_key)`. Index: `session_id`.

#### `gallery`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | TEXT PK | `gal_...` |
| `user_id` | TEXT NULL → users.id | Null = hasil guest |
| `guest_id` | TEXT NULL | |
| `session_id` | TEXT NULL → photo_sessions.id | |
| `room_id` | TEXT NULL | |
| `title` | TEXT | 1–80 karakter |
| `output_type` | TEXT NOT NULL | `raw` \| `plain` \| `framed` \| `zip` |
| `layout_id` | TEXT | |
| `template_id` | TEXT NULL | |
| `border_id` | TEXT NULL | |
| `r2_key` | TEXT NOT NULL | |
| `thumbnail_key` | TEXT NULL | |
| `mime` | TEXT NOT NULL | |
| `width` | INTEGER | |
| `height` | INTEGER | |
| `size_bytes` | INTEGER | |
| `visibility` | TEXT NOT NULL DEFAULT 'private' | `private` \| `unlisted` |
| `share_slug` | TEXT UNIQUE NULL | nanoid 21 |
| `created_at` | INTEGER | |
| `expires_at` | INTEGER | Guest +14 hari, user +90 hari |
| `deleted_at` | INTEGER NULL | Soft delete |

Index: `user_id, created_at`, `share_slug` (unique), `expires_at`.

#### `templates`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | TEXT PK | `tpl_...` |
| `slug` | TEXT UNIQUE | mis. `polaroid-love` |
| `name` | TEXT NOT NULL | |
| `description` | TEXT | |
| `category` | TEXT | `klasik` \| `ldr` \| `lucu` \| `minimal` \| `retro` \| `musim` |
| `supported_layouts` | TEXT | JSON array layout id |
| `spec_key` | TEXT | R2 public key ke `spec.json` |
| `preview_key` | TEXT | R2 public key gambar preview |
| `is_active` | INTEGER | 1/0 |
| `sort_order` | INTEGER | |
| `created_at` | INTEGER | |
| `updated_at` | INTEGER | |

#### `borders`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | TEXT PK | `bdr_...` |
| `slug` | TEXT UNIQUE | mis. `film-35mm` |
| `name` | TEXT | |
| `category` | TEXT | `none` \| `klasik` \| `polaroid` \| `film` \| `lucu` |
| `style` | TEXT | `none` \| `thin` \| `rounded` \| `polaroid` \| `film` \| `doodle` |
| `config_json` | TEXT | Warna, ketebalan, radius, overlay |
| `preview_key` | TEXT | |
| `is_active` | INTEGER | |
| `sort_order` | INTEGER | |

#### `backgrounds`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | TEXT PK | `bg_...` |
| `slug` | TEXT UNIQUE | mis. `sunset-sky` |
| `name` | TEXT | |
| `category` | TEXT | `netral` \| `studio` \| `alam` \| `kota` \| `liburan` \| `lucu` \| `ldr` |
| `type` | TEXT | `solid` \| `gradient` \| `image` |
| `value` | TEXT NULL | Warna/gradien CSS (untuk solid/gradient) |
| `r2_key` | TEXT NULL | Untuk tipe image |
| `preview_key` | TEXT NULL | |
| `owner_user_id` | TEXT NULL | Untuk upload pengguna |
| `is_active` | INTEGER | |
| `sort_order` | INTEGER | |
| `created_at` | INTEGER | |

#### `stickers`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | TEXT PK | `stk_...` |
| `slug` | TEXT UNIQUE | |
| `name` | TEXT | |
| `category` | TEXT | `love` \| `fun` \| `seasonal` \| `text` |
| `r2_key` | TEXT NOT NULL | PNG transparan |
| `width` | INTEGER | |
| `height` | INTEGER | |
| `is_active` | INTEGER | |
| `sort_order` | INTEGER | |

#### `room_invites` (Fase 4)

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | TEXT PK | `inv_...` |
| `room_id` | TEXT → rooms.id | |
| `inviter_user_id` | TEXT → users.id | |
| `invitee_user_id` | TEXT → users.id | |
| `token` | TEXT UNIQUE | nanoid 21 untuk link |
| `status` | TEXT | `pending` \| `accepted` \| `declined` \| `expired` |
| `created_at` | INTEGER | |
| `expires_at` | INTEGER | |

### 7.3 State Durable Object (SQLite internal, per room)

| Tabel | Kolom | Fungsi |
|---|---|---|
| `meta` | `key TEXT PK, value TEXT` | `state`, `roomId`, `code`, `hostKey`, `configJson`, `sessionId`, `sessionStatus`, `createdAt` |
| `participants` | `key TEXT PK, userId, guestId, displayName, role, isReady INT, joinedAt, lastSeenAt, connectionCount INT` | Mirror peserta untuk reconnect/hibernation |
| `session` | `id TEXT PK, configJson, startedAt, shotsJson, status, completedAt` | Sesi aktif |

DO juga menyimpan WebSocket attachment: `{ key, role }` (bukan data besar). Alarm dipakai untuk: heartbeat sweep, timeout sesi, cleanup room idle.

### 7.4 Struktur Key R2

**Bucket publik (`barengbooth-public`, disajikan via `cdn.domain`)**

```
templates/<slug>/spec.json
templates/<slug>/preview.webp
templates/<slug>/decor/<asset>.png
borders/<slug>/preview.webp
borders/<slug>/overlay/<asset>.png
backgrounds/<slug>.webp
stickers/<slug>.webp
fonts/ (opsional; font utama di-bundle di app)
```

**Bucket privat (`barengbooth-private`)**

```
uploads/bg/<userOrGuest>/<uuid>.webp          # latar upload pengguna
rooms/<roomId>/sessions/<sessionId>/<participantKey>/shot-<n>.jpg
gallery/<userId|guest>/<galleryId>/full.png
gallery/<userId|guest>/<galleryId>/thumb.webp
tmp/<uuid>                                    # opsional, upload multipart
```

### 7.5 Retensi & Pembersihan

| Data | Retensi | Mekanisme |
|---|---|---|
| Foto mentah sesi (`session_photos` + R2) | 7 hari | `expires_at` + cron harian + R2 lifecycle rule prefix `rooms/` |
| Hasil galeri guest | 14 hari | `expires_at` + cron |
| Hasil galeri user | 90 hari (dapat diperpanjang manual nanti) | `expires_at` + cron |
| Latar upload pengguna | 180 hari sejak terakhir dipakai | cron |
| Room `ended/expired` | Metadata 30 hari, lalu hapus | cron |
| State DO room | Dihapus 1 jam setelah room `ended` | `deleteAll()` di alarm |

> Cron Worker berjalan harian (1 Cron Trigger cukup) dan memakai kuota D1 write seminimal mungkin (batch delete + `LIMIT`).

## 8. Spesifikasi Fungsional

> Format: setiap requirement punya ID, prioritas (M/S/C), dan kriteria penerimaan yang bisa diuji. ID dipakai sebagai rujukan di Task List (§19).

### 8.1 Autentikasi & Akun

| ID | Requirement | Prio | Kriteria Penerimaan |
|---|---|---|---|
| FR-AUTH-01 | Pengguna dapat login dengan **Google OAuth** | S | Klik "Lanjut dengan Google" → consent Google → kembali ke app dalam state login; sesi bertahan setelah refresh |
| FR-AUTH-02 | Pengguna dapat daftar & login dengan **email + password** | S | Email valid + password ≥ 8 karakter; error jelas untuk email terdaftar/salah password; rate limit aktif |
| FR-AUTH-03 | Pengguna baru mendapat **Friend ID** unik otomatis | M | Format `NAMA` + 4 karakter acak (uppercase, tanpa karakter ambigu); tampil di profil & bisa disalin |
| FR-AUTH-04 | Pengguna dapat mengatur **username** unik (opsional) | S | 3–20 karakter `[a-z0-9_]`; dicek unik; bisa diubah 1×/30 hari |
| FR-AUTH-05 | Pengguna dapat mengubah nama tampilan & avatar | C | Avatar maks 2 MB, di-crop persegi 256×256, disimpan di R2 |
| FR-AUTH-06 | Pengguna dapat **menghapus akun** beserta datanya | S | Konfirmasi ketik "HAPUS"; menghapus baris D1 terkait + objek R2 milik user; sesi logout |
| FR-AUTH-07 | Sesi auth aman & dapat di-logout dari semua perangkat | S | Cookie `HttpOnly`, `Secure`, `SameSite=Lax`; tombol "Keluar dari semua perangkat" mencabut semua sesi |
| FR-AUTH-08 | Tamu tetap bisa memakai produk tanpa akun | M | Solo booth & room dapat dipakai penuh tanpa login; hanya galeri permanen, teman, dan undangan yang butuh akun |
| FR-AUTH-09 | Setelah login, hasil guest dapat **diklaim** ke akun | C | Jika cookie `guest_id` cocok, tombol "Simpan ke akun saya" memindahkan kepemilikan galeri |
| FR-AUTH-10 | Reset password tanpa email provider | C | Jika pengguna lupa password, arahkan ke login Google atau hubungi dukungan; UI menjelaskan batasan ini |

**Catatan teknis:** Better Auth + Drizzle adapter (`provider: 'sqlite'`), `baseURL` dari env, `trustedOrigins` domain produksi + localhost. Tabel auth dipetakan ke `users/sessions/accounts/verifications`. `additionalFields`: `friend_code`, `username`, `role`. Verifikasi email **tidak wajib** di MVP karena tidak ada penyedia email di luar Cloudflare (lihat §5.2 & §22).

### 8.2 Friend ID & Pertemanan

| ID | Requirement | Prio | Kriteria Penerimaan |
|---|---|---|---|
| FR-FRND-01 | Tambah teman lewat **Friend ID** atau username | S | Input case-insensitive; jika tidak ditemukan → pesan "ID tidak ditemukan"; jika diri sendiri → ditolak; jika sudah teman → info |
| FR-FRND-02 | Permintaan pertemanan harus **disetujui** | S | Penerima melihat daftar permintaan; terima → muncul di daftar teman; tolak → hilang dari daftar |
| FR-FRND-03 | Daftar teman menampilkan status dasar | S | Nama, avatar inisial, Friend ID; status "Terakhir aktif" (dari `last_seen_at`) |
| FR-FRND-04 | Hapus teman & blokir | C | Hapus → relasi terhapus dua arah; blokir → tidak bisa mengirim permintaan/undangan |
| FR-FRND-05 | Undang teman langsung ke room | S | Dari lobby/daftar teman, host memilih teman → dibuat `room_invites` + link; teman melihat undangan di `/app` (polling ringan) |
| FR-FRND-06 | Batas aman anti-spam | M | Maks 50 teman, 20 permintaan keluar/hari, 50 permintaan masuk pending; rate limit per IP & user |

### 8.3 Solo Booth (Tanpa Room)

| ID | Requirement | Prio | Kriteria Penerimaan |
|---|---|---|---|
| FR-SOLO-01 | Mulai sesi solo tanpa login dari landing | M | Klik CTA → halaman `/solo` → minta izin kamera → preview muncul |
| FR-SOLO-02 | Pilih kamera (depan/belakang) & mirror preview | M | `enumerateDevices` menampilkan pilihan; mirror default aktif untuk kamera depan; hasil capture mengikuti setting |
| FR-SOLO-03 | Fallback upload foto jika tidak ada kamera | S | Tombol "Unggah foto" menerima JPEG/PNG/WebP ≤ 10 MB, diproses ke pipeline yang sama |
| FR-SOLO-04 | Konfigurasi sesi: layout, jumlah shot (1–6), timer (1–10 dtk), interval | M | Perubahan langsung terlihat di ringkasan; default: `strip-1x3`, 3 shot, 3 dtk, interval 3 dtk |
| FR-SOLO-05 | Hitung mundur besar + bunyi + kilat | M | Angka besar di tengah, `aria-live="polite"`, shutter sound (dapat dimatikan), flash 120 ms |
| FR-SOLO-06 | Ambil ulang & hapus per shot | S | Di layar review, tiap shot punya tombol "Ulangi" & "Hapus"; shot terakhir bisa diganti tanpa mengulang semua |
| FR-SOLO-07 | Ganti latar belakang real-time | M | Pilihan: Original, Blur, 24 preset, unggah sendiri; preview 480p ≤ 15 fps; tombol on/off untuk menghemat baterai |
| FR-SOLO-08 | Simpan sesi lokal agar tidak hilang saat refresh | S | Data (foto + config) disimpan di IndexedDB; prompt "Lanjutkan sesi terakhir?" saat kembali |
| FR-SOLO-09 | Masuk editor setelah sesi | M | Foto tampil di grid sesuai layout; template default otomatis diterapkan |
| FR-SOLO-10 | Ekspor soft file | M | Lihat FR-EXP-01..05 |
| FR-SOLO-11 | Mode "Cepat" (one-tap) | C | Tombol "Foto Cepat" memakai default & langsung countdown |

### 8.4 Room (Buat, Gabung, Lobby)

| ID | Requirement | Prio | Kriteria Penerimaan |
|---|---|---|---|
| FR-ROOM-01 | Buat room tanpa login (nama panggilan wajib) | M | Form: nama panggilan (1–24 karakter) + nama room opsional → room dibuat; host dapat kode & link |
| FR-ROOM-02 | Kode room 6 karakter mudah dibaca | M | Alfabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`; input auto-uppercase & auto-format; kode unik |
| FR-ROOM-03 | Bagikan kode/link | M | Tombol salin kode, salin link, share WhatsApp/Telegram (Web Share API bila tersedia) |
| FR-ROOM-04 | Gabung room dengan kode/link | M | Validasi kode; error jelas untuk: tidak ditemukan, sudah berakhir, penuh |
| FR-ROOM-05 | Kapasitas room | M | MVP maks 2 peserta (host + 1). Join ke-3 → `ROOM_FULL` dengan pesan ramah |
| FR-ROOM-06 | Lobby menampilkan peserta & status siap | M | Kartu peserta (nama, badge host, status Siap/Menunggu, indikator koneksi); update < 500 ms |
| FR-ROOM-07 | Host mengatur konfigurasi sesi | M | Host dapat mengubah layout, komposisi, latar, template, border, jumlah shot, countdown, interval, filter, mirror; peserta melihat perubahan langsung |
| FR-ROOM-08 | Peserta menandai "Siap" | M | Toggle siap; host melihat progres `1/2 siap`; tombol mulai disabled sampai semua siap (host bisa override dengan konfirmasi) |
| FR-ROOM-09 | Mulai sesi oleh host | M | Hanya host; validasi state & peserta; memicu countdown tersinkron |
| FR-ROOM-10 | Keluar room & akhiri room | M | Peserta keluar → daftar update; host keluar/akhiri → room `ended`, peserta melihat opsi "Buat room baru" |
| FR-ROOM-11 | Migrasi host otomatis | S | Jika host disconnect > 20 dtk di lobby, peserta terlama menjadi host; semua diberi notifikasi |
| FR-ROOM-12 | Kick peserta (host) | C | Host dapat mengeluarkan peserta; peserta melihat pesan dan tidak bisa rejoin 5 menit |
| FR-ROOM-13 | Room kedaluwarsa otomatis | M | Room tanpa aktivitas 30 menit → `expired`; link menampilkan halaman "Room sudah berakhir" + CTA buat baru |
| FR-ROOM-14 | Riwayat room untuk user login | C | `/app` menampilkan room yang pernah dibuat/diikuti (7 terakhir) |
| FR-ROOM-15 | Nama room opsional & aman | C | Maks 40 karakter, disanitasi (tanpa HTML), tidak ditampilkan publik |

### 8.5 Katalog: Layout, Latar, Template, Border, Filter, Stiker

| ID | Requirement | Prio | Kriteria Penerimaan |
|---|---|---|---|
| FR-CAT-01 | 6 layout grid bawaan | M | `single-1x1`, `strip-1x3`, `strip-1x4`, `grid-2x2`, `grid-2x3`, `duo-2x1`; tiap layout punya jumlah sel, rasio kanvas, gutter, padding |
| FR-CAT-02 | Latar preset | M | ≥ 24 preset (solid, gradien, gambar) dari bucket publik; kategori & preview; loading < 1 dtk (cache) |
| FR-CAT-03 | Template lengkap | M | ≥ 8 template; render sesuai spec; mendukung layout yang dideklarasikan; preview konsisten dengan hasil |
| FR-CAT-04 | Border per foto | M | ≥ 6 gaya; bisa dikombinasikan dengan template; warna border dapat diubah |
| FR-CAT-05 | Filter foto | M | 7 preset: Original, Warm, Cool, B&W, Vintage, Soft, Vivid + slider brightness/contrast/saturation |
| FR-CAT-06 | Stiker | S | ≥ 20 stiker PNG transparan; bisa ditambah, digeser, diskalakan, diputar, dihapus |
| FR-CAT-07 | Teks dinamis | M | Variabel `{{names}}`, `{{date}}`, `{{room}}`, `{{title}}`; tanggal mengikuti zona waktu perangkat |
| FR-CAT-08 | Katalog dapat di-cache | M | Respons memakai ETag + `Cache-Control: public, max-age=3600, stale-while-revalidate=86400`; aset dari CDN |
| FR-CAT-09 | Admin mengelola katalog | S | CRUD via `/admin` (role admin) atau script seed; upload aset ke R2 publik; validasi ukuran & tipe |
| FR-CAT-10 | Kompatibilitas template-layout | M | Template hanya muncul jika layout didukung; jika layout berubah, template di-reset ke default dengan toast |

**Detail layout (referensi kanvas 1×):**

| ID | Nama | Grid | Jumlah sel | Kanvas 1× | Rasio |
|---|---|---|---|---|---|
| `single-1x1` | Single | 1×1 | 1 | 1200×1200 | 1:1 |
| `strip-1x3` | Strip Klasik | 1 kolom × 3 baris | 3 | 600×1800 | 1:3 |
| `strip-1x4` | Strip Panjang | 1×4 | 4 | 600×2400 | 1:4 |
| `grid-2x2` | Grid 4 | 2×2 | 4 | 1200×1200 | 1:1 |
| `grid-2x3` | Grid 6 | 2×3 | 6 | 1200×1800 | 2:3 |
| `duo-2x1` | Duo | 2 kolom × 1 baris | 2 | 1800×900 | 2:1 |

**Mode komposisi (room):**

| Mode | Perilaku | Fase |
|---|---|---|
| `split` | Setiap sel dibagi menjadi N panel vertikal/horizontal; tiap peserta menempati satu panel. Default untuk LDR. | MVP |
| `individual` | Tiap peserta mendapat file sendiri (hanya fotonya) + satu file gabungan grid penuh. | MVP |
| `together` | Semua peserta dipotong (segmentation) dan ditempel ke satu latar bersama. | V2 |

### 8.6 Sesi Foto Tersinkron

| ID | Requirement | Prio | Kriteria Penerimaan |
|---|---|---|---|
| FR-SESS-01 | Host memulai sesi untuk semua peserta | M | Klik "Mulai Sesi" → semua klien menampilkan "Bersiap..." → jadwal shot diterima semua |
| FR-SESS-02 | Sinkronisasi jam klien-server | M | Klien mengirim 5 ping, mengambil median offset; selisih capture antar peserta ≤ 150 ms (p50) pada jaringan normal |
| FR-SESS-03 | Capture lokal resolusi penuh | M | Setiap klien menangkap frame dari `MediaStream` lokal (bukan video WebRTC), long edge 1600 px, JPEG q0.9 |
| FR-SESS-04 | Countdown & kilat serempak | M | Angka countdown dihitung dari timestamp server; flash & suara pada momen yang sama; toleransi visual ±100 ms |
| FR-SESS-05 | Upload paralel dengan progres | M | Tiap shot diunggah ke Worker; indikator "2/2 foto terkirim"; retry otomatis 1× jika gagal |
| FR-SESS-06 | Batas waktu upload | M | Deadline 8 dtk per shot; lewat deadline → status `missed` untuk peserta tersebut, sesi lanjut |
| FR-SESS-07 | Placeholder untuk foto hilang | M | Panel kosong menampilkan siluet + teks "Foto tidak terkirim" agar strip tetap utuh |
| FR-SESS-08 | Ulangi sesi | M | Setelah sesi selesai, host dapat "Ulangi Sesi" (foto lama disimpan sebagai sesi sebelumnya, tidak menimpa) |
| FR-SESS-09 | Semua peserta dapat hasil | M | Setelah `capture_complete`, semua peserta dapat mengakses foto sesi (via endpoint terotorisasi) |
| FR-SESS-10 | Sesi kedaluwarsa / batal | S | Jika host membatalkan atau semua peserta keluar, DO menandai `abandoned` dan membersihkan state |
| FR-SESS-11 | Tidak boleh capture saat tab tidak aktif | S | Jika `document.hidden` saat jadwal, klien menampilkan peringatan sebelum mulai & menunda capture maks 1 shot |
| FR-SESS-12 | Sesi maksimal | M | 1–6 shot; total durasi sesi dibatasi 90 dtk untuk menghindari DO menggantung |
| FR-SESS-13 | Idempoten | S | Upload ulang shot yang sama menimpa key yang sama (tidak menduplikasi baris) |

**Alur state sesi (room):**

```
waiting ──(host start & semua siap)──► arming ──(shot 0 at)──► capturing
   ▲                                      │                        │
   │                                      └──(batal/timeout)──┐    │ (semua shot selesai)
   │                                                           ▼    ▼
   └──(ulangi sesi)────────────────────────────────────────  review ──► ended
```

### 8.7 Video Call & Live Preview (WebRTC)

| ID | Requirement | Prio | Kriteria Penerimaan |
|---|---|---|---|
| FR-RTC-01 | Live preview 1:1 di lobby & sesi | S | Video peserta lain tampil (PiP/panel), latency < 500 ms pada jaringan normal |
| FR-RTC-02 | Kredensial TURN sementara | S | Worker membuat kredensial TTL ≤ 1 jam; tidak ada secret di klien |
| FR-RTC-03 | Koneksi P2P diutamakan, TURN sebagai fallback | S | Indikator menampilkan "Langsung" atau "Relay"; TURN hanya dipakai bila P2P gagal |
| FR-RTC-04 | Kontrol mic & kamera | S | Tombol mute/unmute & kamera on/off; status tersinkron ke peserta lain (ikon) |
| FR-RTC-05 | Kualitas preview rendah, capture tetap tinggi | M | Preview 320×240–640×480, ≤ 500 kbps; foto tetap dari kamera lokal resolusi penuh |
| FR-RTC-06 | Fallback tanpa video | M | Jika WebRTC gagal/izin ditolak → room tetap bisa sesi foto; banner menjelaskan |
| FR-RTC-07 | Tidak ada rekaman | M | Tidak ada perekaman audio/video di server; tidak ada fitur rekam di MVP |
| FR-RTC-08 | Auto-reconnect | S | Putus < 10 dtk → coba ICE restart; gagal → tampilkan tombol "Sambungkan ulang" |
| FR-RTC-09 | SFU untuk >2 peserta | C | Fase 7; MVP hanya P2P 1:1 |
| FR-RTC-10 | Hemat egress | S | Default preview 500 kbps; audio 32 kbps; matikan video saat tab hidden |

### 8.8 Editor & Komposisi (Konva)

| ID | Requirement | Prio | Kriteria Penerimaan |
|---|---|---|---|
| FR-EDT-01 | Kanvas editor sesuai layout & ukuran output | M | Stage Konva menampilkan grid + padding; skala otomatis agar pas layar (fit), tanpa mengubah ukuran ekspor |
| FR-EDT-02 | Terapkan template | M | Pilih template → background kertas, dekorasi, slot foto, teks default dirender; preview ≈ hasil |
| FR-EDT-03 | Terapkan border | M | Border per foto/kanvas; warna dapat diubah; opsi "tanpa border" |
| FR-EDT-04 | Ganti latar per foto (setelah capture) | M | Segmentasi dijalankan saat komposisi (cache hasil); pilihan latar sama seperti capture; tombol "Pakai latar asli" |
| FR-EDT-05 | Filter & penyesuaian | M | Filter preset + slider (brightness, contrast, saturation); berlaku semua foto atau per panel (pilih panel) |
| FR-EDT-06 | Crop & zoom per sel | S | Drag untuk menggeser fokus, pinch/slider zoom 1×–2×; disimpan dalam state |
| FR-EDT-07 | Teks | M | Edit judul, nama, tanggal, caption; pilih font dari 3 pilihan; ukuran, warna, perataan |
| FR-EDT-08 | Stiker | S | Tambah dari katalog; transform (drag, scale, rotate), layer naik/turun, hapus |
| FR-EDT-09 | Warna aksen template | M | Palet aksen sesuai `editable.accentColors`; perubahan langsung |
| FR-EDT-10 | Undo/redo & reset | S | Riwayat ≥ 20 langkah; reset mengembalikan ke default template |
| FR-EDT-11 | Auto-save state edit | S | Tersimpan di IndexedDB per `sessionId`; refresh memulihkan editor |
| FR-EDT-12 | Performa editor | M | Interaksi drag ≥ 45 fps di perangkat mid-range; foto di-cache sebagai `HTMLImageElement` |
| FR-EDT-13 | Ekspor tidak terpengaruh skala layar | M | `pixelRatio` dihitung dari ukuran target, bukan ukuran tampilan |
| FR-EDT-14 | Mode "tanpa edit" | M | Tombol "Langsung unduh tanpa edit" untuk soft file mentah/grid polos |

**Spesifikasi teknis editor:**

- Struktur stage: `Stage → Layer(paper) → Layer(photos) → Layer(decor) → Layer(text) → Layer(stickers) → Layer(ui-handles)`.
- Foto: `Konva.Image` dengan `crop` (x, y, width, height) untuk cover-crop + offset, `filters([Konva.Filters.Brighten, Contrast, ...])` dan `cache()` sebelum apply.
- Stiker: `Konva.Image` + `Konva.Transformer` (rotate enabled, keepRatio, boundBoxFunc untuk batas minimum 24 px).
- Teks: `Konva.Text` dengan `fontFamily` dari 3 font yang sudah dimuat (`document.fonts.load`), `wrap: 'word'`, `ellipsis: true`.
- Template spec = data murni (lihat §23.2) dirender oleh `renderTemplate(spec, layout, photos, tokens)`; tidak ada kode arbitrer dari server (aman dari XSS).
- Export: `stage.toBlob({ mimeType, quality, pixelRatio })`; pastikan `stage.size()` = ukuran referensi, lalu `pixelRatio = targetWidth / referenceWidth`.

### 8.9 Output & Export

| ID | Requirement | Prio | Kriteria Penerimaan |
|---|---|---|---|
| FR-EXP-01 | Tiga jenis output | M | (a) **Soft file biasa**: foto mentah per shot per peserta; (b) **Grid polos** tanpa ornamen; (c) **Versi template + border** |
| FR-EXP-02 | Format PNG & JPG | M | PNG lossless (default 1×), JPG kualitas 80–100 (slider, default 92) |
| FR-EXP-03 | Resolusi | M | 1× (referensi) & 2× (maks 16 MP; otomatis turun ke 1× jika perangkat lemah) |
| FR-EXP-04 | Unduh satuan & ZIP | M | ZIP berisi semua output terpilih dengan struktur folder jelas; nama file konsisten |
| FR-EXP-05 | Penamaan file | M | `barengbooth_<layout>_<YYYYMMDD-HHmm>_<jenis>.<ext>`; untuk ZIP: `barengbooth_<roomCode|solo>_<YYYYMMDD>.zip` |
| FR-EXP-06 | Tanpa watermark | M | Tidak ada logo/teks paksa; branding template hanya jika dipilih pengguna |
| FR-EXP-07 | Metadata EXIF | S | Export canvas tidak menyertakan EXIF; orientasi foto upload dihormati |
| FR-EXP-08 | Simpan ke galeri (login) | S | Tombol "Simpan ke Galeri" mengunggah hasil final + thumbnail; muncul di `/app/galeri` |
| FR-EXP-09 | Estimasi ukuran | C | Tampilkan estimasi ukuran file sebelum unduh |
| FR-EXP-10 | Kegagalan export | M | Jika `toBlob` gagal (memori), turunkan resolusi otomatis & beri tahu pengguna |

**Matriks output:**

| Jenis | Isi | Format | Dipakai untuk |
|---|---|---|---|
| `raw` | 1 file per shot per peserta (tanpa edit) | JPG | Edit sendiri di aplikasi lain |
| `plain` | 1 file grid sesuai layout, tanpa border/template | PNG/JPG | Foto bersih |
| `framed` | 1 file dengan template + border + teks + stiker | PNG/JPG | Hasil utama ala photobooth |
| `zip` | Gabungan semua di atas | ZIP | Simpan semua sekaligus |

### 8.10 Galeri & Berbagi

| ID | Requirement | Prio | Kriteria Penerimaan |
|---|---|---|---|
| FR-GAL-01 | Daftar galeri pengguna | S | Grid kartu dengan thumbnail, judul, tanggal, jenis output; pagination cursor |
| FR-GAL-02 | Detail hasil | S | Pratinjau besar, metadata (layout, template, ukuran), tombol unduh, hapus, bagikan |
| FR-GAL-03 | Hapus hasil | S | Soft delete → hilang dari daftar; objek R2 dihapus saat cleanup |
| FR-GAL-04 | Share link publik acak | S | Slug 21 karakter; halaman `/g/:slug` menampilkan hasil + tombol unduh; `noindex, nofollow` |
| FR-GAL-05 | Cabut share | S | Menghapus slug → link lama 404 |
| FR-GAL-06 | Privasi default | M | Semua hasil `private`; tidak ada halaman publik tanpa aksi eksplisit |
| FR-GAL-07 | Laporan konten | C | Tombol "Laporkan" pada halaman publik → tercatat untuk admin |
| FR-GAL-08 | Batas galeri | M | Maks 200 item per user; guest 10 item; jika penuh → minta hapus |

### 8.11 Notifikasi & Undangan

| ID | Requirement | Prio | Kriteria Penerimaan |
|---|---|---|---|
| FR-NOTIF-01 | Undangan room tercatat di D1 | S | Host memilih teman → baris `room_invites` + link unik |
| FR-NOTIF-02 | Halaman undangan | S | `/undangan/:token` validasi status & kedaluwarsa → arahkan join room |
| FR-NOTIF-03 | Daftar undangan di dashboard | S | Section "Undangan masuk" dengan tombol Terima/Tolak |
| FR-NOTIF-04 | Notifikasi realtime | C | Fase 4: Inbox Durable Object per user + WebSocket; MVP memakai polling 30 dtk saat tab aktif |
| FR-NOTIF-05 | Toast & badge | S | Badge jumlah undangan/permintaan di header; toast saat aksi berhasil/gagal |

### 8.12 Admin & Kurasi Konten

| ID | Requirement | Prio | Kriteria Penerimaan |
|---|---|---|---|
| FR-ADM-01 | Akses admin berbasis role | S | Hanya `users.role='admin'`; route `/admin` dilindungi di klien & server |
| FR-ADM-02 | CRUD template/border/background/sticker | S | Form + upload aset; validasi tipe & ukuran; preview sebelum simpan |
| FR-ADM-03 | Seed katalog awal | M | Script `pnpm seed:catalog` mengunggah aset ke R2 publik + insert D1 (idempoten) |
| FR-ADM-04 | Moderasi laporan | C | Daftar laporan share page; tindakan: nonaktifkan slug / hapus |
| FR-ADM-05 | Statistik ringan | C | Jumlah sesi, room, export per hari (query D1 terbatas) |

### 8.13 Penanganan Error, Edge Case & Degradasi

| Skenario | Perilaku yang Diharapkan |
|---|---|
| Izin kamera ditolak | Layar penjelasan + tombol "Coba lagi" + opsi unggah foto (solo) |
| Tidak ada kamera | Deteksi `enumerateDevices` → arahkan ke upload foto |
| HTTPS tidak aktif | Pesan "Kamera memerlukan koneksi aman (HTTPS)" |
| Tab di background saat countdown | Peringatan sebelum mulai; jika tetap terjadi, shot ditandai `missed` dengan pesan |
| Peserta disconnect saat sesi | Status "Terputus"; shot-nya `missed`; sesi tetap selesai; bisa rejoin setelahnya |
| Host disconnect | Lobby: migrasi host setelah 20 dtk. Sesi berjalan: sesi dijeda maks 15 dtk, lalu selesai dengan foto yang ada |
| Upload gagal / lambat | Retry 1× otomatis dengan backoff 1 dtk; jika tetap gagal → `missed` |
| Kuota free tier habis (00:00 UTC) | Worker mengembalikan halaman 429 ramah + penjelasan; tidak crash |
| Room code salah 5× | Cooldown 60 dtk per IP (Turnstile setelah 3× gagal) |
| Dua tab akun yang sama join room | Tab terbaru menggantikan koneksi lama; tab lama menampilkan "Sesi dibuka di tab lain" |
| Kamera dipakai aplikasi lain | Error `NotReadableError` + instruksi menutup aplikasi lain |
| Penyimpanan perangkat penuh (IndexedDB) | Fallback ke memori + peringatan; export tetap bisa |
| MediaPipe gagal dimuat | Ganti latar dinonaktifkan dengan info; capture & export tetap jalan |
| WebGL tidak tersedia | Konva tetap jalan (canvas 2D); segmentasi memakai delegate CPU (lebih lambat) |
| Foto terlalu besar untuk canvas | Batasi dimensi output 4096 px; turunkan resolusi otomatis |
| Zona waktu berbeda | Tanggal di template memakai zona waktu masing-masing perangkat, ditampilkan dengan label zona |
| Free plan limit DO (100k/hari) | Fitur room menampilkan pesan "Coba lagi nanti"; solo booth tetap berjalan (tanpa DO) |

---

## 9. Spesifikasi Real-time (Durable Object & WebSocket)

### 9.1 Model Durable Object

- **Class:** `RoomDO` (satu namespace `ROOMS`).
- **Identitas:** `env.ROOMS.idFromName(roomCode)` → satu room = satu object.
- **Storage:** SQLite-backed (`ctx.storage.sql`), wajib untuk free plan.
- **WebSocket:** Hibernation API (`ctx.acceptWebSocket(server, [tag])`), handler `webSocketMessage`, `webSocketClose`, `webSocketError`, `webSocketOpen` tidak dipakai.
- **Attachment:** `{ key, role, joinedAt }` (≤ 2 KB).
- **Alarm:** heartbeat sweep 20 dtk, timeout sesi 30 dtk setelah shot terakhir, cleanup room idle 30 menit, hapus state 1 jam setelah `ended`.
- **Broadcast:** `ctx.getWebSockets()` / filter tag; kirim JSON string; hindari payload > 8 KB.
- **Idempotensi:** setiap aksi klien membawa `clientMsgId`; DO menyimpan 50 ID terakhir per peserta untuk dedupe.

### 9.2 Envelope Pesan

Semua pesan WebSocket memakai JSON dengan bentuk:

```json
{
  "v": 1,
  "id": "c_01HX...",
  "type": "config.update",
  "ts": 1766220000000,
  "payload": {}
}
```

- `id`: ID unik pesan dari klien (untuk dedupe & ack).
- `ts`: waktu klien (epoch ms) — hanya informasi.
- Server membalas aksi penting dengan `ack { ref: <id> }` atau `error { ref, code, message }`.

### 9.3 Pesan Klien → Server

| Type | Payload | Otorisasi | Efek |
|---|---|---|---|
| `hello` | `{ participantToken, displayName? }` | Token peserta | Validasi, daftarkan koneksi, kirim `room.state` |
| `ping` | `{ clientTime }` | Peserta | Balas `pong { clientTime, serverTime }` |
| `ready.set` | `{ ready: boolean }` | Peserta | Update status siap + broadcast |
| `config.update` | `RoomConfig` (partial) | Host | Validasi + broadcast `config.updated` |
| `session.start` | `{ force?: boolean }` | Host | Validasi state & kesiapan → jadwalkan sesi |
| `session.cancel` | `{}` | Host | Batalkan sesi yang belum capture |
| `shot.uploaded` | `{ sessionId, shotIndex }` | Peserta | Tandai upload selesai untuk peserta tsb |
| `session.retake` | `{}` | Host | Sesi baru dengan konfigurasi sama |
| `room.end` | `{}` | Host | Akhiri room |
| `participant.kick` | `{ key }` | Host | Keluarkan peserta |
| `host.transfer` | `{ key }` | Host | Pindahkan host |
| `rtc.offer` | `{ to, sdp }` | Peserta | Relay ke peserta target |
| `rtc.answer` | `{ to, sdp }` | Peserta | Relay |
| `rtc.ice` | `{ to, candidate }` | Peserta | Relay |
| `rtc.state` | `{ mic, cam }` | Peserta | Broadcast status perangkat |
| `emote` | `{ emoji }` | Peserta | Broadcast reaksi (rate limit 1/dtk) |
| `leave` | `{}` | Peserta | Keluar dari room |

### 9.4 Pesan Server → Klien

| Type | Payload | Kapan |
|---|---|---|
| `room.state` | `{ room, self, participants, config, session }` | Setelah `hello`/reconnect |
| `participant.joined` | `{ participant }` | Peserta baru |
| `participant.left` | `{ key, reason }` | Keluar/disconnect |
| `participant.updated` | `{ key, patch }` | Siap/status mic-cam berubah |
| `host.changed` | `{ hostKey }` | Migrasi/transfer host |
| `config.updated` | `{ config, updatedBy }` | Host mengubah konfigurasi |
| `session.scheduled` | `{ sessionId, config, shots, serverTime, uploadDeadlineMs }` | Sesi dimulai |
| `session.arming` | `{ sessionId, startsAt }` | 3 dtk sebelum shot pertama |
| `shot.status` | `{ shotIndex, uploaded: [keys], missing: [keys] }` | Progres upload |
| `session.capture_complete` | `{ sessionId, photos: [...] }` | Semua shot selesai/timeout |
| `session.failed` | `{ reason }` | Gagal start (peserta belum siap, dsb.) |
| `room.ended` | `{ reason }` | Host menutup/expired |
| `kicked` | `{ reason }` | Peserta dikeluarkan |
| `rtc.offer/answer/ice` | `{ from, ... }` | Relay signaling |
| `emote` | `{ from, emoji }` | Reaksi |
| `pong` | `{ clientTime, serverTime }` | Balasan ping |
| `ack` | `{ ref }` | Aksi diterima |
| `error` | `{ ref?, code, message }` | Validasi/otorisasi gagal |

### 9.5 Contoh: `session.scheduled`

```json
{
  "v": 1,
  "id": "s_8812",
  "type": "session.scheduled",
  "ts": 1766220000000,
  "payload": {
    "sessionId": "ses_9f2Kx",
    "config": {
      "layoutId": "strip-1x3",
      "compositionMode": "split",
      "backgroundId": "sunset-sky",
      "templateId": "tpl_polaroid_love",
      "borderId": "bdr_film35",
      "shotsCount": 3,
      "countdownSeconds": 3,
      "intervalSeconds": 3,
      "filterId": "warm",
      "mirror": true,
      "rtcEnabled": true
    },
    "shots": [
      { "index": 0, "at": 1766220004000 },
      { "index": 1, "at": 1766220008000 },
      { "index": 2, "at": 1766220012000 }
    ],
    "serverTime": 1766219999000,
    "uploadDeadlineMs": 8000
  }
}
```

### 9.6 Sinkronisasi Jam

1. Saat WS terbuka, klien mengirim `ping` 5× dengan jeda 200 ms.
2. Untuk setiap balasan: `offset = serverTime + rtt/2 - clientTime`, `rtt = t1 - t0`.
3. Ambil **median offset** dari 5 sampel; simpan `clockOffset`.
4. Selama di room, ulangi setiap 30 dtk (3 sampel).
5. Saat capture: `waitMs = shot.at - (Date.now() + clockOffset)`; jika `waitMs < 0` dan > -500 ms → capture langsung; jika lebih kecil → `missed`.
6. Tampilkan countdown dari `shot.at`, bukan dari timer lokal yang berjalan sendiri (hindari drift).

### 9.7 State Machine Room (otoritatif di DO)

| State | Event | Transisi | Aksi |
|---|---|---|---|
| `waiting` | `participant.joined` | `waiting` | Broadcast; update D1 |
| `waiting` | `ready.set` | `waiting` | Broadcast |
| `waiting` | `session.start` (semua siap / force) | `arming` | Buat `photo_sessions` D1; broadcast `session.scheduled` |
| `arming` | waktu shot 0 tiba | `capturing` | Broadcast `session.arming` |
| `capturing` | semua shot selesai | `review` | Finalisasi D1; broadcast `session.capture_complete` |
| `capturing` | timeout total 90 dtk | `review` | Finalisasi dengan `missed` |
| `review` | `session.retake` | `arming` | Sesi baru |
| `review` | `room.end` / host keluar permanen | `ended` | Broadcast `room.ended`; cleanup alarm |
| `waiting` | idle 30 menit | `expired` | Broadcast; update D1 |
| `arming`/`capturing` | host disconnect > 15 dtk | tetap | Jeda; jika > 45 dtk → selesaikan dengan foto ada |

### 9.8 Aturan Otorisasi

- Hanya `role='host'` yang boleh: `config.update`, `session.start`, `session.cancel`, `session.retake`, `room.end`, `participant.kick`, `host.transfer`.
- Peserta hanya boleh mengubah status dirinya sendiri.
- `rtc.*` hanya boleh dikirim ke peserta di room yang sama; target harus valid.
- Semua payload divalidasi Zod di DO; payload invalid → `error` + koneksi tetap.
- Rate limit per koneksi: 20 pesan/dtk; `emote` 1/dtk; pelanggaran berulang → tutup koneksi (kode 1008).

### 9.9 Reconnect & Hibernation

- Token peserta (JWT) disimpan di `sessionStorage`; refresh halaman → reconnect otomatis dengan token yang sama.
- Saat `hello`, DO memulihkan peserta dari SQLite; jika state `capturing`, peserta menerima `session.scheduled` dengan sisa jadwal (shot yang sudah lewat ditandai `missed`).
- Hibernation: DO tidak menyimpan timer di memori; semua timer memakai `setAlarm`. Saat bangun, state dibaca dari SQLite + attachment WS.
- Setelah 1 jam `ended`, DO memanggil `ctx.storage.deleteAll()`.

### 9.10 Batasan & Kuota

- Maks 2 koneksi WS per peserta (tab baru menggantikan yang lama).
- Payload maks 8 KB; SDP ditolak jika > 16 KB (tidak normal untuk 1:1).
- Total peserta per room: 2 (MVP).
- Jika kuota DO harian habis, endpoint join mengembalikan `503 SERVICE_UNAVAILABLE` dengan pesan ramah.

---

## 10. Spesifikasi REST API

### 10.1 Konvensi

- Base path: `/api`.
- Format: JSON (`application/json`), kecuali upload biner/multipart.
- Autentikasi: cookie sesi Better Auth untuk user; `Authorization: Bearer <participantToken>` untuk aksi room/upload; `guest_id` cookie (HttpOnly, signed) untuk tamu.
- Envelope sukses: `{ "success": true, "data": ... }`.
- Envelope error: `{ "success": false, "error": { "code": "ROOM_FULL", "message": "...", "details": {...} } }`.
- Validasi: Zod di setiap route; error → `422 VALIDATION_ERROR` dengan `details.issues`.
- Pagination: cursor (`?cursor=...&limit=20`), response `{ items, nextCursor }`.
- Semua route state-changing memeriksa `Origin` header terhadap `trustedOrigins`.
- Cache: GET katalog memakai `Cache-Control` publik; endpoint privat `no-store`.

### 10.2 Daftar Endpoint

| Method | Path | Auth | Deskripsi |
|---|---|---|---|
| ALL | `/api/auth/*` | — | Handler Better Auth (login, callback, logout, session) |
| GET | `/api/me` | User | Profil + statistik ringan |
| PATCH | `/api/me` | User | Ubah nama/username/avatar |
| DELETE | `/api/me` | User | Hapus akun + data |
| GET | `/api/friends` | User | Daftar teman |
| GET | `/api/friends/requests` | User | Permintaan masuk & keluar |
| POST | `/api/friends/requests` | User | `{ friendCode }` → kirim permintaan |
| POST | `/api/friends/requests/:id/respond` | User | `{ action: "accept" \| "decline" }` |
| DELETE | `/api/friends/:userId` | User | Hapus teman |
| POST | `/api/friends/:userId/block` | User | Blokir |
| POST | `/api/rooms` | User/Guest | Buat room |
| GET | `/api/rooms/:code` | Publik (rate limit) | Metadata ringkas room |
| POST | `/api/rooms/:code/join` | User/Guest | Join → participantToken |
| GET | `/api/rooms/:code/ws` | Peserta | Upgrade WebSocket ke DO |
| GET | `/api/rooms/mine` | User | Riwayat room |
| POST | `/api/rooms/:code/invites` | User (host) | Undang teman |
| DELETE | `/api/rooms/:code` | Host | Akhiri room |
| GET | `/api/sessions/:id` | Peserta | Detail sesi + foto |
| POST | `/api/sessions/:id/shots/:shotIndex` | Peserta | Upload biner foto |
| GET | `/api/files/photos/:photoId` | Peserta/Pemilik | Stream foto dari R2 |
| POST | `/api/uploads/background` | User/Guest | Upload latar kustom |
| GET | `/api/catalog/layouts` | Publik | Daftar layout (statis) |
| GET | `/api/catalog/templates` | Publik | Template + preview |
| GET | `/api/catalog/borders` | Publik | Border |
| GET | `/api/catalog/backgrounds` | Publik | Latar preset |
| GET | `/api/catalog/stickers` | Publik | Stiker |
| GET | `/api/gallery` | User | Galeri pengguna |
| POST | `/api/gallery` | User | Simpan hasil (multipart) |
| GET | `/api/gallery/:id` | Pemilik | Detail |
| DELETE | `/api/gallery/:id` | Pemilik | Hapus |
| POST | `/api/gallery/:id/share` | Pemilik | Buat slug publik |
| DELETE | `/api/gallery/:id/share` | Pemilik | Cabut slug |
| GET | `/api/public/g/:slug` | Publik | Metadata share page |
| POST | `/api/public/g/:slug/report` | Publik | Laporkan konten |
| GET | `/api/rtc/turn-credentials` | Peserta | Kredensial TURN sementara |
| GET | `/api/health` | Publik | Health check + versi |
| GET | `/api/undangan/:token` | Publik/User | Validasi undangan |

### 10.3 Contoh Request/Response

**Buat room**

```http
POST /api/rooms
Content-Type: application/json

{ "displayName": "Dimas", "roomName": "Date Night" }
```

```json
{
  "success": true,
  "data": {
    "room": { "id": "rom_7x1", "code": "K7M2QX", "status": "waiting", "maxParticipants": 2 },
    "self": { "participantId": "par_a1", "role": "host", "displayName": "Dimas" },
    "participantToken": "eyJhbGciOi...",
    "shareUrl": "https://barengbooth.id/ruang/K7M2QX",
    "expiresAt": 1766306400000
  }
}
```

**Join room**

```http
POST /api/rooms/K7M2QX/join
Content-Type: application/json

{ "displayName": "Salsa" }
```

Error jika penuh:

```json
{ "success": false, "error": { "code": "ROOM_FULL", "message": "Room ini sudah penuh (2/2)." } }
```

**Upload shot**

```http
POST /api/sessions/ses_9f2Kx/shots/0
Authorization: Bearer <participantToken>
Content-Type: image/jpeg

<binary JPEG ≤ 3 MB>
```

```json
{ "success": true, "data": { "photoId": "pho_1", "r2Key": "rooms/.../shot-0.jpg", "shotIndex": 0 } }
```

**Katalog**

```http
GET /api/catalog/templates?category=ldr
```

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "tpl_polaroid_love",
        "slug": "polaroid-love",
        "name": "Polaroid Love",
        "category": "ldr",
        "supportedLayouts": ["strip-1x3", "strip-1x4", "grid-2x2"],
        "previewUrl": "https://cdn.barengbooth.id/templates/polaroid-love/preview.webp",
        "specUrl": "https://cdn.barengbooth.id/templates/polaroid-love/spec.json"
      }
    ]
  }
}
```

### 10.4 Kode Error

| HTTP | Code | Arti |
|---|---|---|
| 400 | `BAD_REQUEST` | Request tidak valid secara umum |
| 401 | `AUTH_REQUIRED` | Butuh login |
| 401 | `INVALID_TOKEN` | Token peserta/sesi tidak valid/kedaluwarsa |
| 403 | `FORBIDDEN` | Bukan host/pemilik |
| 404 | `NOT_FOUND` | Resource tidak ada |
| 404 | `ROOM_NOT_FOUND` | Kode room tidak dikenal |
| 409 | `ROOM_FULL` | Kapasitas penuh |
| 409 | `ALREADY_JOINED` | Sudah menjadi peserta |
| 410 | `ROOM_ENDED` | Room sudah berakhir/kedaluwarsa |
| 413 | `UPLOAD_TOO_LARGE` | Melebihi batas ukuran |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Bukan JPEG/PNG/WebP |
| 422 | `VALIDATION_ERROR` | Gagal validasi Zod |
| 429 | `RATE_LIMITED` | Terlalu banyak permintaan |
| 429 | `QUOTA_EXCEEDED` | Kuota free tier habis |
| 500 | `INTERNAL_ERROR` | Kesalahan tak terduga |
| 503 | `SERVICE_UNAVAILABLE` | DO/Realtime tidak tersedia sementara |

### 10.5 Middleware & Utilitas

| Middleware | Fungsi |
|---|---|
| `requestId` | Menambahkan `X-Request-Id` untuk log |
| `logger` | Log method, path, status, durasi (tanpa PII) |
| `secureHeaders` | CSP, HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy |
| `originCheck` | Validasi `Origin` untuk request non-GET |
| `requireUser` | Ambil sesi Better Auth, 401 jika tidak ada |
| `optionalUser` | Sesi jika ada, tanpa 401 |
| `guestCookie` | Pastikan `guest_id` ada (signed) |
| `requireParticipant` | Validasi participantToken (jose HS256) |
| `rateLimit` | Counter per IP/user/route (lihat §14.4) |
| `zodValidate` | Validasi body/query/params |

---

## 11. Storage, Upload & Retensi File

### 11.1 Dua Bucket R2

| Bucket | Akses | Isi | Cara akses |
|---|---|---|---|
| `barengbooth-public` | Publik via custom domain `cdn.<domain>` | Template, border, background preset, stiker, preview | Langsung dari browser (tanpa Worker) → hemat request |
| `barengbooth-private` | Privat | Foto sesi mentah, hasil galeri, latar upload pengguna | Hanya via Worker `/api/files/*` setelah otorisasi |

### 11.2 Aturan Upload

| Jenis | Max ukuran | Tipe | Resolusi | Validasi |
|---|---|---|---|---|
| Shot kamera | 3 MB | `image/jpeg` | long edge ≤ 1600 px | Magic bytes `FF D8 FF`; dimensi dicek via header; token peserta |
| Latar upload | 8 MB | JPEG/PNG/WebP | di-resize klien ≤ 1920 px | Magic bytes; tanpa SVG; owner = user/guest |
| Hasil galeri | 15 MB | PNG/JPG | ≤ 16 MP | Magic bytes; pemilik sesi |
| Avatar | 2 MB | JPEG/PNG/WebP | 256×256 | Magic bytes; gambar persegi |

**Prinsip:**
- Validasi **magic bytes** di Worker (bukan hanya `Content-Type` header).
- Nama file dibuat server (UUID/nanoid), tidak memakai nama dari klien.
- JPEG/PNG/WebP didekode ulang di klien (canvas) sehingga metadata berbahaya & EXIF hilang.
- **SVG ditolak** untuk semua upload pengguna.
- Upload lewat Worker (bukan presigned URL langsung dari klien) untuk MVP: sederhana, aman, dan file ≤ 3 MB tidak membebani CPU (streaming `request.body` ke R2).
- Untuk ukuran besar di masa depan: presigned URL via SigV4 (`aws4fetch`) dengan expiry 5 menit.

### 11.3 Alur Upload Shot (detail)

1. Klien menangkap frame → `canvas.toBlob('image/jpeg', 0.9)` → Blob ≤ 3 MB.
2. Klien `POST /api/sessions/:id/shots/:index` dengan `Authorization: Bearer <participantToken>`.
3. Worker memvalidasi token (room & peserta cocok), status sesi masih `capturing`, shot index valid, ukuran & magic bytes.
4. Worker `PUT` ke R2 dengan key deterministik `rooms/<roomId>/sessions/<sessionId>/<participantKey>/shot-<n>.jpg`.
5. Worker `INSERT ... ON CONFLICT DO NOTHING` ke `session_photos` (idempoten).
6. Worker memanggil DO (`stub.fetch('/internal/shot-uploaded', ...)`) → DO broadcast `shot.status`.
7. Klien mengirim pesan WS `shot.uploaded` sebagai konfirmasi tambahan (jika WS sehat); jika WS putus, status tetap dihitung dari langkah 6.

**Mengapa DO diberi tahu oleh Worker, bukan klien?** Agar status upload tidak bisa dipalsukan dan tetap akurat walau WS klien terputus.

### 11.4 Pengambilan Foto (Download)

- `GET /api/files/photos/:photoId` → cek token peserta atau pemilik galeri → stream objek R2 dengan `Cache-Control: private, max-age=86400`, `Content-Type` dari metadata, `ETag`.
- Foto sesi hanya bisa diakses peserta room yang bersangkutan (token) selama sesi/room masih berlaku atau lewat galeri.
- Share page publik: `GET /api/public/g/:slug` mengembalikan metadata + URL gambar publik yang di-stream Worker dengan `Cache-Control: public, max-age=3600` (slug susah ditebak).

### 11.5 Retensi (ringkas dari §7.5)

- Cron harian `0 3 * * *` (UTC) → hapus objek & baris kedaluwarsa per batch 200.
- R2 lifecycle rule tambahan pada prefix `rooms/` (expire 7 hari) sebagai pengaman kedua.
- Saat user menghapus akun: hapus bertahap (R2 by prefix, D1 by user_id) dan tandai job selesai.

### 11.6 Estimasi Ukuran File

| Item | Perkiraan |
|---|---|
| 1 shot JPEG 1600 px q0.9 | 300–500 KB |
| 1 sesi room 2 peserta × 4 shot | ± 3,2 MB |
| Hasil `framed` PNG 1× (strip 600×1800) | 0,6–1,5 MB |
| Hasil `framed` PNG 2× (1200×3600) | 2–5 MB |
| Hasil `framed` JPG 2× | 0,5–1,2 MB |
| Thumbnail 480 px WebP | 30–60 KB |

---

## 12. Desain Video Call (WebRTC + Cloudflare Realtime)

### 12.1 Tujuan

Video call di BarengBooth **bukan** untuk kualitas siaran, melainkan untuk **kehadiran bersama**: melihat ekspresi pasangan/teman saat pose. Karena itu:

- **Preview call memakai bitrate rendah** (320×240–640×480, ≤ 500 kbps video, 32 kbps audio, `contentHint: 'motion'`).
- **Foto tetap diambil dari kamera lokal resolusi penuh** (1600 px), bukan dari track remote → kualitas hasil tidak bergantung pada kualitas call.
- Call bersifat **opsional & dapat gagal tanpa merusak sesi**.

### 12.2 Topologi MVP (2 peserta)

```
Peserta A ◄─── WebRTC P2P (DTLS-SRTP) ───► Peserta B
     │                                         │
     └──── STUN stun.cloudflare.com (gratis) ──┘
     │                                         │
     └──── TURN relay (hanya jika P2P gagal) ──┘
              turn.cloudflare.com (Realtime)
```

- **STUN** `stun.cloudflare.com:3478` (gratis, tanpa batas).
- **TURN** kredensial sementara dari Worker: `GET /api/rtc/turn-credentials` → Worker memanggil API Cloudflare Realtime TURN dengan `TURN_KEY_ID` + `TURN_KEY_API_TOKEN` (secret) → mengembalikan `{ iceServers, ttl }` dengan TTL ≤ 1 jam → cache di memori Worker per 50 menit.
- **SFU** (Cloudflare Realtime SFU) disiapkan untuk Fase 7 (3–4 peserta) — API sesi/track, belum dipakai di MVP.

### 12.3 Signaling

- Lewat `RoomDO` (pesan `rtc.offer`, `rtc.answer`, `rtc.ice`) — tidak ada server signaling terpisah.
- Politeness ditentukan oleh urutan join: peserta yang lebih dulu = **impolite**, yang belakangan = **polite** (perfect negotiation pattern).
- `RTCPeerConnection` dibuat saat kedua peserta di room dan `rtcEnabled=true` di config.
- `ontrack` → pasang `MediaStream` ke elemen `<video autoplay playsinline muted>`. Audio remote diatur lewat tombol speaker/mute.
- Saat salah satu keluar → `pc.close()` dan bersihkan.

### 12.4 Kendala Kamera

- Kamera yang sama dipakai untuk capture resolusi tinggi dan preview call → satu `MediaStream` dengan track video; `RTCRtpSender.setParameters` menurunkan bitrate & skala untuk call, sementara capture lokal tetap memakai resolusi penuh.
- Jika perangkat lemah (≤ 2 core / memori kecil), klien otomatis menurunkan preview ke 320×240 dan fps 15.
- `document.hidden` → matikan track video preview (hemat egress), aktifkan lagi saat kembali.

### 12.5 Indikator Kualitas & Fallback

| Kondisi | Tampilan | Perilaku |
|---|---|---|
| Terhubung langsung | Badge hijau "Langsung" | Normal |
| Terhubung via TURN | Badge kuning "Relay" | Normal, catat event analytics |
| Sedang menghubungkan | Badge abu "Menyambungkan…" | Timeout 12 dtk |
| Gagal | Badge merah "Video tidak tersedia" | Banner + tombol "Coba lagi"; sesi foto tetap bisa |
| Izin kamera ditolak | Pesan izin | Tanpa video; solo upload foto tetap tersedia |

### 12.6 Estimasi Pemakaian Egress (Free Tier 1.000 GB/bulan)

| Skenario | Bitrate | Egress per peserta-jam | Kapasitas free tier |
|---|---|---|---|
| Call 1:1 via TURN | 500 kbps video + 32 kbps audio | ± 240 MB | ± 4.300 peserta-jam/bulan |
| Call 1:1 langsung (P2P) | sama | 0 MB (tidak lewat Cloudflare) | tak terbatas |
| Sesi foto tanpa call | — | 0 MB | — |

Artinya: jika 30% call memakai TURN, free tier cukup untuk ± 14.000 peserta-jam/bulan. Monitor egress bulanan di dashboard.

### 12.7 Batasan Keamanan & Privasi

- Tidak ada perekaman media di klien maupun server.
- `getUserMedia` hanya dipanggil setelah aksi pengguna (klik) — memenuhi kebijakan autoplay/izin browser.
- Kredensial TURN berumur pendek dan dibatasi ke room yang valid.
- Tidak ada data pribadi (nama/email) yang dikirim lewat pesan signaling.

---

## 13. UI/UX Specification

### 13.1 Arah Visual

**Konsep:** "Studio foto keliling yang ceria dan jujur" — nuansa kertas foto hangat (cream), tinta gelap yang tegas, aksen coral & mint yang playful. Bukan gradien ungu ala template AI, bukan glassmorphism, bukan neon gelap.

| Token | Nilai | Catatan |
|---|---|---|
| `--color-ink` | `#1F1B2D` | Teks utama, outline tombol |
| `--color-paper` | `#FFF8F0` | Latar halaman |
| `--color-surface` | `#FFFFFF` | Kartu |
| `--color-coral` | `#FF6B5E` | Aksi utama |
| `--color-sun` | `#FFC857` | Highlight, badge |
| `--color-mint` | `#57C7A3` | Sukses, status siap |
| `--color-sky` | `#5BA8FF` | Info, tautan |
| `--color-danger` | `#E5484D` | Error, hapus |
| `--radius-sm/md/lg/pill` | `10 / 16 / 24 / 999 px` | |
| `--shadow-sticker` | `0 2px 0 rgba(31,27,45,.12), 0 12px 32px -12px rgba(31,27,45,.25)` | Kartu & tombol |
| Font display | **Fraunces** (variable, untuk judul & angka countdown) | Di-bundle via `@fontsource-variable/fraunces` |
| Font body | **Plus Jakarta Sans** | Di-bundle via `@fontsource-variable/plus-jakarta-sans` |

**Detail khas:**
- Tombol utama bergaya "stiker": border 2 px tinta, sudut membulat, bayangan keras di bawah (`box-shadow: 0 4px 0 var(--ink)`), tertekan saat diklik.
- Countdown angka raksasa Fraunces dengan animasi "pop" (scale 0.8 → 1.05 → 1).
- Kilat shutter putih 120 ms + suara shutter pendek (dapat dimatikan).
- Bingkai foto sedikit miring (-2° s.d. 2°) pada kartu galeri untuk kesan cetak.
- Emoji **tidak** dipakai sebagai ikon UI; ikon memakai set garis konsisten (mis. Lucide) 1,5 px stroke.
- `prefers-reduced-motion`: semua animasi pop/flash diganti fade 100 ms.

### 13.2 Sitemap & Routing

| Route | Halaman | Akses | Catatan |
|---|---|---|---|
| `/` | Landing | Publik | Value prop, 3 CTA, cara kerja 3 langkah, contoh strip, FAQ |
| `/solo` | Solo Booth | Publik | State machine: config → camera → countdown → review → editor |
| `/ruang/baru` | Buat Room | Publik | Form nama panggilan → langsung redirect `/ruang/:code` |
| `/ruang/gabung` | Gabung Room | Publik | Input kode 6 karakter (auto-format) |
| `/ruang/:code` | Room Experience | Peserta | Lobby → booth → review → editor (satu halaman, tahapan) |
| `/undangan/:token` | Undangan | Publik | Validasi → redirect join |
| `/masuk`, `/daftar` | Auth | Publik | Google + email/password |
| `/app` | Dashboard | User | Sapaan, aksi cepat, undangan masuk, room terakhir |
| `/app/teman` | Teman | User | Daftar teman, permintaan, tambah via Friend ID |
| `/app/galeri` | Galeri | User | Grid hasil, filter jenis |
| `/app/galeri/:id` | Detail hasil | User | Pratinjau, unduh, share, hapus |
| `/app/pengaturan` | Pengaturan | User | Profil, Friend ID, keamanan, hapus akun |
| `/g/:slug` | Share Page | Publik | Hasil + unduh; `noindex` |
| `/admin` | Admin Katalog | Admin | CRUD katalog + moderasi laporan |
| `/syarat`, `/privasi` | Legal | Publik | Syarat & Kebijakan Privasi |
| `*` | 404 | Publik | CTA kembali ke beranda |

### 13.3 Layar Kunci (Wireframe Deskriptif)

**A. Landing (`/`)**
- Header: logo teks "BarengBooth", link "Cara Kerja", "Galeri Contoh", "Masuk".
- Hero: judul "Foto bareng ala photobooth. Gratis, tanpa watermark, walau beda kota." + subteks 1 kalimat + 2 tombol: "Foto Sekarang — Gratis" (primary) dan "Buat Room Bareng" (secondary). Di kanan: contoh strip miring dengan live demo? (statis cukup).
- Tiga kartu cara mulai: Solo / Buat Room / Gabung Room.
- Bagian "Cara kerjanya" 3 langkah dengan ilustrasi nomor.
- Galeri contoh hasil (6 gambar dari template).
- FAQ (akordeon): "Gratis beneran?", "Fotonya disimpan berapa lama?", "Butuh kamera bagus?", "Bisa tanpa login?".
- Footer: tautan legal, kontak, bahasa.

**B. Solo Booth (`/solo`)**
- Step 1 — **Siapkan**: preview kamera besar (4:3, rounded), tombol ganti kamera & mirror di pojok preview. Panel bawah (mobile: bottom sheet): Layout, Latar, Timer, Jumlah pose. Tombol utama "Mulai Foto".
- Step 2 — **Countdown**: overlay angka raksasa + teks pose ("Pose 1: Senyum!"), progress dot shot (● ● ○).
- Step 3 — **Review**: strip thumbnail hasil; tiap shot punya tombol "Ulangi"/"Hapus"; tombol "Lanjut ke Editor" & "Ulangi Semua".
- Step 4 — **Editor**: kanvas di tengah (fit), panel bawah dengan tab: Template · Border · Latar · Filter · Teks · Stiker. Header: tombol Undo/Redo, Reset, dan "Unduh" (primary).
- Step 5 — **Unduh**: modal pilihan jenis output (Mentah / Grid Polos / Versi Template), format, resolusi, lalu tombol unduh & "Simpan ke Galeri".

**C. Room (`/ruang/:code`)**
- **Lobby**: header dengan kode room besar (`K7M2QX`) + tombol salin + tombol bagikan; kartu peserta (host & tamu) dengan avatar inisial, status, mini video preview; panel konfigurasi (khusus host, peserta melihat read-only); tombol "Siap" besar untuk semua; tombol "Mulai Sesi" untuk host (disabled sampai semua siap).
- **Booth**: layout 2 kolom (desktop) / 2 tumpuk (mobile): video diri + video partner; overlay countdown identik di kedua layar; indikator progres upload ("Foto 1/3 terkirim").
- **Hasil/Editor**: sama seperti editor solo, dengan tambahan pemilih "punyaku" (soft file mentah milik sendiri) untuk `individual`, atau strip split untuk `split`.
- **Selesai**: kartu "Sesi selesai" dengan tombol "Ulangi Sesi" (host) & "Buat Room Baru".

**D. Dashboard (`/app`)**
- Kartu sapaan + Friend ID dengan tombol salin.
- Aksi cepat: "Foto Solo", "Buat Room", "Gabung Room".
- Section "Undangan masuk" (jika ada) & "Permintaan teman".
- "Room terakhir" & "Hasil terbaru" (4 kartu).

### 13.4 Komponen UI (inventaris)

`AppHeader`, `AppFooter`, `Button` (primary/secondary/ghost/danger), `IconButton`, `Input`, `Select`, `Textarea`, `Checkbox`, `Modal`, `ConfirmDialog`, `Toast`, `Tabs`, `BottomSheet`, `Card`, `Badge`, `Avatar`, `Spinner`, `EmptyState`, `CopyButton`, `ShareSheet`, `CameraPreview`, `CountdownOverlay`, `ShutterFlash`, `ShotThumbnails`, `LayoutPicker`, `BackgroundPicker`, `TemplatePicker`, `BorderPicker`, `StickerPicker`, `FilterPicker`, `EditorCanvas`, `ExportDialog`, `RoomCodeInput`, `ParticipantCard`, `ReadyToggle`, `VideoPip`, `ConnectionBadge`, `GalleryCard`, `InviteList`.

### 13.5 Microcopy Penting (Bahasa Indonesia, hangat & jelas)

| Konteks | Teks |
|---|---|
| CTA utama landing | "Foto Sekarang — Gratis" |
| Sub-CTA room | "Buat Room, Ajak Dia Foto Bareng" |
| Izin kamera | "BarengBooth butuh akses kamera buat motret. Fotonya cuma diproses di HP kamu." |
| Tombol izin ditolak | "Izinkan Kamera" / "Cara mengizinkan" |
| Countdown | "3… 2… 1… Senyum!" |
| Menunggu partner | "Tinggal tunggu [Nama] siap. Kodenya udah dikirim, kan?" |
| Upload | "Mengirim foto… 1/3" |
| Foto gagal | "Fotonya belum terkirim, tapi tenang — strip tetap jadi." |
| Empty galeri | "Belum ada hasil. Yuk mulai sesi pertamamu!" |
| Hapus akun | "Akun dan semua hasilmu akan dihapus permanen. Ketik HAPUS untuk lanjut." |
| Share | "Link ini bisa dibuka siapa aja yang punya alamatnya. Cabut kapan aja." |
| Room penuh | "Room ini sudah penuh (2/2). Minta host buat room baru, ya." |
| Room berakhir | "Room ini sudah selesai. Mau bikin sesi baru?" |

### 13.6 Responsif & Mobile

- Breakpoint: `sm 640`, `md 768`, `lg 1024`, `xl 1280`. Mobile-first: semua layout dimulai dari 1 kolom.
- Target sentuh minimal 44×44 px.
- Kamera di mobile: `playsinline`, `muted`, `autoplay`; orientasi portrait diutamakan; jika layar landscape, panel editor menjadi samping.
- `100dvh` untuk menghindari masalah address bar mobile; safe-area inset untuk iPhone.
- Mode gelap: tidak wajib MVP (nice-to-have); token warna siap untuk tema gelap nanti.

### 13.7 Aksesibilitas

- Kontras teks ≥ 4.5:1 (cek token: coral `#FF6B5E` hanya untuk latar tombol dengan teks tinta, bukan teks coral di atas putih).
- Fokus terlihat jelas (ring 2 px offset 2 px).
- Semua ikon punya `aria-label`; tombol ikon-only memakai `title`.
- Countdown diumumkan lewat `aria-live="assertive"` hanya di detik 3, 2, 1 (bukan tiap milidetik).
- Editor dapat dioperasikan keyboard: panah untuk menggeser elemen terpilih, `[`/`]` rotasi, `Delete` hapus, `Ctrl/Cmd+Z` undo.
- Tidak mengandalkan warna saja (status siap = ikon centang + teks).
- `prefers-reduced-motion` dihormati.

---

## 14. Non-Functional Requirements

### 14.1 Performa

| ID | Requirement | Target | Cara verifikasi |
|---|---|---|---|
| NFR-PERF-01 | LCP landing (mobile 4G) | < 2,5 dtk | Lighthouse / WebPageTest |
| NFR-PERF-02 | Bundle awal landing | < 180 KB gzip (tanpa MediaPipe/Konva) | `vite build` analisis |
| NFR-PERF-03 | MediaPipe & Konva di-lazy-load | Tidak masuk chunk awal | Cek network tab |
| NFR-PERF-04 | Preview kamera siap | < 3 dtk setelah izin | Stopwatch manual |
| NFR-PERF-05 | Preview segmentation | ≥ 15 fps @ 480p | Profiler |
| NFR-PERF-06 | Export PNG 2× | < 4 dtk di desktop, < 8 dtk di mobile mid-range | Stopwatch |
| NFR-PERF-07 | Respons API (p95) | < 300 ms (non-AI, tanpa upload) | Log durasi |
| NFR-PERF-08 | Sinkronisasi capture | p50 ≤ 150 ms, p95 ≤ 400 ms | Uji 2 perangkat |
| NFR-PERF-09 | Ukuran halaman editor | Tetap responsif ≥ 30 fps saat drag | Profiler |

**Teknik:** code splitting per route (`React.lazy`), import dinamis MediaPipe & Konva, `content-visibility: auto` untuk daftar panjang, gambar `loading="lazy"` + `decoding="async"`, font `font-display: swap` + preload font utama, Service Worker cache untuk aset katalog (opsional), kompresi Brotli otomatis Cloudflare.

### 14.2 Keamanan

| ID | Requirement |
|---|---|
| NFR-SEC-01 | Semua trafik HTTPS; HSTS `max-age=31536000; includeSubDomains`; cookie `Secure; HttpOnly; SameSite=Lax` |
| NFR-SEC-02 | CSP ketat: `default-src 'self'`; `img-src 'self' blob: data: https://cdn.<domain>`; `media-src 'self' blob:`; `connect-src 'self' https://cdn.<domain> wss://<domain>`; `script-src 'self' 'wasm-unsafe-eval'` (kebutuhan WASM MediaPipe); `frame-ancestors 'none'` |
| NFR-SEC-03 | `Permissions-Policy: camera=(self), microphone=(self), geolocation=()` |
| NFR-SEC-04 | Validasi semua input dengan Zod; tolak properti tak dikenal pada update config (`strict()`) |
| NFR-SEC-05 | Otorisasi di server untuk setiap resource: peserta room hanya akses room-nya, pemilik hanya galeri-nya, host hanya aksinya |
| NFR-SEC-06 | Token peserta JWT HS256, TTL ≤ 6 jam, secret di Wrangler Secrets; rotasi tidak memutus sesi lama sampai expire |
| NFR-SEC-07 | Upload: magic bytes, ukuran maks, nama file server-generated, tolak SVG/HTML; tidak ada path traversal pada key R2 |
| NFR-SEC-08 | Rate limit pada auth, buat/join room, upload, tambah teman, share page |
| NFR-SEC-09 | Secret tidak pernah dikirim ke klien; `.dev.vars` & `.env` tidak di-commit |
| NFR-SEC-10 | Dependabot/`pnpm audit` berkala; kunci versi di lockfile |
| NFR-SEC-11 | Turnstile pada pembuatan room anonim & setelah 3× join gagal |
| NFR-SEC-12 | Header `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` |
| NFR-SEC-13 | Escape otomatis React untuk teks pengguna; teks template dirender sebagai teks Konva (bukan HTML) |
| NFR-SEC-14 | Log tidak memuat token, email, atau isi pesan; hanya ID & status |

### 14.3 Privasi

| ID | Requirement |
|---|---|
| NFR-PRIV-01 | Kamera & mikrofon hanya aktif setelah izin eksplisit dan hanya selama dibutuhkan |
| NFR-PRIV-02 | Tidak ada perekaman video call; tidak ada penyimpanan stream |
| NFR-PRIV-03 | Foto hanya bisa diakses peserta sesi & pemilik galeri; share page hanya setelah aksi eksplisit |
| NFR-PRIV-04 | Retensi jelas & ditampilkan di UI: foto mentah 7 hari, galeri guest 14 hari, galeri user 90 hari |
| NFR-PRIV-05 | Pengguna dapat menghapus akun & seluruh datanya kapan saja |
| NFR-PRIV-06 | Tidak ada cookie pihak ketiga, pelacak iklan, atau fingerprinting; analytics memakai Cloudflare Web Analytics (tanpa cookie) |
| NFR-PRIV-07 | Kebijakan Privasi & Syarat Layanan tersedia dalam Bahasa Indonesia, menyebut UU PDP |
| NFR-PRIV-08 | Usia minimum 13 tahun (sesuai syarat layanan); pengguna bertanggung jawab atas izin orang di fotonya |

### 14.4 Rate Limiting (usulan angka awal)

| Aksi | Batas | Scope |
|---|---|---|
| Login/daftar | 10/menit | IP |
| Buat room | 10/jam | IP + guest/user |
| Join room (gagal) | 5/menit lalu Turnstile | IP |
| Pesan WS | 20/dtk | Koneksi |
| Upload shot | 30/menit | Peserta |
| Upload latar | 10/hari | User/guest |
| Simpan galeri | 30/jam | User |
| Tambah teman | 20/hari | User |
| Share page view | 300/menit | IP |

Implementasi: counter di memori isolate + `Cache API` untuk jendela pendek, atau binding **Cloudflare Rate Limiting** (jika kuota free plan mencukupi — verifikasi di dashboard). Hindari menulis counter ke D1 per request (mahal di kuota baris tulis).

### 14.5 Kompatibilitas Browser & Perangkat

| Browser | Status target | Catatan |
|---|---|---|
| Chrome/Edge desktop & Android (2 versi terakhir) | Wajib | Jalur utama pengujian |
| Safari iOS 16+ & macOS | Wajib | `playsinline`, gesture izin, memori kanvas lebih ketat, MediaPipe CPU fallback |
| Firefox desktop & Android | Wajib (best effort) | Cek `getUserMedia` & Konva filter |
| Samsung Internet / Opera | Nice-to-have | Berbasis Chromium |
| WebView in-app (IG/WA) | Sebagian | Arahkan "Buka di browser" untuk kamera |

### 14.6 Reliabilitas & Ketersediaan

| ID | Requirement |
|---|---|
| NFR-REL-01 | Error boundary global di React; kegagalan satu komponen tidak membuat halaman putih |
| NFR-REL-02 | Retry dengan backoff untuk panggilan API idempoten (GET, upload shot dengan key sama) |
| NFR-REL-03 | State room dapat dipulihkan setelah DO hibernasi/restart (semua state hidup di SQLite DO) |
| NFR-REL-04 | Cron cleanup idempoten & aman diulang |
| NFR-REL-05 | Deployment rollback < 2 menit via `wrangler rollback` |
| NFR-REL-06 | Target availability mengikuti SLA Cloudflare; tidak ada server yang perlu dijaga manual |

### 14.7 SEO & Berbagi

- Landing & halaman legal terindeks; halaman `/app/*`, `/ruang/*`, `/g/*` memakai `noindex`.
- Meta title/description Bahasa Indonesia; OG image dinamis statis per halaman (`/og.png`).
- `sitemap.xml` + `robots.txt` (Disallow `/api/`, `/app/`, `/ruang/`, `/admin/`, `/g/`).
- URL share page tidak dapat ditebak (nanoid 21) + `X-Robots-Tag: noindex`.

### 14.8 Maintainability

- TypeScript strict; tidak ada `any` tanpa alasan.
- Skema Zod tunggal di `packages/shared` dipakai klien & server (single source of truth).
- Migrasi Drizzle di-commit; tidak ada perubahan skema manual di produksi.
- Konstanta kuota & batas di satu file `config/limits.ts`.
- Dokumentasi arsitektur & runbook di `docs/`.

---

## 15. Anggaran Free Tier & Strategi Biaya

### 15.1 Estimasi Pemakaian per Sesi

**Sesi solo (tanpa login, tanpa server):** hanya request static assets (gratis) + katalog (cache). Biaya kuota ≈ 0.

**Sesi room 2 peserta × 3 shot:**

| Komponen | Perkiraan per sesi | Catatan |
|---|---|---|
| Worker requests | ± 35–50 | create 1, join 1, WS upgrade 2, upload 6, file fetch ± 6, katalog (cache), auth/session ± 4 |
| Pesan WS masuk | ± 30–50 (ditagih 20:1 → ± 2–3 request) | ping, ready, upload ack, signaling |
| DO requests | ± 40–60 | termasuk relay signaling & broadcast |
| DO duration | ± 15–30 GB-s | Hanya saat aktif memproses (hibernation di antara pesan) |
| D1 rows read | ± 80–150 | |
| D1 rows written | ± 15–25 | room, 2 peserta, sesi, 6 foto, update status |
| R2 Class A (tulis) | ± 8–12 | 6 shot + 2 hasil galeri |
| R2 storage | ± 3 MB (mentah) + ± 2 MB (hasil) | Mentah dihapus 7 hari |

### 15.2 Kapasitas Harian Teoretis (jika hanya room sesi seperti di atas)

| Kuota | Batas gratis | Estimasi pemakaian/sesi | Kapasitas teoretis/hari |
|---|---|---|---|
| Workers requests | 100.000/hari | ~45 | ± 2.200 sesi |
| DO requests | 100.000/hari | ~50 | ± 2.000 sesi |
| DO duration | 13.000 GB-s/hari | ~25 GB-s | ± 520 sesi (durasi paling ketat untuk room) |
| D1 writes | 100.000/hari | ~20 | ± 5.000 sesi |
| D1 reads | 5.000.000/hari | ~120 | ± 40.000 sesi |
| R2 storage | 10 GB | ~3 MB rotasi (7 hari) + galeri | **paling ketat:** ± 50–80 sesi/hari berkelanjutan |
| R2 Class A | 1.000.000/bulan | ~10 | ± 3.300 sesi/hari |
| Realtime egress | 1.000 GB/bulan | ± 240 MB/peserta-jam (jika TURN) | ± 4.300 peserta-jam/bulan |

> **Kesimpulan:** untuk beta ≤ 50 sesi/hari, semua kuota aman dengan retensi di §7.5. Titik jenuh pertama adalah **storage R2** dan **durasi DO**; keduanya dipantau lewat dashboard. Jika terlampaui, opsi termurah adalah upgrade Workers Paid ($5/bulan) atau memperketat retensi — bukan mengubah arsitektur.

### 15.3 Strategi Hemat Kuota (wajib diterapkan)

1. **Static assets gratis**: halaman & aset dari Worker static assets; `run_worker_first` hanya `/api/*`.
2. **Aset katalog lewat bucket publik + custom domain** (tidak melewati Worker sama sekali).
3. **Cache API** untuk GET katalog di Worker (fallback) + `ETag`.
4. **WebSocket, bukan polling** untuk semua state room.
5. **Gambar tidak pernah lewat Worker untuk diproses** — hanya stream R2.
6. **Batch D1**: `db.batch()` untuk insert/update terkait; hindari query per-item di loop.
7. **Jangan menulis counter rate limit ke D1**; pakai memori isolate/Cache API/binding rate limit.
8. **Hapus objek R2 kedaluwarsa** (delete gratis) dan jangan menyimpan thumbnail terpisah jika bisa dihasilkan dari file yang sama.
9. **Preview video call bitrate rendah**; matikan saat tab tersembunyi; P2P diutamakan.
10. **Hindari menyimpan pesan WS di DO secara permanen** — state saja.
11. **Thumbnail katalog WebP ≤ 30 KB**; spec JSON di-cache.
12. **Tidak ada cron lebih dari 1×/hari** di free plan.

### 15.4 Biaya di Luar Free Tier

| Item | Biaya | Kapan mulai bayar |
|---|---|---|
| Domain `.id`/`.com` | ± Rp150–250 ribu/tahun | Sejak hari 1 (wajib untuk produksi) |
| Workers Paid | $5/bulan | Jika butuh > 100k req/hari, CPU > 10 ms, atau DO > kuota |
| R2 tambahan | $0,015–0,0185/GB-bulan | > 10 GB |
| Realtime tambahan | $0,05/GB | > 1.000 GB egress/bulan |
| D1 tambahan | $0,75/GB-bulan, $1/juta baris tulis | > kuota harian |

**Rekomendasi:** mulai di free plan; pasang budget alert di dashboard Cloudflare; tinjau pemakaian mingguan.

---

## 16. Observability & Analytics

### 16.1 Logging & Error Tracking

| Lapisan | Cara | Isi |
|---|---|---|
| Worker | `console.log` terstruktur JSON + `wrangler tail` | requestId, route, status, durasi, kode error (tanpa PII) |
| DO | log di `webSocketMessage` untuk error validasi | roomCode, type, code |
| Klien | Error boundary → `POST /api/client-errors` (rate-limited, sampling 20%) | pesan, stack ringkas, route, userAgent (tanpa data pribadi) |
| Cron | ringkasan jumlah baris/objek dihapus | |
| Uptime | Cron eksternal gratis (mis. UptimeRobot) ke `/api/health` | opsional |

### 16.2 Analytics Produk

- **Cloudflare Web Analytics** (tanpa cookie) untuk page view & performa dasar.
- **Event produk** dikirim `navigator.sendBeacon` ke `/api/events` → disimpan di **Workers Analytics Engine** (jika tersedia di akun) atau agregat harian di D1 (maks 1 baris/hari/event). Jangan simpan event mentah per pengguna di D1.

**Daftar event:**

| Event | Properti |
|---|---|
| `solo_started` | layout_default, device_type |
| `solo_shot_captured` | shot_index, with_background |
| `solo_completed` | shots, duration_ms |
| `solo_exported` | output_type, format, pixel_ratio |
| `room_created` | is_guest, layout |
| `room_joined` | is_guest, via: code \| link \| invite |
| `room_ready` | participants |
| `session_started` | shots, countdown, composition |
| `session_completed` | duration_ms, missed_count |
| `session_abandoned` | stage |
| `rtc_connected` | via: direct \| relay, time_ms |
| `rtc_failed` | reason |
| `gallery_saved` | output_type |
| `share_created` | |
| `export_failed` | reason |

### 16.3 SLO & Peringatan

| Sinyal | Ambang | Aksi |
|---|---|---|
| Error rate API 5xx | > 2% selama 15 menit | Cek `wrangler tail`, rollback jika perlu |
| Kuota harian > 80% | Dashboard Cloudflare | Aktifkan penghematan (matikan preview video default, perketat retensi) |
| Room completion < 40% | Mingguan | Investigasi funnel |
| Export failure > 5% | Mingguan | Cek memori canvas perangkat |

---

## 17. Strategi Testing & QA

### 17.1 Piramida Pengujian

| Level | Tools | Cakupan |
|---|---|---|
| Unit | Vitest | Skema Zod, util layout (cover-crop, ukuran kanvas), clock sync, nama file, reducers Zustand, logika state machine |
| Integrasi Worker | `@cloudflare/vitest-pool-workers` | Route Hono, D1 migrasi + query, R2 mock, DO (`runInDurableObject`, dua WebSocket klien), otorisasi |
| Komponen | Vitest + Testing Library | Picker, modal, form validasi, tombol disabled state |
| E2E | Playwright | Alur solo, editor & export, auth (mock Google), room 2 halaman, reconnect, error kamera |
| Manual | Checklist | Perangkat nyata (Android, iOS, desktop), jaringan lambat, TURN-only |

### 17.2 Mode Kamera Palsu untuk E2E

Chromium flags: `--use-fake-ui-for-media-stream --use-fake-device-for-media-stream` (video warna/hijau bergerak). Untuk menguji upload foto nyata, `--use-file-for-fake-video-capture=fixtures/face.y4m`. Safari/WebKit E2E memakai mock `getUserMedia` via `addInitScript` bila perlu.

### 17.3 Matriks Pengujian Room

| Skenario | Ekspektasi |
|---|---|
| Dua klien healthy | Sesi selesai, 6 foto, komposisi split benar |
| Satu klien menolak upload (delay > 8 dtk) | Shot ditandai `missed`, placeholder muncul |
| Klien refresh di tengah lobby | Rejoin otomatis, state pulih |
| Klien refresh saat capturing | Rejoin, shot lewat ditandai `missed`, sesi tetap selesai |
| Host menutup tab di lobby | Migrasi host setelah 20 dtk |
| Join ke-3 | `ROOM_FULL` |
| Kode salah | Error jelas, tidak membocorkan apakah room ada (pesan generik untuk non-peserta) |
| WS putus sementara | Reconnect dengan backoff 1-2-4 dtk |
| TURN-only (P2P diblokir) | Video tetap tersambung via relay |
| WebRTC gagal total | Banner, sesi foto tetap sukses |

### 17.4 Kriteria Lulus (Quality Gate)

- Semua tes unit & integrasi hijau di CI.
- E2E happy path solo & room hijau di Chromium.
- Tidak ada error console di happy path.
- Lighthouse mobile landing ≥ 90 (performance & accessibility).
- Uji 2 perangkat nyata (1 Android + 1 iOS/desktop) berhasil sesi penuh dengan selisih capture p50 ≤ 150 ms.
- Cek kuota dashboard setelah simulasi 20 room berturut-turut masih < 5% kuota harian.

---

## 18. Roadmap & Fase Rilis

### 18.1 Ringkasan Fase

| Fase | Nama | Hasil Utama | Estimasi (1 dev) | Gate Rilis |
|---|---|---|---|---|
| 0 | Fondasi & Deploy Awal | Repo, Worker, D1, R2, CI, "hello world" live di domain | 3–4 hari | `/api/health` live + landing statis |
| 1 | Solo Booth (MVP Inti) | Foto solo, latar, layout, editor, export | 10–12 hari | Bisa foto & unduh tanpa login di HP |
| 2 | Akun & Auth | Google + email, profil, Friend ID, klaim galeri | 5–6 hari | Login/logout aman di produksi |
| 3 | Room & Sesi Tersinkron | Room 2 orang, lobby, countdown serempak, upload, split | 12–15 hari | 2 perangkat nyata sesi penuh sukses |
| 4 | WebRTC & Teman | Live preview, TURN, friend list, undangan | 8–10 hari | Call tersambung via direct & relay |
| 5 | Katalog, Template & Galeri | 8 template, 6 border, galeri, share page, admin | 7–9 hari | Semua katalog tampil & hasil tersimpan |
| 6 | Hardening, QA & Rilis Publik | Keamanan, a11y, performa, E2E, legal, beta | 7–9 hari | Quality gate §17.4 lulus |
| 7 | V2 (Backlog) | SFU, cutout collage, custom template, PWA, dll. | — | Berdasarkan feedback |

Total estimasi ke rilis publik: **± 9–11 minggu** untuk 1 developer penuh waktu (termasuk buffer belajar). Bisa dipercepat dengan merilis Fase 0–1 lebih dulu sebagai "Solo Booth" publik (soft launch) selagi Fase 2–3 dikerjakan.

### 18.2 Milestone & Kriteria Keluar

- **M0 (akhir Fase 0):** Worker live di domain kustom, static assets + `/api/health` OK, D1 & R2 terhubung, CI hijau.
- **M1 (akhir Fase 1):** Pengguna bisa foto solo & unduh PNG/JPG dari HP. Soft launch.
- **M2 (akhir Fase 2):** Login Google & email berfungsi; dashboard & Friend ID tampil.
- **M3 (akhir Fase 3):** Room 2 orang end-to-end; sesi tersinkron; hasil split bisa diedit & diunduh. Beta tertutup.
- **M4 (akhir Fase 4):** Video call & teman aktif; undangan berfungsi.
- **M5 (akhir Fase 5):** Katalog lengkap, galeri & share page.
- **M6 (akhir Fase 6):** Rilis publik.

---

## 19. Task List Detail

> Legend: `[ ]` belum dikerjakan. ID task merujuk fase. Estimasi dalam hari kerja (perkiraan kasar). Setiap task selesai = kode + tes + review + dokumentasi singkat.

### Fase 0 — Fondasi & Deploy Awal

- [ ] **T0.1 Akun & layanan Cloudflare** — Pastikan akun Cloudflare aktif di Workers Free; aktifkan D1, R2, Realtime (TURN key), Turnstile, Web Analytics; catat `Account ID`. *(0,25 h)*
- [ ] **T0.2 Toolchain lokal** — Node LTS, `pnpm`, Wrangler v4, login `wrangler login`; cek `wrangler whoami`. *(0,25 h)*
- [ ] **T0.3 Inisialisasi monorepo** — `pnpm` workspaces: `apps/web`, `apps/worker`, `packages/shared`; tsconfig strict + path alias `@/` dan `@shared/*`. *(0,5 h)*
- [ ] **T0.4 Scaffold frontend** — Vite + React + TypeScript, Tailwind CSS v4, React Router, Zustand; `index.html` meta Bahasa Indonesia. *(0,5 h)*
- [ ] **T0.5 Scaffold Worker** — Hono + Zod; `wrangler.jsonc` dengan `assets` (binding ke `apps/web/dist`), `run_worker_first: ["/api/*"]`, `not_found_handling: "single-page-application"`, `compatibility_date` terbaru + `nodejs_compat`, binding D1 `DB`, R2 `BUCKET_PUBLIC`/`BUCKET_PRIVATE`, DO `ROOMS`. *(0,5 h)*
- [ ] **T0.6 Drizzle + drizzle-kit** — `drizzle.config.ts`, `db/schema.ts` awal, script `db:generate`, `db:migrate:local`, `db:migrate:remote`. *(0,5 h)*
- [ ] **T0.7 Shared package** — konstanta (batas ukuran, kode room, layout, kode error), skema Zod (`RoomConfig`, `WsMessage`, DTO), tipe TypeScript bersama. *(1 h)*
- [ ] **T0.8 Design tokens & UI kit dasar** — Tailwind theme (§13.1), font Fontsource, komponen `Button`, `Input`, `Card`, `Modal`, `Toast`, `Spinner`, `EmptyState`, `Badge`, `Avatar`. *(1,5 h)*
- [ ] **T0.9 App shell & routing** — `AppHeader`, `AppFooter`, layout responsif, daftar route (§13.2) dengan placeholder, `ErrorBoundary`, halaman 404. *(0,5 h)*
- [ ] **T0.10 Tooling kualitas** — ESLint, Prettier, `tsc --noEmit`, Vitest, Playwright; script `pnpm check` (lint + typecheck + test + build). *(0,5 h)*
- [ ] **T0.11 CI** — GitHub Actions (atau sejenis): install, check, build, `wrangler deploy --dry-run`; cache pnpm. *(0,5 h)*
- [ ] **T0.12 Secrets & env** — `.dev.vars` lokal (tidak di-commit), daftar secrets produksi via `wrangler secret put`; `wrangler types` untuk tipe `Env`. *(0,25 h)*
- [ ] **T0.13 D1 & R2 nyata** — `wrangler d1 create barengbooth-db`, `wrangler r2 bucket create barengbooth-public` & `barengbooth-private`, custom domain `cdn.<domain>` ke bucket publik, migrasi awal ke remote. *(0,5 h)*
- [ ] **T0.14 Deploy pertama & smoke test** — Deploy Worker ke `workers.dev` lalu custom domain; cek `/`, `/api/health`, aset statis, SPA fallback. *(0,5 h)*
- [ ] **T0.15 Halaman legal & statis** — `/syarat`, `/privasi` (draft), `/robots.txt`, `sitemap.xml`, OG image. *(0,5 h)*

### Fase 1 — Solo Booth (MVP Inti)

- [ ] **T1.1 Store solo** — `useBoothStore` (Zustand): state `idle → permission → ready → countdown → capturing → review → editing → exported`; actions & selector; persist ke IndexedDB (idb-keyval). *(0,5 h)*
- [ ] **T1.2 Hook kamera** — `useCamera`: `getUserMedia` (ideal 1280×720/1920×1080, fallback 640×480), enumerasi perangkat, ganti kamera, mirror, cleanup track; error terpetakan (`NotAllowedError`, `NotFoundError`, `NotReadableError`, `OverconstrainedError`, non-HTTPS). *(1 h)*
- [ ] **T1.3 `CameraPreview`** — video `playsinline muted autoplay`, overlay panduan pose, tombol ganti kamera/mirror, status izin. *(0,5 h)*
- [ ] **T1.4 Fallback unggah foto** — input file (JPEG/PNG/WebP ≤ 10 MB) → `createImageBitmap` (hormati orientasi) → disimpan sebagai "shot" pada pipeline yang sama. *(0,5 h)*
- [ ] **T1.5 Pipeline capture** — fungsi `captureFrame(video, {maxEdge: 1600, mirror})` → `OffscreenCanvas`/canvas → `toBlob('image/jpeg', 0.9)`; hitung dimensi; validasi ukuran ≤ 3 MB (turunkan kualitas jika perlu). *(0,5 h)*
- [ ] **T1.6 Countdown & shutter** — komponen `CountdownOverlay` (angka Fraunces, pop), `ShutterFlash`, audio shutter (Web Audio, file kecil, bisa dimatikan), `aria-live`, `navigator.vibrate` opsional; jadwal shot berurutan dengan `setTimeout` yang dikoreksi terhadap waktu target. *(0,5 h)*
- [ ] **T1.7 Integrasi MediaPipe** — pasang `@mediapipe/tasks-vision`; self-host WASM + model `selfie_segmenter` di `public/models` & `public/wasm`; `createImageSegmenter` (GPU → fallback CPU); hook `useSegmentation` untuk video (preview) & gambar (final); pastikan tidak memblokir main thread (OffscreenCanvas/worker bila perlu). *(1,5 h)*
- [ ] **T1.8 Komposisi latar** — fungsi `compositeFrame(foreground, mask, background)` dengan feathering (blur mask) & cover-fit latar; mode `original`, `blur`, `preset`, `custom`; preview 480p ≤ 15 fps (throttle `requestAnimationFrame`), toggle hemat baterai. *(1 h)*
- [ ] **T1.9 Katalog latar (lokal dulu)** — definisi 24 preset (solid, gradien, gambar contoh di `public/backgrounds`), picker grid + kategori; nanti diambil dari API (§Fase 5). *(0,5 h)*
- [ ] **T1.10 Upload latar kustom** — validasi tipe/ukuran di klien, resize ≤ 1920 px, simpan di IndexedDB (solo) atau R2 (setelah login); tampil di picker bagian "Unggahanmu". *(0,5 h)*
- [ ] **T1.11 `LayoutPicker` & definisi layout** — 6 layout (§8.5) dengan geometri sel (`getLayoutGeometry(layoutId)`), preview mini SVG; pilih jumlah shot yang kompatibel dengan layout (mis. strip-1x3 → 3 shot). *(0,5 h)*
- [ ] **T1.12 Review shots** — thumbnail strip, tombol Ulangi/Hapus per shot, "Ulangi Semua", "Lanjut ke Editor"; validasi jumlah shot sesuai layout. *(0,5 h)*
- [ ] **T1.13 Setup Konva & `EditorCanvas`** — stage/layer, `useImage` loader, render kertas + sel foto (cover-crop), skala fit ke container, resize observer, destroy stage saat unmount. *(1 h)*
- [ ] **T1.14 Renderer template (versi awal)** — 2 template contoh + spec JSON; `renderTemplate(spec, layout, photos, tokens)`; teks & dekorasi; font dimuat sebelum render. *(1 h)*
- [ ] **T1.15 Picker editor (versi awal)** — tab Template, Border, Latar, Filter, Teks, Stiker; panel `BottomSheet` di mobile; state editor di `useEditorStore` (dengan riwayat undo/redo). *(1,5 h)*
- [ ] **T1.16 Border & filter** — 6 border (gaya + warna), 7 filter (Konva filters: Brighten, Contrast, Saturation, Sepia/Noir via kombinasi) + slider; `cache()` node sebelum filter. *(1 h)*
- [ ] **T1.17 Teks & stiker** — teks: edit nilai, font (3), ukuran, warna, perataan; stiker: tambah dari katalog (aset lokal awal), `Transformer` drag/scale/rotate, layer naik/turun, hapus. *(1 h)*
- [ ] **T1.18 Crop & zoom per sel** — drag offset di dalam sel + slider zoom 1×–2×; simpan `{x, y, zoom}` per foto. *(0,5 h)*
- [ ] **T1.19 Export engine** — `exportStage({mime, quality, pixelRatio})` → Blob; penamaan file; unduh via `URL.createObjectURL`; `toBlob` null → fallback turunkan resolusi. *(0,5 h)*
- [ ] **T1.20 `ExportDialog` + ZIP** — pilih jenis output (Mentah / Grid Polos / Versi Template), format, resolusi; `client-zip`/`fflate` untuk ZIP; estimasi ukuran; toast sukses. *(1 h)*
- [ ] **T1.21 Halaman `/solo` & routing tahapan** — gabungkan semua komponen; query/state tahapan; tombol kembali yang aman (konfirmasi jika foto belum diekspor). *(0,5 h)*
- [ ] **T1.22 Persistensi & pemulihan** — simpan foto (Blob → IndexedDB), config, langkah; prompt "Lanjutkan sesi terakhir?"; tombol "Mulai Baru" membersihkan. *(0,5 h)*
- [ ] **T1.23 Landing page fungsional** — hero, CTA ke `/solo` & `/ruang/baru`, bagian cara kerja, contoh strip, FAQ; Lighthouse ≥ 90. *(1 h)*
- [ ] **T1.24 Aksesibilitas & responsif solo** — audit keyboard, fokus, aria-live, target sentuh, `prefers-reduced-motion`, uji 360 px & 1440 px. *(0,5 h)*
- [ ] **T1.25 QA manual solo** — Chrome desktop/Android, Safari iOS/macOS, Firefox; jaringan lambat (throttle); kamera ditolak; tanpa kamera; perangkat low-end. *(0,5 h)*

### Fase 2 — Akun & Autentikasi

- [ ] **T2.1 Skema auth** — instal `better-auth`; konfigurasi `createAuth(env)` dengan Drizzle adapter `provider: 'sqlite'`, `schema` mapping ke `users/sessions/accounts/verifications`; `additionalFields` (`friend_code`, `username`, `role`); `usePlural` sesuai kebutuhan; generate skema via CLI Better Auth lalu merge ke `db/schema.ts`. *(1 h)*
- [ ] **T2.2 Google OAuth** — buat OAuth Client di Google Cloud Console (authorized redirect URI: `https://<domain>/api/auth/callback/google` + localhost); simpan `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` sebagai secrets. *(0,5 h)*
- [ ] **T2.3 Email & password** — aktifkan `emailAndPassword` (min 8 karakter, max 72), rate limit Better Auth, `trustedOrigins`, `baseURL`; pastikan cookie aman di produksi. *(0,5 h)*
- [ ] **T2.4 Mount & middleware** — `app.on(['GET','POST'], '/api/auth/*', c => auth.handler(c.req.raw))`; middleware `requireUser`, `optionalUser`; tipe `Variables` Hono (`user`, `session`). *(0,5 h)*
- [ ] **T2.5 Friend code generator** — buat `friend_code` unik saat user dibuat (hook/`databaseHooks.user.create.after` atau di route pertama kali); pastikan tidak bentrok (retry). *(0,5 h)*
- [ ] **T2.6 Halaman `/masuk` & `/daftar`** — form email/password + tombol Google; error jelas (Bahasa Indonesia); redirect `?next=` yang tervalidasi (hanya path internal). *(1 h)*
- [ ] **T2.7 Klien auth** — `createAuthClient` (better-auth/react); `useSession`; sinkron ke `useAuthStore`; tombol keluar. *(0,5 h)*
- [ ] **T2.8 Route guard & redirect** — lindungi `/app/*` dan `/admin`; spinner saat cek sesi; redirect ke `/masuk?next=...`. *(0,5 h)*
- [ ] **T2.9 Onboarding profil** — setelah daftar pertama kali: isi nama tampilan & username (opsional); tampilkan Friend ID + tombol salin. *(0,5 h)*
- [ ] **T2.10 API `/api/me`** — GET (profil + jumlah teman, galeri), PATCH (nama, username dengan validasi unik), DELETE (hapus akun: D1 + R2 prefix + logout). *(1 h)*
- [ ] **T2.11 Halaman `/app` (dashboard)** — sapaan, kartu Friend ID, aksi cepat (Solo/Room/Gabung), section undangan & permintaan teman (placeholder fase 4), room terakhir. *(1 h)*
- [ ] **T2.12 Halaman `/app/pengaturan`** — ubah profil, avatar upload (opsional, resize 256), logout semua perangkat, hapus akun dengan konfirmasi ketik "HAPUS". *(1 h)*
- [ ] **T2.13 Klaim hasil guest** — tombol "Simpan ke akun" di dialog export (jika belum login → arahkan login lalu kembali); pindahkan `gallery` milik `guest_id` ke `user_id`. *(0,5 h)*
- [ ] **T2.14 Uji auth** — sesi bertahan setelah refresh, logout, cookie flags di produksi, rate limit login, akun dihapus benar-benar bersih. *(0,5 h)*

### Fase 3 — Room & Sesi Foto Tersinkron

- [ ] **T3.1 Migrasi D1 room** — tabel `rooms`, `room_participants`, `photo_sessions`, `session_photos`, `gallery` + index & constraint (§7.2); generate & apply migrasi. *(0,5 h)*
- [ ] **T3.2 Token peserta** — `signParticipantToken`/`verifyParticipantToken` (jose HS256, payload `{ sub, roomId, role, kind, exp ≤ 6 jam }`); middleware `requireParticipant`. *(0,5 h)*
- [ ] **T3.3 API buat room** — `POST /api/rooms`: validasi Zod (`displayName` 1–24, `roomName` ≤ 40), generate kode unik (retry ≤ 5), insert room + host participant, panggil DO untuk inisialisasi, kembalikan token & shareUrl; rate limit. *(1 h)*
- [ ] **T3.4 API cek & join room** — `GET /api/rooms/:code` (metadata terbatas), `POST /api/rooms/:code/join` (cek status/penuh, dedupe user/guest yang sama, maks 2, rate limit + Turnstile opsional); pesan error generik untuk kode tak dikenal. *(1 h)*
- [ ] **T3.5 `RoomDO` skeleton** — class `RoomDO extends DurableObject<Env>`; SQLite schema internal (`meta`, `participants`, `session`); `acceptWebSocket` dengan hibernation; attachment `{ key, role }`; routing pesan dengan Zod discriminated union; `ack`/`error`. *(1,5 h)*
- [ ] **T3.6 Protokol WS lengkap** — implementasi semua tipe klien→server & server→klien (§9.3–9.4), kecuali `rtc.*`; rate limit pesan; dedupe `clientMsgId`; broadcast berbasis tag. *(1,5 h)*
- [ ] **T3.7 State machine & otorisasi** — transisi state (§9.7), cek role host, `config.update` dengan validasi kompatibilitas layout-template, `ready.set`, `session.start` (semua siap / force), `session.cancel`, `session.retake`, `room.end`, `kick`, `host.transfer`. *(1,5 h)*
- [ ] **T3.8 Persistensi & alarm DO** — semua perubahan state ditulis ke SQLite DO; alarm heartbeat 20 dtk (tandai peserta disconnect > 45 dtk, migrasi host > 20 dtk di lobby, jeda sesi), alarm timeout sesi 30 dtk, alarm cleanup idle 30 menit, `deleteAll` 1 jam setelah `ended`; sinkron status ke D1. *(1 h)*
- [ ] **T3.9 Endpoint upload shot** — `POST /api/sessions/:id/shots/:index` (stream `request.body` ke R2, validasi magic bytes JPEG & ≤ 3 MB, insert `session_photos` idempoten, notifikasi DO `/internal/shot-uploaded`); `GET /api/files/photos/:id` (stream R2 + otorisasi). *(1,5 h)*
- [ ] **T3.10 API sesi & peserta** — `GET /api/sessions/:id` (detail + daftar foto terotorisasi), `GET /api/rooms/:code/ws` (upgrade ke DO dengan validasi token), `GET /api/rooms/mine`, `DELETE /api/rooms/:code`. *(0,5 h)*
- [ ] **T3.11 Klien WebSocket room** — `useRoomSocket`: connect/reconnect backoff, heartbeat, handler per tipe pesan → `useRoomStore`, kirim aksi dengan `clientMsgId`, antrean pesan saat offline singkat. *(1 h)*
- [ ] **T3.12 Clock sync** — `useClockSync`: 5× ping, median offset, resync 30 dtk; util `serverNow()`, `waitUntil(serverTs)`. *(0,5 h)*
- [ ] **T3.13 Halaman `/ruang/baru` & `/ruang/gabung`** — form buat room (nama panggilan, nama room) & form join (input kode 6 karakter auto-format); tangani error; simpan token di `sessionStorage`. *(1 h)*
- [ ] **T3.14 Lobby UI** — kartu peserta, `ReadyToggle`, indikator koneksi, panel konfigurasi host (layout, komposisi, latar, template, border, jumlah shot, countdown, interval, filter, mirror) dengan mode read-only untuk tamu; `ShareSheet` (kode, link, WhatsApp); tombol "Mulai Sesi". *(1,5 h)*
- [ ] **T3.15 Booth UI & orkestrasi capture** — terima `session.scheduled` → tampilkan "Bersiap" → countdown dari `shot.at` → `captureFrame` → upload dengan progres & retry → kirim `shot.uploaded`; overlay progress per shot; peringatan tab tidak aktif. *(1,5 h)*
- [ ] **T3.16 Finalisasi sesi** — DO menulis `photo_sessions.status='completed'` + `completed_at`, memastikan `session_photos` lengkap, broadcast `session.capture_complete` berisi daftar foto; peserta `missed` ditangani. *(0,5 h)*
- [ ] **T3.17 Halaman hasil & komposisi split** — fetch semua foto sesi → susun panel split sesuai `compositionMode` (split vertikal per sel; label nama opsional) → buka editor yang sama dengan solo (mode room). *(1,5 h)*
- [ ] **T3.18 Retake & selesai** — tombol "Ulangi Sesi" (host), "Buat Room Baru", "Kembali ke Lobby"; sesi lama tetap bisa diakses dari galeri lokal/`/app`. *(0,5 h)*
- [ ] **T3.19 Reconnect & refresh** — pulihkan token dari `sessionStorage`, rejoin otomatis; DO mengirim state penuh; jika sedang `capturing`, tandai shot lewat sebagai `missed`. *(0,5 h)*
- [ ] **T3.20 Uji integrasi DO** — `vitest-pool-workers`: 2 klien WS, alur ready → start → upload → complete, timeout & missed, migrasi host, otorisasi host-only, rate limit WS. *(1,5 h)*
- [ ] **T3.21 Uji manual 2 perangkat** — satu Android + satu desktop/iOS di jaringan berbeda; ukur selisih capture (log timestamp), uji refresh, host tutup tab, join ke-3, kode salah, kuota. *(1 h)*

### Fase 4 — WebRTC, Live Preview & Teman

- [ ] **T4.1 Endpoint kredensial TURN** — `GET /api/rtc/turn-credentials`: panggil API Cloudflare Realtime TURN dengan `TURN_KEY_ID` + `TURN_KEY_API_TOKEN`; kembalikan `iceServers` (STUN `stun.cloudflare.com` + TURN) & `ttl`; cache di Worker ± 50 menit; rate limit. *(1 h)*
- [ ] **T4.2 Signaling di DO** — teruskan `rtc.offer`, `rtc.answer`, `rtc.ice` ke peserta target; validasi `to` adalah peserta room; batasi ukuran payload; jangan simpan isi SDP di SQLite. *(0,5 h)*
- [ ] **T4.3 `useWebRTC` hook** — `RTCPeerConnection` + perfect negotiation (polite = join belakangan), tambah track kamera & mic, `onicecandidate`, `ontrack`, `onconnectionstatechange`, stats sampling untuk badge direct/relay, cleanup. *(1,5 h)*
- [ ] **T4.4 Penurunan bitrate preview** — `RTCRtpSender.setParameters` (maxBitrate 500 kbps video, 32 kbps audio, scaleResolutionDownBy untuk preview), `contentHint: 'motion'`; matikan track video saat tab hidden. *(0,5 h)*
- [ ] **T4.5 UI video call** — komponen `VideoPip`/`ParticipantVideo` di lobby & booth, tombol mic/cam, `ConnectionBadge` (Langsung/Relay/Menyambungkan/Gagal), tombol "Sambungkan ulang", status mic/cam partner. *(1,5 h)*
- [ ] **T4.6 Fallback & degradasi** — gagal izin/TURN/ICE → banner ramah, sembunyikan UI call, sesi foto tetap jalan; tombol "Matikan video" di konfigurasi host. *(0,5 h)*
- [ ] **T4.7 Skema & API teman** — migrasi tabel `friends`; route `GET /api/friends`, `GET/POST /api/friends/requests`, `POST /api/friends/requests/:id/respond`, `DELETE /api/friends/:userId`, `POST /api/friends/:userId/block`; batas anti-spam; cari via `friend_code`/`username`. *(1,5 h)*
- [ ] **T4.8 Halaman `/app/teman`** — tab Teman / Permintaan; form tambah via Friend ID; kartu teman (avatar inisial, nama, Friend ID, terakhir aktif, tombol hapus/blokir); daftar permintaan masuk dengan Terima/Tolak; tombol salin Friend ID sendiri. *(1,5 h)*
- [ ] **T4.9 Undangan room** — migrasi `room_invites`; `POST /api/rooms/:code/invites` (host, pilih teman); `GET /api/undangan/:token`; halaman `/undangan/:token`; section undangan di `/app` (polling 30 dtk saat tab aktif); link undangan di `ShareSheet`. *(1 h)*
- [ ] **T4.10 Integrasi undangan di lobby** — host membuka modal "Undang Teman", daftar teman + status undangan terkirim; peserta yang join via undangan tercatat `via: invite` di analytics. *(0,5 h)*
- [ ] **T4.11 Uji WebRTC** — jaringan sama, beda NAT, mobile data vs WiFi, paksa relay (`iceTransportPolicy: 'relay'`), matikan kamera di tengah call, reconnect; catat apakah jalur direct/relay. *(1 h)*

### Fase 5 — Katalog Lengkap, Template & Galeri

- [ ] **T5.1 Skema katalog** — migrasi `templates`, `borders`, `backgrounds`, `stickers` (§7.2); seed data awal (idempoten). *(0,5 h)*
- [ ] **T5.2 Produksi aset katalog** — buat/kompilasi 8 template (klasik, LDR/romantis, lucu, minimal, retro, musim), 6 border, 24 latar preset, 20 stiker; semua aset orisinal atau CC0 (catat lisensi di `docs/assets-license.md`); optimasi WebP. *(2–3 h, bisa paralel)*
- [ ] **T5.3 Script seed & upload R2** — `scripts/seed-catalog.ts`: upload `spec.json`, preview, dekorasi, latar, stiker ke `barengbooth-public` (via S3 API `aws4fetch` atau `wrangler r2 object put`), insert baris D1, idempoten. *(1 h)*
- [ ] **T5.4 API katalog** — route `/api/catalog/layouts|templates|borders|backgrounds|stickers`; baca D1 + URL publik CDN; Cache API + ETag + `Cache-Control`; filter `category`, `active` saja. *(1 h)*
- [ ] **T5.5 Renderer template lengkap** — dukung `canvas`, `paper`, `slots`, `decorations` (anchor ke kanvas/sel), `text` dengan variabel `{{names}} {{date}} {{room}} {{title}}`, `colorSlots`, `editable`; validasi spec terhadap skema Zod saat load; fallback aman jika aset gagal dimuat. *(1,5 h)*
- [ ] **T5.6 Integrasi katalog ke klien** — ganti data lokal dengan fetch API + cache (TanStack Query atau store caching manual); `CatalogStore` Zustand; loading skeleton; error retry. *(1 h)*
- [ ] **T5.7 Panel editor final** — tab lengkap (Template, Border, Latar, Filter, Teks, Stiker, Warna); pencarian/kategori template; preview thumbnail; kompatibilitas layout; undo/redo ≥ 20 langkah; reset; auto-save IndexedDB. *(1,5 h)*
- [ ] **T5.8 `ExportDialog` final + simpan galeri** — integrasi `POST /api/gallery` (multipart: file + thumbnail + metadata), batas ukuran, progress; tombol "Simpan ke Galeri" hanya untuk user login; pesan untuk guest ("Masuk untuk menyimpan"). *(1 h)*
- [ ] **T5.9 API galeri** — `POST /api/gallery` (magic bytes, ≤ 15 MB, owner), `GET /api/gallery` (cursor), `GET /api/gallery/:id` (stream via `/api/files/gallery/:id`), `DELETE` (soft delete), batas 200 item/user. *(1,5 h)*
- [ ] **T5.10 Halaman `/app/galeri` & detail** — grid kartu (thumbnail, judul, tanggal, badge jenis), filter jenis output, pagination, detail dengan unduh/hapus/share, empty state. *(1,5 h)*
- [ ] **T5.11 Share link publik** — `POST/DELETE /api/gallery/:id/share` (slug nanoid 21), `GET /api/public/g/:slug` (metadata + URL file), halaman `/g/:slug` (pratinjau, unduh, lapor), header `X-Robots-Tag: noindex`, rate limit, tombol cabut di detail. *(1 h)*
- [ ] **T5.12 Admin `/admin`** — guard role admin di server (`requireAdmin`) & klien; CRUD template/border/background/sticker dengan upload aset ke R2 publik via Worker (validasi magic bytes, ≤ 5 MB); toggle active & sort order; preview. *(2 h)*
- [ ] **T5.13 Moderasi laporan** — endpoint `POST /api/public/g/:slug/report` + daftar laporan di admin + aksi nonaktifkan slug. *(0,5 h)*
- [ ] **T5.14 Cron cleanup** — Worker `scheduled`: hapus `session_photos` & objek R2 `rooms/` kedaluwarsa, galeri guest/user kedaluwarsa, latar upload tak terpakai, room `ended/expired` > 30 hari, state DO basi; batch + log ringkasan; R2 lifecycle rule cadangan. *(1 h)*
- [ ] **T5.15 Klaim galeri guest** — pindahkan item galeri milik `guest_id` ke user setelah login (dipicu dari halaman `/app/galeri` jika guest punya item). *(0,5 h)*
- [ ] **T5.16 Uji katalog & galeri** — semua template render di semua layout yang didukung, preview = hasil, share page 404 setelah dicabut, cleanup menghapus objek yang tepat. *(1 h)*

### Fase 6 — Hardening, QA & Rilis Publik

- [ ] **T6.1 Security headers & CSP** — middleware Hono + `_headers` untuk static assets: CSP (§14.2), HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors 'none'`; uji tidak memblokir WASM/blob/CDN/wss. *(0,5 h)*
- [ ] **T6.2 Audit otorisasi** — uji IDOR: akses foto sesi room lain, hapus galeri orang, update config sebagai tamu, upload ke sesi selesai, akses `/admin` tanpa role, share link dicabut; perbaiki temuan. *(1 h)*
- [ ] **T6.3 Rate limiting & Turnstile** — pasang di auth, buat/join room, upload, friend request, share page; Turnstile widget di form buat room anonim & join setelah gagal berulang; uji bypass X-Forwarded-For. *(1 h)*
- [ ] **T6.4 Hardening upload** — pastikan validasi magic bytes, batas ukuran, nama file server, tolak SVG, cek kepemilikan sesi; uji file palsu (polyglot, zip, html berekstensi jpg). *(0,5 h)*
- [ ] **T6.5 Uji beban & kuota** — skrip simulasi 20–50 room (2 klien) di lingkungan lokal/staging; catat pemakaian D1/DO/R2/Workers; bandingkan dengan anggaran §15.2; sesuaikan batas retensi. *(1 h)*
- [ ] **T6.6 Legal & privasi** — finalisasi Kebijakan Privasi & Syarat Layanan (Bahasa Indonesia, UU PDP, usia 13+, izin foto orang lain, retensi, kontak), disclaimer di halaman upload, halaman hapus akun. *(0,5 h)*
- [ ] **T6.7 Audit aksesibilitas** — axe DevTools di semua halaman utama, navigasi keyboard penuh (termasuk editor), screen reader smoke test (VoiceOver/TalkBack), kontras, `prefers-reduced-motion`; perbaiki temuan. *(1 h)*
- [ ] **T6.8 Audit performa** — Lighthouse mobile landing, `/solo`, `/ruang`; analisis bundle (`rollup-plugin-visualizer`); pastikan MediaPipe/Konva lazy; preload font; cek LCP/INP/CLS. *(0,5 h)*
- [ ] **T6.9 SEO & konten** — meta & OG per halaman, sitemap, robots, h1 tunggal, teks FAQ, gambar contoh dengan `alt`; cek preview WhatsApp link share. *(0,5 h)*
- [ ] **T6.10 Error tracking & logging** — endpoint `POST /api/client-errors` (rate limit, sampling), error boundary mengirim laporan ringkas, log terstruktur Worker, panduan `wrangler tail`. *(0,5 h)*
- [ ] **T6.11 Analytics wiring** — pasang Cloudflare Web Analytics; kirim event produk (§16.2) via `sendBeacon`; dashboard query sederhana. *(0,5 h)*
- [ ] **T6.12 E2E Playwright** — solo flow (fake camera) → export; editor interaksi; room 2 page context (buat, join, ready, start, selesai); reconnect; kode salah. *(1,5 h)*
- [ ] **T6.13 Uji perangkat nyata & jaringan** — Android Chrome, iPhone Safari, desktop Chrome/Firefox; 4G throttled; kamera ditolak; mode pesawat di tengah sesi; TURN-only. *(1 h)*
- [ ] **T6.14 Dokumentasi & runbook** — README (setup, env, deploy, migrasi), `docs/architecture.md`, runbook (rollback deploy, restore D1 Time Travel 7 hari, rotasi secret, cek kuota), panduan kontribusi. *(1 h)*
- [ ] **T6.15 Rilis beta tertutup** — 20–50 pengguna pertama, kumpulkan feedback (form singkat), pantau error & kuota 1 minggu, perbaiki bug P0/P1. *(1 minggu kalender)*
- [ ] **T6.16 Rilis publik** — checklist §20.3, pengumuman, pantau metrik §2.2. *(0,5 h)*

### Fase 7 — Backlog V2 (Pasca-Rilis)

- [ ] **T7.1 SFU 3–4 peserta** — integrasi Cloudflare Realtime SFU (sesi, publish/subscribe track), UI grid video, naikkan `max_participants`.
- [ ] **T7.2 Mode komposisi `together`** — cutout semua peserta + latar bersama; opsi penempatan panel.
- [ ] **T7.3 Retake per shot** — host memilih shot tertentu untuk diulang.
- [ ] **T7.4 Custom grid** — pengguna memilih baris × kolom (1–4) & jumlah shot.
- [ ] **T7.5 Template builder** — simpan template buatan pengguna (warna, teks, stiker) di akun.
- [ ] **T7.6 PWA** — manifest, service worker cache aset & shell, install prompt, offline solo (opsional).
- [ ] **T7.7 Notifikasi realtime undangan** — Inbox Durable Object per user + toast.
- [ ] **T7.8 Verifikasi email / magic link** — jika penyedia email diizinkan (keputusan §22).
- [ ] **T7.9 Efek AR wajah** — MediaPipe Face Landmarker (topi, kacamata, filter warna).
- [ ] **T7.10 Boomerang/GIF & video singkat** — MediaRecorder 2–3 dtk per pose.
- [ ] **T7.11 Multi-bahasa** — i18n (id/en), deteksi bahasa.
- [ ] **T7.12 Moderasi lanjutan** — antrean laporan, pembatasan akun.
- [ ] **T7.13 Dark mode & peningkatan visual** — token tema gelap.
- [ ] **T7.14 Efisiensi biaya lanjutan** — tinjau kuota, kompresi foto adaptif, retensi cerdas.

---

## 20. Kriteria Penerimaan, DoD & Release Checklist

### 20.1 Definition of Done (per task/fitur)

- Kode TypeScript strict, lolos `pnpm check` (lint, typecheck, unit, build).
- Ada test untuk logika baru (unit/integrasi) atau alasan tertulis jika tidak memungkinkan.
- Error state & loading state ditangani (bukan hanya happy path).
- Responsif di 360 px & 1440 px; tidak ada overflow horizontal.
- Teks UI berbahasa Indonesia, jelas, tanpa istilah teknis mentah.
- Tidak menambah request/baris D1/R2 di luar anggaran tanpa catatan.
- Di-review (self-review checklist) & di-merge; dokumentasi singkat diperbarui.

### 20.2 Kriteria Penerimaan Rilis (per Fase)

| Fase | Kriteria Lulus |
|---|---|
| 0 | `/api/health` 200 di domain kustom; landing statis termuat; D1 & R2 terhubung; CI hijau |
| 1 | Di HP Android & iPhone: buka `/solo` → izin kamera → 3 pose → ganti latar → editor → unduh PNG ber-template; tanpa login; total < 60 dtk |
| 2 | Login Google & email sukses di produksi; refresh tetap login; logout; dashboard menampilkan Friend ID; hapus akun membersihkan data |
| 3 | Dua perangkat berbeda: host buat room → tamu join via kode → keduanya siap → countdown serempak → 6 foto terunggah → hasil split terlihat di keduanya → unduh sukses; refresh di tengah sesi pulih |
| 4 | Video partner tampil di kedua sisi (direct atau relay); mic/cam toggle berfungsi; saat WebRTC dimatikan sesi foto tetap sukses; tambah teman via Friend ID & undangan room berfungsi |
| 5 | Semua template/border/background/sticker tampil dari API; hasil tersimpan di galeri; share link bisa dibuka & dicabut; cron cleanup menghapus data kedaluwarsa |
| 6 | Quality gate §17.4 lulus; kuota pemakaian < 60% per hari pada simulasi; legal & runbook lengkap; tidak ada bug P0/P1 |

### 20.3 Release Checklist (Produksi)

- [ ] Domain & DNS di Cloudflare, SSL aktif, `https://` & `www` redirect benar.
- [ ] `wrangler.jsonc` produksi: `compatibility_date`, flags, binding D1/R2/DO, assets, custom domain, cron.
- [ ] Semua secrets terpasang (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID/SECRET`, `PARTICIPANT_TOKEN_SECRET`, `TURN_KEY_ID`, `TURN_KEY_API_TOKEN`, `TURNSTILE_SECRET`).
- [ ] Migrasi D1 produksi sudah diterapkan; seed katalog sudah dijalankan; aset R2 publik terunggah.
- [ ] Google OAuth redirect URI produksi terdaftar (tanpa `localhost`).
- [ ] R2 lifecycle rule & cron cleanup aktif; bucket privat tidak punya akses publik.
- [ ] CSP & security headers diverifikasi; tidak ada error di console.
- [ ] Turnstile aktif di form anonim.
- [ ] Smoke test produksi: solo → room → export → galeri → share → hapus.
- [ ] Uji 2 perangkat nyata sukses (catat selisih capture).
- [ ] Monitoring: Web Analytics aktif, budget alert Cloudflare diset, `wrangler tail` siap.
- [ ] Rencana rollback diketahui (`wrangler deployments list`, `wrangler rollback <id>`).
- [ ] Halaman legal, kontak, dan tombol hapus akun berfungsi.

---

## 21. Risiko & Mitigasi

| # | Risiko | Dampak | Peluang | Mitigasi |
|---|---|---|---|---|
| R1 | Kuota R2 10 GB penuh (foto & hasil) | Upload gagal | Sedang | Retensi ketat (§7.5), lifecycle rule, cron harian, monitoring; siapkan opsi Workers Paid |
| R2 | Kuota DO 100k request/hari habis → room mati | Room tidak bisa dipakai | Rendah–Sedang | WebSocket hibernation, pesan minim, broadcast efisien, fallback pesan ramah, solo tetap jalan |
| R3 | CPU 10 ms Worker terlampaui (auth/bcrypt) | 500 error | Sedang | Jangan pakai hashing berat di Worker (Better Auth pakai skema ringan/scrypt? verifikasi), validasi ringan, streaming upload tanpa buffer besar; uji profiling |
| R4 | MediaPipe berat di mobile low-end | Preview patah-patah | Tinggi | Preview 480p, throttle fps, GPU→CPU fallback, toggle off, capture tetap bisa tanpa segmentasi |
| R5 | Safari iOS: memori canvas / autoplay / izin | Export gagal / kamera tidak jalan | Tinggi | Uji awal Safari, batasi dimensi kanvas, `playsinline`, panggil `getUserMedia` dari gesture, fallback resolusi |
| R6 | Selisih countdown antar peserta (jaringan lambat) | Pose tidak serempak | Sedang | Clock sync median, `at` ≥ 3–5 dtk di depan, capture lokal (bukan streaming), toleransi & logging selisih |
| R7 | WebRTC gagal di NAT ketat | Tidak ada live preview | Sedang | TURN Cloudflare, ICE restart, fallback teks/emote, room tetap jalan |
| R8 | Penyalahgunaan room/foto (spam, konten tidak pantas) | Reputasi | Sedang | Kode acak + Turnstile + rate limit, share page `noindex` + lapor, retensi pendek, syarat layanan |
| R9 | Kebocoran foto privat | Kepercayaan hilang | Rendah | Bucket privat, otorisasi per resource, slug share acak 21 char, audit IDOR, tidak ada URL publik permanen |
| R10 | Perubahan API Cloudflare / kuota free tier | Fitur berhenti | Rendah | Verifikasi dokumentasi saat implementasi, isolasi adapter (R2, TURN) di satu modul, pantau changelog |
| R11 | Scope creep (fitur V2 masuk MVP) | Mundur rilis | Tinggi | Patuhi MoSCoW §5.4; V2 hanya di backlog |
| R12 | Kompleksitas DO & race condition | Bug sulit | Sedang | State machine eksplisit, tes integrasi DO, idempotensi, `clientMsgId`, alarm |
| R13 | Font/aset eksternal diblokir CSP atau gagal dimuat | UI rusak | Rendah | Semua font & model di-bundle/self-host; fallback font sistem |
| R14 | Konflik template vs layout | Hasil aneh | Sedang | Validasi `supportedLayouts`, reset otomatis + toast, tes semua kombinasi |
| R15 | Pengguna menghapus data tapi objek R2 tersisa | Privasi | Rendah | Job penghapusan by prefix + verifikasi di cron |

---

## 22. Pertanyaan Terbuka & Keputusan yang Dibutuhkan

| # | Pertanyaan | Opsi / Rekomendasi | Dampak jika belum diputuskan |
|---|---|---|---|
| Q1 | Nama & domain final? | Rekomendasi: **BarengBooth** (`barengbooth.id` / `.com`) | Branding, teks, domain |
| Q2 | Kapasitas room MVP: 2 atau 4 peserta? | Rekomendasi: **2 dulu** (P2P TURN), 4 di Fase 7 (SFU) | Arsitektur WebRTC & UI video |
| Q3 | Boleh buat/join room tanpa login? | Rekomendasi: **boleh** (guest), login hanya untuk simpan/teman/undangan | Friksi vs kontrol penyalahgunaan |
| Q4 | Retensi foto: setuju 7 hari mentah / 14 hari guest / 90 hari user? | Rekomendasi: **ya** | Kuota R2 & privasi |
| Q5 | Bahasa: Indonesia saja atau dwibahasa? | Rekomendasi: **Indonesia dulu**, siapkan i18n | Konten & QA |
| Q6 | Video call wajib di MVP atau menyusul? | Rekomendasi: **menyusul (Fase 4)**; room tanpa video sudah bernilai | Timeline rilis |
| Q7 | Boleh memakai layanan email pihak ketiga (mis. Resend) untuk verifikasi/reset password? | Rekomendasi: **tidak dulu** (tetap 100% Cloudflare); reset via Google | Keamanan akun email-only |
| Q8 | Aset template/background: buat sendiri atau CC0? | Rekomendasi: **buat sendiri / CC0**, catat lisensi | Legal & waktu produksi |
| Q9 | Perlu moderasi konten publik (share page) lebih ketat? | Rekomendasi: lapor + `noindex` + retensi pendek dulu | Beban operasional |
| Q10 | Target tanggal rilis publik? | Usulan: akhir Q1 2027 (≈ 10 minggu dari mulai) | Perencanaan |
| Q11 | Apakah perlu analytics pihak ketiga? | Rekomendasi: **cukup Cloudflare Web Analytics + event internal** | Privasi & CSP |
| Q12 | Kontak resmi (email/IG) untuk legal & laporan? | Perlu diisi | Halaman legal & moderasi |

### Keputusan yang Sudah Diambil (default jika Q tidak dijawab)

1. Host & tamu boleh tanpa login; akun opsional untuk fitur simpan/teman/undangan.
2. Room MVP 2 peserta; video call Fase 4; room tetap jalan tanpa video.
3. Retensi: 7/14/90 hari; share page `noindex` + slug acak.
4. Tanpa layanan di luar Cloudflare selain Google OAuth.
5. Bahasa Indonesia; nama kerja BarengBooth.

---

## 23. Lampiran

### 23.1 Contoh `wrangler.jsonc`

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "barengbooth",
  "main": "apps/worker/src/index.ts",
  "compatibility_date": "2026-12-01",
  "compatibility_flags": ["nodejs_compat"],
  "assets": {
    "directory": "apps/web/dist",
    "binding": "ASSETS",
    "not_found_handling": "single-page-application",
    "run_worker_first": ["/api/*"]
  },
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "barengbooth-db",
      "database_id": "<d1-database-id>",
      "migrations_dir": "apps/worker/drizzle"
    }
  ],
  "r2_buckets": [
    { "binding": "BUCKET_PUBLIC", "bucket_name": "barengbooth-public" },
    { "binding": "BUCKET_PRIVATE", "bucket_name": "barengbooth-private" }
  ],
  "durable_objects": {
    "bindings": [{ "name": "ROOMS", "class_name": "RoomDO" }]
  },
  "migrations": [
    { "tag": "v1", "new_sqlite_classes": ["RoomDO"] }
  ],
  "triggers": {
    "crons": ["0 3 * * *"]
  },
  "vars": {
    "APP_ENV": "production",
    "APP_URL": "https://barengbooth.id",
    "CDN_URL": "https://cdn.barengbooth.id"
  },
  "routes": [
    { "pattern": "barengbooth.id", "custom_domain": true }
  ],
  "observability": { "enabled": true }
}
```

> Catatan: `new_sqlite_classes` wajib untuk DO SQLite-backed di free plan. Cek nama field terbaru di dokumentasi Wrangler sebelum deploy.

### 23.2 Contoh Template Spec (`templates/polaroid-love/spec.json`)

```json
{
  "version": 1,
  "id": "tpl_polaroid_love",
  "slug": "polaroid-love",
  "name": "Polaroid Love",
  "category": "ldr",
  "supportedLayouts": ["strip-1x3", "strip-1x4", "grid-2x2"],
  "canvas": { "width": 600, "height": 1800, "background": "#FFF7EF" },
  "paper": { "color": "#FFFDF8", "radius": 18, "padding": 24 },
  "slots": { "gap": 12, "radius": 10, "innerBorder": { "width": 4, "color": "#FFFFFF" } },
  "decorations": [
    { "type": "image", "src": "decor/tape-coral.png", "anchor": "canvas", "x": 40, "y": 6, "width": 90, "height": 26, "rotation": -8, "opacity": 0.9 },
    { "type": "image", "src": "decor/heart-doodle.png", "anchor": "canvas", "x": 520, "y": 1740, "width": 48, "height": 48, "rotation": 12 }
  ],
  "text": [
    { "id": "names", "value": "{{names}}", "x": 300, "y": 1728, "width": 480, "align": "center", "font": "Fraunces", "size": 30, "weight": "600", "color": "#1F1B2D" },
    { "id": "date", "value": "{{date}}", "x": 300, "y": 1766, "width": 480, "align": "center", "font": "Plus Jakarta Sans", "size": 16, "color": "#6B6478" }
  ],
  "editable": {
    "accentColors": ["#FF6B5E", "#FFC857", "#57C7A3", "#5BA8FF"],
    "textFields": ["names", "date", "caption"]
  },
  "colorSlots": { "accent": "#FF6B5E" }
}
```

**Aturan renderer:**
- Semua koordinat relatif terhadap `canvas.width × canvas.height`; output 2× = skala linear 2.
- `anchor: "canvas"` = koordinat kanvas; `anchor: "slot:<i>"` = relatif sel ke-i.
- `{{names}}` = nama peserta digabung " & " (room) atau nama panggilan (solo); `{{date}}` = `dd MMM yyyy` sesuai locale perangkat (mis. "20 Des 2026").
- Aksen (`colorSlots.accent`) dipakai untuk elemen dekoratif bertanda `accent`.
- Spec divalidasi Zod; gambar dekorasi hanya dari `CDN_URL` yang diizinkan (tidak ada URL eksternal).

### 23.3 Daftar Secrets & Environment

| Nama | Jenis | Contoh / Fungsi |
|---|---|---|
| `BETTER_AUTH_SECRET` | Secret | String acak ≥ 32 byte untuk signing sesi |
| `BETTER_AUTH_URL` | Var | `https://barengbooth.id` |
| `GOOGLE_CLIENT_ID` | Var/Secret | Dari Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | Secret | |
| `PARTICIPANT_TOKEN_SECRET` | Secret | HS256 untuk token peserta room |
| `GUEST_COOKIE_SECRET` | Secret | Signing cookie `guest_id` |
| `TURN_KEY_ID` | Var | Cloudflare Realtime TURN key |
| `TURN_KEY_API_TOKEN` | Secret | Token API TURN |
| `TURN_CREDENTIAL_TTL` | Var | Detik (default 3600) |
| `TURNSTILE_SECRET` | Secret | Verifikasi Turnstile di Worker |
| `VITE_TURNSTILE_SITE_KEY` | Build var | Site key publik |
| `APP_ENV` | Var | `production` \| `preview` \| `development` |
| `APP_URL` | Var | Origin aplikasi |
| `CDN_URL` | Var | `https://cdn.<domain>` |

> Jangan pernah commit `.dev.vars` atau `.env`. Gunakan `wrangler secret put` untuk produksi dan `.dev.vars` untuk lokal.

### 23.4 Batas & Konstanta (`packages/shared/src/config/limits.ts`)

```ts
export const LIMITS = {
  ROOM_CODE_LENGTH: 6,
  ROOM_CODE_ALPHABET: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
  ROOM_MAX_PARTICIPANTS: 2,
  ROOM_IDLE_EXPIRE_MS: 30 * 60 * 1000,
  ROOM_TTL_MS: 24 * 60 * 60 * 1000,
  DISPLAY_NAME_MAX: 24,
  SHOTS_MIN: 1,
  SHOTS_MAX: 6,
  COUNTDOWN_MIN: 1,
  COUNTDOWN_MAX: 10,
  INTERVAL_MIN: 1,
  INTERVAL_MAX: 10,
  CAPTURE_MAX_EDGE: 1600,
  SHOT_MAX_BYTES: 3 * 1024 * 1024,
  SHOT_JPEG_QUALITY: 0.9,
  UPLOAD_DEADLINE_MS: 8000,
  SESSION_MAX_DURATION_MS: 90_000,
  BACKGROUND_UPLOAD_MAX_BYTES: 8 * 1024 * 1024,
  GALLERY_UPLOAD_MAX_BYTES: 15 * 1024 * 1024,
  GALLERY_MAX_ITEMS_PER_USER: 200,
  RAW_RETENTION_DAYS: 7,
  GUEST_GALLERY_RETENTION_DAYS: 14,
  USER_GALLERY_RETENTION_DAYS: 90,
  FRIENDS_MAX: 50,
  WS_MAX_MSG_PER_SEC: 20,
  OUTPUT_MAX_PIXELS: 16_000_000,
} as const;
```

### 23.5 Ringkasan Skema Drizzle (potongan)

```ts
// apps/worker/src/db/schema.ts (potongan inti)
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
  image: text('image'),
  username: text('username').unique(),
  friendCode: text('friend_code').notNull().unique(),
  role: text('role', { enum: ['user', 'admin'] }).notNull().default('user'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const rooms = sqliteTable('rooms', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name'),
  hostUserId: text('host_user_id').references(() => users.id),
  hostGuestId: text('host_guest_id'),
  maxParticipants: integer('max_participants').notNull().default(2),
  status: text('status', { enum: ['waiting', 'active', 'ended', 'expired'] }).notNull().default('waiting'),
  createdAt: integer('created_at').notNull(),
  startedAt: integer('started_at'),
  endedAt: integer('ended_at'),
  expiresAt: integer('expires_at').notNull(),
  lastActivityAt: integer('last_activity_at').notNull(),
});

export const roomParticipants = sqliteTable('room_participants', {
  id: text('id').primaryKey(),
  roomId: text('room_id').notNull().references(() => rooms.id, { onDelete: 'cascade' }),
  userId: text('user_id').references(() => users.id),
  guestId: text('guest_id'),
  participantKey: text('participant_key').notNull(),
  displayName: text('display_name').notNull(),
  role: text('role', { enum: ['host', 'member'] }).notNull().default('member'),
  joinedAt: integer('joined_at').notNull(),
  leftAt: integer('left_at'),
  lastSeenAt: integer('last_seen_at'),
}, (t) => [uniqueIndex('rp_room_key_uq').on(t.roomId, t.participantKey)]);
// Tabel lain: friends, photo_sessions, session_photos, gallery, templates, borders, backgrounds, stickers, room_invites
```

### 23.6 Contoh Alur Pesan Room (ringkas)

```
Host                          DO                          Guest
 │── hello {token} ──────────►│◄──────── hello {token} ───│
 │◄── room.state ─────────────│──────────── room.state ───►│
 │── ready.set {true} ───────►│                            │
 │── config.update {...} ────►│── config.updated ─────────►│
 │◄── participant.updated ────│◄── ready.set {true} ───────│
 │── session.start ──────────►│                            │
 │◄── session.scheduled ──────│── session.scheduled ──────►│
 │   (capture @ at, upload)   │                            │   (capture @ at, upload)
 │── shot.uploaded {0} ──────►│◄── shot.uploaded {0} ──────│
 │◄── shot.status {0: 2/2} ───│── shot.status {0: 2/2} ───►│
 │── shot.uploaded {1,2} ────►│◄── shot.uploaded {1,2} ────│
 │◄── session.capture_complete│── session.capture_complete ►│
 │── session.retake ─────────►│  (opsional, host)          │
 │── room.end ───────────────►│── room.ended ─────────────►│
```

### 23.7 Glosarium

| Istilah | Arti |
|---|---|
| **Room** | Ruang sesi foto bersama; diwakili satu Durable Object |
| **Room code** | Kode 6 karakter untuk join room |
| **Friend ID** | Kode unik pengguna terdaftar untuk menambah teman |
| **Shot** | Satu jepretan foto |
| **Sesi (`photo_session`)** | Satu rangkaian shot (1–6) dalam satu room atau solo |
| **Layout/Grid** | Susunan sel foto (mis. strip 1×3, grid 2×2) |
| **Template** | Desain lengkap kertas + dekorasi + teks + slot foto |
| **Border** | Bingkai per foto (film, polaroid, dll.) |
| **Komposisi split** | Setiap sel dibagi menjadi panel untuk tiap peserta |
| **Soft file** | File digital hasil (PNG/JPG) yang diunduh pengguna |
| **Participant token** | JWT yang membuktikan keanggotaan peserta di room |
| **Hibernation** | Fitur DO agar tidak ditagih durasi saat idle |
| **Split (mode)** | Lihat "Komposisi split" |
| **`raw` / `plain` / `framed`** | Tiga jenis output: mentah, grid polos, ber-template |

### 23.8 Referensi Resmi (verifikasi ulang sebelum implementasi)

| Topik | Sumber |
|---|---|
| Workers pricing & limits (100k req/hari, CPU 10 ms, static assets gratis) | `developers.cloudflare.com/workers/platform/pricing` & `/limits` |
| D1 pricing & limits (5M read, 100k write/hari, 5 GB, 500 MB/db, 50 query/invocation) | `developers.cloudflare.com/d1/platform/pricing` & `/limits` |
| R2 pricing (10 GB, 1M Class A, 10M Class B, egress gratis) | `developers.cloudflare.com/r2/pricing` |
| Durable Objects pricing & limits (SQLite-backed, 100k req/hari, 13k GB-s/hari, hibernation, WS 20:1) | `developers.cloudflare.com/durable-objects/platform/pricing` & `/limits` |
| Durable Objects WebSocket Hibernation API | `developers.cloudflare.com/durable-objects/best-practices/websockets` |
| D1 + Durable Objects SQLite | `developers.cloudflare.com/durable-objects/api/storage-api` |
| Workers Static Assets (SPA routing, `run_worker_first`) | `developers.cloudflare.com/workers/static-assets` |
| Cloudflare Realtime TURN/SFU (1.000 GB egress gratis/bulan, $0,05/GB) | `developers.cloudflare.com/realtime/` |
| Better Auth di Cloudflare Workers + Hono + D1 | `hono.dev/examples/better-auth-on-cloudflare`, `better-auth.com/docs` |
| Drizzle ORM D1 | `orm.drizzle.team/docs/connect-cloudflare-d1` |
| Hono | `hono.dev/docs` |
| MediaPipe Tasks Vision ImageSegmenter | `ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter` |
| Konva / react-konva | `konvajs.org/docs/react/`, `konvajs.org/docs/filters` |
| Cloudflare Turnstile | `developers.cloudflare.com/turnstile` |

> Seluruh angka kuota di dokumen ini dicek pada **20 Desember 2026**. Cloudflare dapat mengubah kuota/harga; jadikan dashboard sebagai sumber kebenaran saat implementasi.

---

**Akhir Dokumen — PRD BarengBooth v1.0**

> Langkah berikutnya yang disarankan: review §22 (Pertanyaan Terbuka), putuskan Q1–Q6, lalu mulai dari **Fase 0 (T0.1–T0.15)**. Setelah Fase 0 selesai, langsung kerjakan **Fase 1** untuk mendapatkan soft launch Solo Booth dalam ± 2 minggu.

