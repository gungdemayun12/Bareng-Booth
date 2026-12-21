# BarengBooth

Photobooth online gratis untuk foto solo maupun berdua (LDR) : 100% berjalan di Cloudflare.
Dokumen produk lengkap ada di [`PRD-Photobooth-Online.md`](./PRD-Photobooth-Online.md) dan menjadi
sumber kebenaran untuk implementasi fase berikutnya.

## Status saat ini

Scaffold ini adalah **Fase 0 (fondasi) yang selesai + sebagian Fase 3/4 (room realtime)**.
Fitur yang belum ada umumnya masih berupa halaman placeholder yang sudah memakai rute PRD.

| Bagian | Status |
| --- | --- |
| Monorepo pnpm + `@barengbooth/shared` (skema Zod, 6 layout, limit) | Selesai |
| Worker API (Hono): health, katalog, room create/preview/join, upgrade WS | Selesai |
| Durable Object `RoomDO` (SQLite, WebSocket hibernation): `hello`, `ready.set`, `config.update`, `ping`, `emote`, `rtc.*` relay, `participant.kick`, `host.transfer`, `room.end`, `leave`, alarm idle/cleanup | Selesai |
| Web: landing, studio solo (kamera → 3 jepretan → strip PNG), buat/gabung room, lobby realtime | Selesai |
| Sitemap PRD §13.2 lengkap + redirect rute lama | Selesai; 6 halaman masih placeholder (lihat tabel rute) |
| Token desain PRD §13.1, font Fraunces + Plus Jakarta Sans, tombol stiker, `ErrorBoundary` | Selesai |
| D1 (Drizzle) 15 tabel + migrasi lokal | Selesai; beberapa constraint/index menyusul (lihat bagian Kesesuaian PRD) |
| Sesi foto tersinkron (`session.start`, upload shot, finalisasi D1) | Fase 3 : saat ini menjawab `NOT_IMPLEMENTED` |
| Editor Konva, MediaPipe, template/border/stiker/filter, ekspor ZIP | Fase 1 : paket sudah terpasang, UI belum |
| Login Google (Better Auth) + galeri akun + teman | Fase 2 : paket & tabel sudah ada, wiring menyusul |
| WebRTC video call + kredensial TURN | Fase 4 : relay signaling di DO sudah ada, UI & endpoint kredensial belum |
| Cron cleanup retensi R2/D1, admin katalog, share page, Turnstile | Fase 5 : cron terdaftar, handler masih log |
| Tooling: ESLint, Prettier, Vitest, Testing Library + jsdom, Playwright, integration test workerd | Terpasang & terkonfigurasi, kecuali spec Playwright (Fase 1) |

## Prasyarat

- Node.js >= 22 (dites di v24.21.0)
- pnpm 12 (`npm install -g pnpm@latest`), atau aktifkan lewat corepack
- Akun Cloudflare hanya diperlukan untuk deploy

Izin build script pnpm 12 diatur di `pnpm-workspace.yaml` (`allowBuilds`), jadi
`pnpm install` tidak akan memblokir esbuild/workerd.

## Menjalankan di lokal

Dependensi (`node_modules`), lockfile, dan migrasi D1 lokal sudah disiapkan.

```bash
# Terminal 1 : Worker + DO + D1 + R2 lokal di http://127.0.0.1:8787
pnpm dev:worker

# Terminal 2 : Web app Vite di http://localhost:5173 (proxy /api + WebSocket ke 8787)
pnpm dev
```

Atau satu proses saja (build aset lalu sajikan dari Worker di port 8787):

```bash
pnpm preview
```

Catatan:

- Salin `apps/worker/.dev.vars.example` → `apps/worker/.dev.vars` bila ingin mengisi secret.
  Di lokal, `PARTICIPANT_TOKEN_SECRET` punya fallback dev selama `APP_ENV` bukan `production`.
- Setelah mengubah `apps/worker/src/db/schema.ts`:
  `pnpm db:generate` lalu `pnpm db:migrate:local`.
