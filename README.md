<p align="center">
  <img src="public/srs-logo.webp" alt="Logo Sumber Rezeki" width="132" />
</p>

# Ayo Senyumlah · JKT48 15th Anniversary

Jadwal komunitas Sumber Rezeki untuk konser, Personal Meet & Greet, dan 2-Shot. Di tab **Konser / CAT**, pilih kategori tiket dan isi nama panggilan untuk melihat siapa yang berada di kategori yang sama. Personal Meet & Greet dan 2-Shot tetap mendukung input manual dan impor CSV JKT48 Schedule Recap.

- Konser berlangsung pada 19 Desember 2026 pukul 18.30 WIB di GRAHA UNESA Surabaya. Ada tujuh kategori, dengan CAT 4, 6, dan 7 di tribun. [Pengumuman konser JKT48](https://jkt48.com/news/pengumuman-mengenai-ayo-senyumlah-jkt48-15th-anniversary-concert)
- Personal Meet & Greet dan 2-Shot berlangsung pada 20 Desember 2026 di Convention Hall, Tunjungan Plaza 3, lantai 6, Surabaya. [Pengumuman Personal Meet & Greet JKT48](https://jkt48.com/news/pengumuman-mengenai-ayo-senyumlah-jkt48-15th-anniversary-personal-meet-and-greet-event)

Proyek fan-made komunitas. Absen berisi nama panggilan yang tampil di timetable publik untuk mencari teman satu kategori.

## Menjalankan secara lokal

1. Siapkan Node.js 22+ dan proyek Supabase baru untuk edisi anniversary.
2. Di SQL Editor Supabase, jalankan [schema.sql](supabase/schema.sql), lalu [seed-anniversary.sql](supabase/seed-anniversary.sql). Seed membuat event aktif dan slot CAT 1–7. Menjalankan seed kembali mempertahankan entri absen yang sudah ada.
3. Salin `.env.example` ke `.env.local` dan isi URL serta key dari proyek Supabase anniversary. Variabel `JKT48_COOKIE` bersifat opsional.
4. Jalankan `npm ci` dan `npm run dev`, lalu buka [localhost:3000](http://localhost:3000).

## Menyiapkan Personal Meet & Greet dan 2-Shot

Jalankan [seed-jkt48.sql](supabase/seed-jkt48.sql) setelah skema dan seed CAT. Skrip mendaftarkan dua sumber dan memuat jadwal resmi yang diambil pada 30 November 2026. Masing-masing berisi empat sesi dan 58 slot member. Menjalankan ulang skrip mempertahankan snapshot yang sudah tersinkron.

- 2-Shot menggunakan kode `EX3B84`. [Produk JKT48](https://jkt48.com/purchase/exclusive?code=EX3B84)
- Personal Meet & Greet menggunakan kode `EX49CD`. [Produk JKT48](https://jkt48.com/purchase/exclusive?code=EX49CD)

Untuk mengelola atau memperbarui data, buat akun Supabase Auth dan tambahkan UUID akunnya ke kolom `admin_users.user_id`. Masuk ke `/admin` dan gunakan **Sinkronkan** pada sumber yang ingin diperbarui. Jika server menerima HTTP 403 dari JKT48, gunakan **Buka API** lalu impor JSON respons melalui **Tempel JSON** atau **Impor file**. Snapshot sebelumnya tetap tersedia saat sinkronisasi gagal.

Impor CSV dari JKT48 Schedule Recap mengambil tiket 2-Shot dan Meet & Greet bertanggal 20 Desember 2026. Tambahkan CAT dari pemilih manual.

## Verifikasi dan deploy

- `npm test` menjalankan unit test.
- `npm run build` membuat production build.
- Dengan aplikasi berjalan pada port 3000 dan Chrome terpasang, `node tests/visual.mjs` menjalankan pengujian antarmuka.
- Untuk deploy ke Vercel, gunakan pengaturan Next.js default dan isi variabel lingkungan dari `.env.example`. `SUPABASE_SECRET_KEY` hanya digunakan server.

Dikembangkan oleh [@estrellawin19](https://x.com/estrellawin19). Dukungan proyek tersedia melalui [Tako](https://tako.id/Sportagame19Win).

