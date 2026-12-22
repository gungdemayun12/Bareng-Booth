# Catatan Wajib: Push dan Deploy BarengBooth Sampai Live

> **Untuk AI atau developer berikutnya:** pekerjaan baru dianggap selesai hanya jika perubahan sudah **di-push ke GitHub** dan **di-deploy ke Cloudflare sampai live**, bukan berhenti di `localhost` atau di folder lokal. File ini adalah pegangan urutan kerjanya.

## Status production

| Item | Nilai |
|---|---|
| URL live | https://barengbooth.zenvara.workers.dev |
| Worker Cloudflare | `barengbooth` (satu Worker melayani API dan file statis web) |
| Repo GitHub | https://github.com/gungdemayun12/Bareng-Booth.git |
| Branch | `main` |
| Database | Cloudflare D1 `barengbooth-db`, binding `DB` |
| Storage foto | R2 **nonaktif**, foto sementara disimpan di tabel D1 `photo_blobs` |
| Folder build web | `apps/web/dist` (di-upload sebagai binding `ASSETS`) |
| Konfigurasi Worker | `apps/worker/wrangler.jsonc` |

## Aturan utama

1. Kerjakan dan uji di lokal dulu sampai yakin.
2. Setelah itu **wajib** build, deploy ke Cloudflare, commit, push ke `main`, lalu cek URL live. Jangan hanya melaporkan "sudah jalan di localhost".
3. Jangan commit atau push file rahasia: `apps/worker/.dev.vars`, token, password, atau kredensial apa pun.
4. Commit hanya file yang berkaitan dengan perubahan. Jangan pakai `git add -A` atau `git add .`.
5. Jangan mengubah binding D1, ID database, akun Cloudflare, atau konfigurasi `r2_buckets` di `apps/worker/wrangler.jsonc` tanpa diminta pemilik.
6. Jangan menyentuh Worker lain di akun Cloudflare yang sama, termasuk `utilo.zenvara.workers.dev`.

## Urutan kerja wajib

### 1. Pastikan posisi repo benar

```bash
git status
git branch --show-current
```

Pastikan sedang di branch `main` dan tidak ada perubahan lain yang tidak sengaja ikut terbawa.

### 2. Jalankan pengecekan lokal

```bash
pnpm -r typecheck
pnpm -r test
pnpm build
```

Ketiganya harus lolos sebelum deploy. Build wajib dijalankan sebelum deploy karena `wrangler deploy` meng-upload isi `apps/web/dist` sebagai file statis.

### 3. Deploy ke Cloudflare

Cek status login dulu:

```bash
pnpm --filter @barengbooth/worker exec wrangler whoami
```

Jika belum login, jalankan `wrangler login` (login lewat browser/OAuth). Jangan meminta password, kode 2FA, atau API token dari pemilik, dan jangan membaca atau mencetak file token Wrangler.

Deploy:

```bash
pnpm --filter @barengbooth/worker exec wrangler deploy
```

Atau setara dengan:

```bash
pnpm build && pnpm --filter @barengbooth/worker exec wrangler deploy
```

Tanda berhasil: muncul `Uploaded barengbooth`, daftar aset `index-*.js` dan `index-*.css` yang baru, alamat `https://barengbooth.zenvara.workers.dev`, dan `Current Version ID`. Catat Version ID untuk laporan.

### 4. Commit dan push ke GitHub

```bash
git add <file-yang-berubah>
git commit -m "<pesan perubahan dalam Bahasa Indonesia>"
git push origin main
```

Gunakan pesan commit yang menjelaskan perubahan, misalnya `Tambah layout dan bingkai Natal`.

### 5. Verifikasi live

Buka https://barengbooth.zenvara.workers.dev dan cek fitur yang baru diubah langsung di browser produksi. Untuk perubahan UI, minimal cek:

- halaman landing masih tampil normal,
- halaman `/solo` bisa masuk ke editor,
- fitur baru benar-benar muncul dan bisa dipakai,
- tidak ada error di console browser,
- di mobile tetap bisa digulir dan tidak ada overflow horizontal.

Jika memakai Playwright, arahkan `baseURL` ke URL live, bukan `http://localhost:5173`.

Pastikan juga file aset yang dimuat live adalah hash build terbaru (misalnya `index-*.js` yang tercantum saat deploy).

### 6. Lapor ke pemilik

Laporan akhir minimal berisi:

- apa yang diubah,
- hash commit dan status push ke `main`,
- Version ID deploy dan URL live,
- apa saja yang sudah dicek di live,
- catatan jika ada yang belum bisa diverifikasi.

## Aturan khusus project ini

- **R2 tidak dipakai.** Jangan menambah binding R2 atau meminta pemilik mengaktifkan R2, karena butuh kartu pembayaran. Biarkan `r2_buckets` kosong; aplikasi memakai fallback D1 `photo_blobs`.
- **Secret production** seperti `PARTICIPANT_TOKEN_SECRET` sudah terpasang di Worker. Jangan mencetak nilainya, jangan menaruhnya di repo, dan jangan menyalinnya ke laporan.
- **Migrasi database** hanya dijalankan jika perubahan menyentuh skema D1:
  ```bash
  pnpm --filter @barengbooth/worker db:migrate:remote
  ```
  Untuk perubahan UI atau logika biasa, jangan jalankan migrasi.
- **Custom domain belum terpasang.** `APP_URL` sengaja dikosongkan di `wrangler.jsonc`. Jangan mengarang domain lain; satu-satunya alamat production adalah `https://barengbooth.zenvara.workers.dev`.
- **Data lokal tidak ikut pindah.** Data D1 di `.wrangler/state` hanya untuk development. Database production mulai kosong dan terpisah.
- **Selalu build ulang sebelum deploy.** Jika lupa build, Worker bisa meng-upload aset web lama.
- **Jika deploy gagal karena autentikasi**, minta pemilik menjalankan `wrangler login` langsung. Jangan meminta kredensial dan jangan membuka file token.

## Checklist selesai

- [ ] `pnpm -r typecheck` lolos
- [ ] `pnpm -r test` lolos
- [ ] `pnpm build` lolos
- [ ] `wrangler deploy` sukses dan menampilkan URL production
- [ ] perubahan di-commit dan di-push ke `main`
- [ ] fitur baru sudah dicek di https://barengbooth.zenvara.workers.dev
- [ ] `git status` bersih
- [ ] laporan akhir berisi commit hash, Version ID, URL live, dan hasil verifikasi

## Perintah ringkas

```bash
pnpm -r typecheck
pnpm -r test
pnpm build
pnpm --filter @barengbooth/worker exec wrangler deploy
git add <file-yang-berubah>
git commit -m "<pesan perubahan>"
git push origin main
```