- Kalau `pnpm preview`/`wrangler dev` disajikan tanpa UI terbaru, jalankan `pnpm build` dulu
  (skrip `preview` sudah melakukannya).

### Cek kualitas

```bash
pnpm check              # ESLint + Prettier check + typecheck + 43 unit test + build web
pnpm test:integration   # build web + 2 tes integrasi di runtime workerd (D1, R2, Worker)
pnpm test:e2e           # Playwright : belum ada spec; jalankan `pnpm exec playwright install chromium` dulu
pnpm lint               # ESLint saja
pnpm format             # tulis ulang format dengan Prettier
pnpm format:check       # cek format tanpa mengubah file
pnpm build              # typecheck web + vite build → apps/web/dist
```

CI GitHub Actions ada di `.github/workflows/ci.yml` (install → `pnpm check` → `test:integration`
→ `wrangler deploy --dry-run`). Repo ini belum di-`git init`, jadi workflow belum pernah berjalan.

## Struktur

```
.
├── apps/
│   ├── web/                 # React 19 + Vite 8 + Tailwind 4 + React Router 7 + Zustand
│   │   ├── public/          # favicon, robots.txt, _headers (CSP, HSTS, cache)
│   │   └── src/
│   │       ├── components/  # Button, Field, Logo, SiteChrome, PhotoStrip, Section, ErrorBoundary
│   │       ├── lib/         # api client, useRoomSocket, image/canvas, roomCode, cn
│   │       ├── pages/       # Landing, SoloStudio, CreateRoom, JoinRoom, RoomLobby, AppPlaceholder, Legal, Placeholders, NotFound
│   │       ├── stores/      # roomSessions (sessionStorage, per tab)
│   │       ├── styles/      # Tailwind 4 @theme = token PRD §13.1
│   │       └── test/        # setup Testing Library + jest-dom
│   └── worker/              # Cloudflare Worker (Hono 5) + RoomDO
│       ├── drizzle/         # migrasi SQL D1 hasil drizzle-kit
│       ├── src/
│       │   ├── db/          # schema.ts (15 tabel) + client Drizzle
│       │   ├── durable/     # room.ts (RoomDO)
│       │   ├── lib/         # errors, ids (nanoid 21), tokens (jose JWT)
│       │   ├── routes/      # index (health), catalog, rooms
│       │   ├── health.integration.test.ts  # tes runtime workerd
│       │   └── index.ts
│       ├── vitest.config.ts             # unit test (node)
│       ├── vitest.integration.config.ts # integration test (@cloudflare/vitest-plugin)
│       └── wrangler.jsonc   # binding: DB, BUCKET_PUBLIC, BUCKET_PRIVATE, ROOMS, ASSETS
├── packages/
│   └── shared/              # konstanta, layout, skema Zod REST & protokol WS
├── .github/workflows/ci.yml
├── eslint.config.mjs
├── .prettierrc.json
├── playwright (belum ada config/spec : Fase 1)
└── pnpm-workspace.yaml
```

## Paket terpasang

Sesuai rancangan stack (PRD §4.2, §6.1, §17.1):

