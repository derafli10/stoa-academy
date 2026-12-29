# Menyiapkan login Google untuk pengembangan

Panduan ini membuat login Google sungguhan berjalan di komputer Anda. Waktunya sekitar 20–30 menit. Diperiksa pada 27 Desember 2026; tampilan dashboard bisa berubah.

**Jangan kirim kata sandi, client secret, atau secret key ke siapa pun, termasuk ke Claude.** Jangan juga menaruhnya di repo, karena repo ini publik.

Tanpa langkah ini, aplikasi tetap berjalan. Halaman `/masuk` hanya menampilkan bahwa login belum tersedia.

## 1. Buat proyek Supabase pengembangan

1. Buka [dashboard Supabase](https://supabase.com/dashboard) dan buat proyek baru di paket Free.
2. Beri nama yang jelas, misalnya `stoa-uji`. Proyek `stoa-dev` yang sudah ada sekarang menjadi database pilot (ADR-0009), jadi jangan memakainya untuk percobaan.
3. Pilih wilayah **Southeast Asia (Singapore)**. Wilayah tidak bisa diubah kemudian.
4. Buat kata sandi database yang kuat dan simpan di pengelola kata sandi.
5. Buka **Integrations → Data API → Settings**. Matikan **Automatically expose new tables**, dan pastikan hanya `public` yang ada di daftar schema.

## 2. Pasang tabel database

Jalankan satu per satu dari folder proyek.

Login ke Supabase. Browser akan terbuka:

```powershell
pnpm exec supabase login
```

Hubungkan proyek. Ganti `REF` dengan 20 huruf di alamat dashboard proyek:

```powershell
pnpm exec supabase link REF
```

Lihat dulu apa yang akan dipasang. Seharusnya ada sebelas migrasi:

```powershell
pnpm exec supabase db push --remote --dry-run
```

Pasang ke proyek pengembangan:

```powershell
pnpm exec supabase db push --remote
```

Periksa jadwal pembersihan harian. Buka **SQL Editor** dan jalankan:

```sql
select jobname, schedule, active from cron.job;
```

Seharusnya ada satu baris `purge-expired` yang aktif. Keesokan harinya, pastikan jadwal itu benar-benar berjalan. Kolom `status` harus berisi `succeeded`:

```sql
select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;
```

Jangan jalankan `supabase config push`. Berkas `supabase/config.jsonc` menyalakan login email untuk uji otomatis, dan itu tidak boleh aktif di proyek online.

## 3. Buat kredensial Google

1. Buka [Google Auth Platform](https://console.cloud.google.com/auth/overview) dan buat proyek Google Cloud.
2. Di **Branding**, isi nama aplikasi dan email kontak.
3. Di **Audience**, pilih **External**. Selama statusnya **Testing**, tambahkan email Anda sebagai *test user*.
4. Di **Data Access**, pastikan hanya ada `openid`, `userinfo.email`, dan `userinfo.profile`.
5. Di **Clients**, buat client baru bertipe **Web application**:
   - **Authorized JavaScript origins:** `http://localhost:3000`
   - **Authorized redirect URIs:** `https://REF.supabase.co/auth/v1/callback`
6. Simpan Client ID dan Client Secret di pengelola kata sandi.

## 4. Nyalakan Google di Supabase

1. Buka **Authentication → Sign In / Providers → Google**. Nyalakan, lalu isi Client ID dan Client Secret.
2. Di halaman yang sama, **matikan Email**. Google adalah satu-satunya cara login (ADR-0006).
3. Pastikan **Anonymous sign-ins** mati.
4. Buka **Authentication → URL Configuration**:
   - **Site URL:** `http://localhost:3000`
   - **Redirect URLs:** `http://localhost:3000/auth/callback`
5. Buka **Authentication → Audit Logs** dan matikan **Write audit logs to the database**. Jika menyala, catatan login bisa tersisa setelah akun dihapus.

## 5. Isi pengaturan lokal

Buat berkas `apps/web/.env.local`. Berkas ini sudah diabaikan oleh Git.

```text
SUPABASE_URL=https://REF.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SITE_URL=http://localhost:3000
```

Alamat dan publishable key ada di tombol **Connect** di dashboard proyek. Pakai kunci yang berawalan `sb_publishable_`. Aplikasi menolak secret key.

## 6. Coba

```powershell
pnpm dev
```

Buka `http://localhost:3000/masuk`, lalu periksa:

- [ ] Login dengan Google membuka halaman **Sebelum mulai**.
- [ ] Tanpa centang usia atau ketentuan, data tidak tersimpan.
- [ ] Setelah disimpan, halaman belajar terbuka dan halaman **Akun** menampilkan nama panggilan.
- [ ] Setelah keluar, membuka `/akun` kembali ke halaman login.
- [ ] **Hapus akun** di halaman Akun menolak kata selain HAPUS. Setelah dihapus, bukti penghapusan muncul, dan login lagi membuka halaman **Sebelum mulai** sebagai akun baru.
- [ ] Menekan batal di Google kembali ke halaman login dengan pesan yang jelas.

## 7. Isi materi contoh

Tanpa materi, halaman belajar hanya menampilkan bahwa materi belum tersedia. Materi contoh ini rekaan dan aman untuk proyek pengembangan.

**Jangan lakukan ini di proyek pilot.** Materi yang sudah terbit tidak bisa dihapus.

Salin perintah SQL-nya ke clipboard:

```powershell
'select public.publish_content($bundle$' + (Get-Content content/sample/bundle.json -Raw -Encoding utf8) + '$bundle$::jsonb);' | Set-Clipboard
```

Buka **SQL Editor** di dashboard proyek pengembangan, tempel, lalu jalankan. Setelah itu, periksa di `http://localhost:3000/belajar`:

- [ ] Unit **A robot's day** muncul dengan lima sesi.
- [ ] Jawaban tetap ada setelah halaman dimuat ulang.
- [ ] Sesi yang belum selesai bisa dilanjutkan dari perangkat atau browser lain.
- [ ] Jawaban “do not” di sesi 4 muncul di **Lihat jadwal ulang**, dan bisa diulang keesokan harinya.
- [ ] **Tes A** bisa dihentikan, dilanjutkan, lalu dikirim. Hasilnya tampil per bagian dan **Tes B** menampilkan tanggal bukanya.

## Jika bermasalah

| Gejala | Yang dicek |
|---|---|
| "Login belum tersedia" | Ketiga baris di `apps/web/.env.local`, lalu jalankan ulang `pnpm dev` |
| Google menampilkan `redirect_uri_mismatch` | Alamat callback di langkah 3 harus sama persis, termasuk `https` |
| Google menolak akses | Email Anda belum ada di daftar *test user* |
| Selalu kembali dengan "Login belum berhasil" | Redirect URL di langkah 4, dan buka aplikasi lewat `localhost`, bukan `127.0.0.1` |
| "Ada gangguan" setelah login | Migrasi di langkah 2 belum terpasang |

## Sebelum dipakai learner

- Buat proyek Supabase dan client Google terpisah untuk pilot, dengan alamat situs yang sebenarnya.
- Lengkapi draf di `content/legal/`, naikkan versinya di `apps/web/src/legal/version.ts`, dan minta tinjauan hukum. Setelah itu, selesaikan verifikasi merek di Google.
- Pastikan pembersihan harian berjalan di proyek pilot, seperti di langkah 2.
- Tulis dan uji cara memulihkan salinan cadangan. Setelah pemulihan, jalankan lagi `erase_user` untuk setiap akun di `erasure_log` terbaru.

Sumber: [login Google di Supabase](https://supabase.com/docs/guides/auth/social-login/auth-google), [alamat redirect](https://supabase.com/docs/guides/auth/redirect-urls), [keamanan Data API](https://supabase.com/docs/guides/api/securing-your-api).