| Workspace | Runtime | Tooling |
| --- | --- | --- |
| `@barengbooth/shared` | `zod` 4 | `typescript` 7, `vitest` 4.1 |
| `@barengbooth/web` | `react` 19, `react-dom` 19, `react-router-dom` 7, `zustand` 5, `konva` 10, `react-konva` 19, `@mediapipe/tasks-vision` 1.5, `fflate` 0.8, `idb-keyval` 6, `lucide-react` 1.94, `@fontsource-variable/fraunces`, `@fontsource-variable/plus-jakarta-sans` | `vite` 8, `@vitejs/plugin-react`, `tailwindcss` 4, `@tailwindcss/vite`, `typescript` 7, `vitest` 4.1, `jsdom` 31, `@testing-library/react` 16, `@testing-library/jest-dom` 7, `@testing-library/user-event` 14, `@testing-library/dom` 10 |
| `@barengbooth/worker` | `hono` 5, `zod` 4, `better-auth` 1.7, `drizzle-orm` 0.45, `jose` 6, `nanoid` 6 | `wrangler` 4.176, `drizzle-kit` 0.31, `@cloudflare/workers-types`, `typescript` 7, `vitest` 4.1, `@cloudflare/vitest-pool-workers` 0.23, `@cloudflare/vitest-plugin` 1.13 |
| root | tidak ada | `eslint` 10 (+ `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `globals`), `prettier` 3, `@playwright/test` 1.66 |

Catatan tooling:

- `@cloudflare/vitest-pool-workers` (nama di PRD §17.1) sudah **deprecated** dan diganti
  `@cloudflare/vitest-plugin`. Keduanya terpasang; tes integrasi memakai `@cloudflare/vitest-plugin`
  (`cloudflareTest()`), karena API `defineWorkersConfig` sudah tidak diekspor di 0.23.0.
- `rollup-plugin-visualizer` (PRD T6.8, opsional) belum dipasang.
- Paket yang belum di-wire ke UI/route: `better-auth`, `konva`, `react-konva`, `@mediapipe/tasks-vision`,
  `fflate`, `idb-keyval`, `jose` (dipakai token peserta). Semuanya memang untuk Fase 1–4.
- `vitest` sengaja dipin di `^4.1.12` (kompatibel dengan plugin Cloudflare; Vitest 5 belum didukung).

## Rute (PRD §13.2)

| Rute | Halaman | Status |
| --- | --- | --- |
| `/` | Landing | Aktif |
| `/solo` | Solo Booth (kamera → countdown → strip PNG) | Aktif; editor Konva & ekspor ZIP menyusul Fase 1 |
| `/ruang/baru` | Buat Room | Aktif |
| `/ruang/gabung` | Gabung Room | Aktif |
| `/ruang/:code` | Room (lobby realtime) | Aktif; booth/review/editor menyusul Fase 3 |
| `/undangan/:token` | Undangan | Placeholder (Fase 4) |
| `/masuk`, `/daftar` | Auth | Placeholder (Fase 2) |
| `/app`, `/app/teman`, `/app/galeri`, `/app/galeri/:id`, `/app/pengaturan` | Dashboard & akun | Placeholder (Fase 2) |
| `/g/:slug` | Share Page | Placeholder (Fase 5) |
| `/admin` | Admin Katalog | Placeholder (Fase 5) |
| `/syarat`, `/privasi` | Legal | Aktif |
| `*` | 404 | Aktif |

Redirect otomatis untuk rute lama: `/buat` → `/ruang/baru`, `/gabung` → `/ruang/gabung`,
`/gabung/:code` → `/ruang/gabung/:code`, `/aplikasi` → `/app`, `/legal/privasi` → `/privasi`,
`/legal/ketentuan` → `/syarat`.

## API singkat

Semua respons memakai envelope `{ success: true, data }` atau
`{ success: false, error: { code, message, details? } }`.

| Method | Path | Keterangan |
| --- | --- | --- |
| GET | `/api/health` | Status D1 + probe R2 (`503` bila D1 gagal) |
| GET | `/api/catalog/layouts` | 6 layout dari `@barengbooth/shared` |
| GET | `/api/catalog/templates` \| `/borders` \| `/backgrounds` \| `/stickers` | Katalog dari D1 (kosong sampai diisi) |
| POST | `/api/rooms` | Buat room; body `{ displayName, roomName? }` → `201` + token peserta |
| GET | `/api/rooms/:code` | Pratinjau room (nama, status, kursi tersisa) |
| POST | `/api/rooms/:code/join` | Gabung sebagai tamu → `201` + token peserta |
| GET | `/api/rooms/:code/ws?token=...` | Upgrade WebSocket ke `RoomDO` |

Endpoint PRD §10.2 lainnya (auth, `/api/me`, teman, galeri, sesi & upload shot, file foto,
upload latar, share publik, laporan, kredensial TURN, undangan) belum dibuat.

Protokol WebSocket (`v: 1`, envelope `{ v, id, ts, type, payload }`) ada di
`packages/shared/src/schemas/ws.ts`. `hello` memakai `{ participantToken, displayName? }` sesuai
PRD §9.3. Pesan klien yang aktif: `hello`, `ping`, `ready.set`, `config.update` (host),
`participant.kick` (host), `host.transfer` (host), `room.end` (host), `leave`, `emote`, `rtc.*`
(relay signaling). `session.start`, `session.cancel`, `session.retake`, dan `shot.uploaded` sudah
ada di skema tetapi dijawab `NOT_IMPLEMENTED` sampai Fase 3.

Room disimpan di Durable Object bernama sesuai kode room. Tanpa koneksi selama 30 menit, alarm
menandai room `expired`; room yang berakhir dibersihkan setelah 1 jam.

## Kesesuaian dengan PRD & sisa pekerjaan

Sudah selaras dengan PRD:

- Stack & batasan 100% Cloudflare; tidak ada layanan di luar Cloudflare/Google OAuth.
- Token warna, radius, shadow, font, dan gaya tombol stiker §13.1; CSS `prefers-reduced-motion`;
  target sentuh tombol minimal 44 px; teks aksen memakai turunan gelap agar kontras ≥ 4.5:1.
- CSP `script-src 'self' 'wasm-unsafe-eval'` (MediaPipe WASM), HSTS, `X-Frame-Options: DENY`,
  `Permissions-Policy` kamera/mikrofon; SPA fallback; `_headers` cache immutable untuk `/assets/*`.
- ID memakai `nanoid` 21 karakter dengan prefix tipe (`newId('rom')`, `newId('par')`, `newId('gst')`);
  slug share 21 karakter via `newShareSlug()`.
- Skema pesan WS §9.3/§9.4 (termasuk `hello` dan payload `shot.uploaded` `{ sessionId, shotIndex }`).
- D1 15 tabel sesuai daftar §7.2 (users, sessions, accounts, verifications, friends, rooms,
  room_participants, photo_sessions, session_photos, gallery, templates, borders, backgrounds,
  stickers, room_invites).

Belum selaras / perlu dikerjakan AI berikutnya (PRD tetap acuan):

1. **D1 (Fase 2–3):** constraint `CHECK (requester_id != addressee_id)` pada `friends`,
   `CHECK (user_id IS NOT NULL OR guest_id IS NOT NULL)` pada `room_participants`, index
   `photo_sessions(host_user_id)`, dan beberapa kolom yang di PRD nullable tetapi di scaffold
   `NOT NULL` (`gallery.title`, `templates.category/supported_layouts/spec_key/preview_key`,
   `borders.config_json`, `stickers.width/height`, sebagian kolom katalog lain). Better Auth
   `additionalFields` (`friend_code`, `username`, `role`) belum didaftarkan di instance auth (Fase 2).
2. **RoomDO (Fase 3):** tabel/kolom state di PRD §7.3 belum persis (`meta.configJson` vs
   `meta.config`, `participants` belum menyimpan `userId/guestId/lastSeenAt/connectionCount`,
   belum ada tabel `session`), dedupe 50 `clientMsgId`, rate limit 20 pesan/dtk + `emote` 1/dtk,
   batas 2 koneksi/peserta, dan seluruh state machine `arming/capturing/review`.
3. **API (Fase 2–5):** semua endpoint §10.2 yang belum tercantum di tabel API di atas; pemeriksaan
   header `Origin` untuk route state-changing (§10.1); rate limit endpoint publik.
4. **Frontend (Fase 1–5):** editor Konva + panel (template, border, latar, filter, teks, stiker),
   MediaPipe selfie segmentation, ekspor Mentah/Grid Polos/Template + ZIP (`fflate`), `ExportDialog`,
   galeri/teman/auth, tahap booth–review–editor di room, UI WebRTC, share page, admin; sebagian
   komponen UI §13.4 (Modal, Toast, Tabs, BottomSheet, Badge, dll.) belum ada.
5. **Lain-lain:** `wrangler types` belum dijalankan (Env ditulis manual di `src/env.ts`), aset
   MediaPipe WASM/model belum di-self-host di `public/wasm` & `public/models` (PRD §4.2), belum ada
   spec Playwright, dan `rollup-plugin-visualizer` belum dipasang.

## Deploy ke Cloudflare

Target: paket **Free** (satu-satunya biaya opsional adalah domain).

1. Login: `pnpm --filter @barengbooth/worker exec wrangler login`
2. Buat D1 lalu salin `database_id` ke `apps/worker/wrangler.jsonc`:

   ```bash
   pnpm --filter @barengbooth/worker exec wrangler d1 create barengbooth-db
   ```

3. Buat dua bucket R2:

   ```bash
   pnpm --filter @barengbooth/worker exec wrangler r2 bucket create barengbooth-public
   pnpm --filter @barengbooth/worker exec wrangler r2 bucket create barengbooth-private
   ```

4. Ubah `vars` di `apps/worker/wrangler.jsonc`:
   - `APP_ENV` → `"production"`
   - `APP_URL` → URL produksi, mis. `https://barengbooth.example.com`
   - `CDN_URL` → URL publik R2 untuk katalog, mis. `https://cdn.example.com` (atau kosongkan dulu)
5. Set secret (minimal yang pertama; sisanya untuk fase berikutnya):

   ```bash
   pnpm --filter @barengbooth/worker exec wrangler secret put PARTICIPANT_TOKEN_SECRET
   # opsional: BETTER_AUTH_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, TURN_KEY_ID, TURN_KEY_API_TOKEN
   ```

   Buat nilai acak 32 byte: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`

6. Terapkan skema ke D1 remote: `pnpm db:migrate:remote`
7. Deploy: `pnpm deploy` (build web → `wrangler deploy` dengan aset `apps/web/dist`)
8. Setelah punya domain kustom, tambahkan ke Worker → Assets dan perbarui `_headers`:
   tambahkan `https://cdn.<domain>` ke `img-src`/`connect-src`, dan domain Turnstile bila dipakai.

### Placeholder yang perlu diganti sebelum produksi

- `database_id` D1 masih `00000000-0000-0000-0000-000000000000`.
- `APP_URL` masih `http://localhost:5173`; `APP_ENV` masih `development`.
- Email kontak di halaman legal masih `kontak@barengbooth.com`.
- Isi katalog (`templates`, `borders`, `backgrounds`, `stickers`) masih kosong.

## Batas paket gratis Cloudflare (acuan desain)

- Workers: 100.000 request/hari, 10 ms CPU/request : semua pemrosesan gambar di browser.
- D1: 5 juta baris dibaca, 100 ribu baris ditulis, 5 GB per hari.
- R2: 10 GB penyimpanan, 1 juta Class A, 10 juta Class B per bulan.
- Durable Objects (SQLite): 100.000 request/hari, 13.000 GB-detik/hari.
- Cloudflare Realtime (TURN/SFU): 1.000 GB egress/bulan.

## Rencana berikutnya

- **Fase 1** : Editor Konva, MediaPipe Selfie Segmentation, template/border/stiker/filter, ekspor
  Mentah/Grid Polos/Template + ZIP, spec Playwright.
- **Fase 2** : Better Auth (Google + email), `/api/auth/*`, `/api/me`, galeri 90 hari, teman, kode teman.
- **Fase 3** : Sesi foto tersinkron di `RoomDO` (jadwal shot, upload R2 privat, finalisasi D1, dedupe,
  rate limit), REST sesi & upload, komponen booth/review di room.
- **Fase 4** : WebRTC video call via relay `RoomDO` + kredensial TURN/Realtime, undangan.
- **Fase 5** : Cron pembersihan R2/D1, admin katalog, share page, Turnstile.
- **Fase 6** : `POST /api/client-errors`, analytics, audit Lighthouse & bundle (tambahkan
  `rollup-plugin-visualizer` bila perlu).
