# VetLearn AI — Histologi Veteriner (MVP v0.1)

Portal belajar mandiri dengan login NIM + kata sandi, tutor OpenAI, materi dan latihan contoh, progres formatif serta dashboard dosen. Ini **prototipe siap konfigurasi**, bukan layanan yang telah diterbitkan atau disambungkan ke OpenAI.

## 1. Pratinjau tanpa akun, API, atau pembayaran

Ekstrak ZIP. Buka `docs/index.html` pada browser; jika browser membatasi file lokal, jalankan:

```bash
cd vetlearn-ai
python3 -m http.server 8080
```

Buka http://localhost:8080/docs/ dan pilih **Lihat pratinjau mahasiswa** atau **Lihat pratinjau dosen**. Demo tidak menghubungi OpenAI, tidak menyimpan data pribadi, dan tidak menciptakan jawaban AI. Materi dan kuis contoh berfungsi; progres demo hanya disimpan dalam memori selama sesi halaman.

## 2. Buat repository GitHub dan publikasikan frontend

1. Login ke https://github.com/new dengan akun `ichlasul05`.
2. Buat repository bernama `vetlearn-histologi`. Pilih **Public** bila ingin GitHub Pages publik yang dapat diakses tanpa akun GitHub. Jangan unggah informasi pribadi, API key, atau materi privat.
3. Unggah isi folder proyek (bukan ZIP dan bukan folder induk) agar tersedia `docs/`, `worker/`, `tests/`, `README.md`, dan `.gitignore`. Folder `docs` berisi semua file website.
4. Repository → Settings → Pages → Build and deployment → Source: Deploy from a branch → branch `main` → folder `/docs` → Save.
5. Setelah diterbitkan, buka alamat yang ditampilkan di menu Pages. Jika nama dan akun sesuai, URL yang diharapkan adalah https://ichlasul05.github.io/vetlearn-histologi/ (bukan URL yang sudah diverifikasi aktif).

GitHub Pages bersifat statis. Semua file frontend dapat dibaca siapa saja. Login NIM melindungi data/API melalui backend, bukan menyembunyikan kode atau modul yang disertakan dalam frontend.

## 3. Siapkan backend Cloudflare Worker + D1

Buat/masuk akun Cloudflare (https://dash.cloudflare.com/). D1 adalah database; Worker adalah backend yang menyimpan rahasia dan memanggil OpenAI. Pilihan ini menyatukan backend dan database agar tahap awal lebih sederhana daripada memakai Supabase terpisah.

Di terminal, dari folder proyek:

```bash
cd worker
npm install
npx wrangler login
npx wrangler d1 create vetlearn-histologi
```

Salin database ID yang diberikan ke `worker/wrangler.toml`, menggantikan `REPLACE_WITH_D1_DATABASE_ID` (jangan menyalin rahasia).
Pastikan `ALLOWED_ORIGIN` sama dengan origin website, contoh `https://ichlasul05.github.io` **tanpa path dan tanpa slash penutup**. Untuk pengujian localhost, tambahkan origin terpisah menggunakan koma.

```bash
npx wrangler d1 migrations apply vetlearn-histologi --remote
npx wrangler deploy
```

Simpan URL HTTPS Worker yang ditampilkan. Pada browser, URL `https://URL-WORKER/api/health` semestinya mengembalikan JSON `ok: true`. Health tidak menguji koneksi OpenAI atau isi database.

## 4. Hubungkan OpenAI API secara aman

1. Buka https://platform.openai.com/ dan buat proyek API tersendiri untuk VetLearn. Pastikan penagihan/kredit API aktif; akun ChatGPT saja tidak otomatis memberikan kuota API.
2. Buat API key proyek, simpan secara privat, dan masukkan **hanya** saat perintah Wrangler meminta nilai secret:
   
   ```bash
   npx wrangler secret put OPENAI_API_KEY
   ```
3. Periksa apakah model pada `OPENAI_MODEL` dapat diakses oleh proyek (default contoh: `gpt-4.1-mini`); gunakan model yang mendukung Responses API dan file search jika RAG dipakai.
4. Jangan menaruh API key di `docs/config.js`, GitHub, README, file CSV, atau percakapan. Biaya aktual bergantung pada model dan pemakaian; tetapkan kontrol biaya di akun OpenAI dan pantau pemakaian.

## 5. Buat akun admin pertama

Worker menolak setup tanpa secret khusus dan menutup setup setelah admin dibuat. Buat token acak panjang, lalu set sebagai secret saat Wrangler meminta:

```bash
npx wrangler secret put ADMIN_SETUP_TOKEN
```

Dari folder `worker`, jalankan perintah berikut pada Bash. Ketik token setup dan kata sandi admin pada prompt yang tidak menampilkan input. Ganti nama/ID dan URL Worker sesuai kebutuhan:

```bash
read -rsp "Token setup: " SETUP_TOKEN; echo
read -rsp "Kata sandi admin (minimal 12 karakter): " ADMIN_PASSWORD; echo
export SETUP_TOKEN ADMIN_PASSWORD
ADMIN_NIM="DOSEN" ADMIN_NAME="Dosen Histologi" node scripts/setup-admin.mjs https://URL-WORKER
unset SETUP_TOKEN ADMIN_PASSWORD
```

Setelah admin berhasil dibuat, hapus secret setup:

```bash
npx wrangler secret delete ADMIN_SETUP_TOKEN
```

Jaga kata sandi admin dengan baik. MVP hanya menerima satu admin dan belum memiliki reset mandiri untuk admin.

## 6. Sambungkan website ke Worker dan login

Edit hanya `docs/config.js`:

```js
window.VETLEARN_CONFIG = { API_URL: "https://URL-WORKER" };
```

Commit/push file ke GitHub. Setelah Pages memperbarui website, login dengan ID dan kata sandi admin dari langkah 5. Pada dashboard dosen, daftarkan seorang mahasiswa uji dengan NIM dan kata sandi unik minimal 12 karakter; berikan secara privat. Mahasiswa dapat menggantinya pada Pengaturan. Admin dapat menonaktifkan dan melakukan reset kata sandi mahasiswa. Uji login mahasiswa terpisah, kuis, progres, dan satu pertanyaan AI. Jangan gunakan NIM saja sebagai autentikasi.

## 7. Tambahkan basis materi dosen (RAG)

1. Siapkan materi yang Anda miliki/berizin untuk penggunaan ini. Jangan unggah data medis, informasi pribadi mahasiswa, soal ujian aktif, atau bahan yang tidak memiliki izin penggunaan.
2. Buat vector store pada OpenAI Platform melalui menu penyimpanan/storage atau API. Upload PDF/modul yang telah disetujui dan tunggu proses pengindeksan selesai.
3. Catat ID vector store (berawalan `vs_`). Masukkan ke `OPENAI_VECTOR_STORE_ID` pada `worker/wrangler.toml` lalu `npx wrangler deploy` lagi.
4. Ajukan pertanyaan yang jelas jawabannya ada dalam materi dan cek apakah tutor menampilkan nama file sumber. Jawaban tetap perlu diverifikasi. Jika sumber tidak ditemukan, jangan perlakukan jawaban sebagai rujukan resmi.

File Search tidak menjamin model selalu menggunakan atau mengambil semua sumber. Pada awalnya knowledge base kosong; tutor live akan menggunakan pengetahuan umum dan akan diberi penanda materi belum terhubung.

## 8. Uji sebelum diberikan ke seluruh kelas

- [ ] Login valid dan salah, akses mahasiswa ke admin ditolak, akun nonaktif ditolak.
- [ ] Ganti/reset kata sandi dan pastikan token lama tidak berlaku.
- [ ] Uji kuis, materi selesai, dan tampilan mobile.
- [ ] Uji jawaban AI dengan sejumlah pertanyaan yang telah memiliki kunci jawaban dosen.
- [ ] Tetapkan kuota harian (`DAILY_USER_LIMIT` awal 15; `DAILY_GLOBAL_LIMIT` awal 300). Kuota direset berdasarkan hari WITA dan menghitung percobaan permintaan, termasuk API yang gagal. Ini batas jumlah permintaan, bukan batas biaya rupiah.
- [ ] Pantau pemakaian dan tagihan pada penyedia API; batasi proyek sesuai kebutuhan.
- [ ] Tambahkan kebijakan privasi, persetujuan/landasan pengolahan data, jadwal retensi dan kontak pengelola sebelum peluncuran institusional.

## Batasan dan keputusan teknis MVP

- Empat modul dan 16 soal contoh orisinal, belum diverifikasi sebagai materi resmi. Edit `docs/content.js` setelah review. Bank soal statis dapat dilihat pada source browser dan skor dihitung pada browser, sehingga hanya cocok untuk latihan formatif (bukan ujian dan bukan nilai resmi).
- Dialog tutor menggunakan API setelah konfigurasi; mode pratinjau bukan AI. Tidak ada model yang ditanam di frontend.
- RAG disiapkan, akan aktif setelah vector store diatur. Maksimal enam pesan sebelumnya, 1.600 karakter per pertanyaan, 850 token keluaran, dua panggilan alat, sesuai konfigurasi MVP.
- Backend tidak menyimpan log percakapan atau mengirim NIM sebagai metadata ke OpenAI; teks yang diketik tetap dikirim ke layanan API dan tunduk kebijakan penyedia. `store:false` tidak menjamin zero data retention. Jangan masukkan informasi sensitif.
- Autentikasi menggunakan salt + PBKDF2-SHA256 (100.000 iterasi), token sesi acak di-hash dalam D1, masa berlaku 8 jam, otorisasi backend dan pembatasan login. Token di browser disimpan di sessionStorage. Perlu review keamanan independen, monitoring, pemeliharaan, dan kebijakan retensi sebelum produksi skala besar; bukan sistem SSO kampus.
- Sebelum skala kelas besar: tambahkan impor CSV mahasiswa via backend, penghapusan data dan retensi otomatis, pencadangan, recovery administrator, audit log, pengujian beban, serta pengamanan tambahan sesuai kebijakan kampus. Jangan simpan kata sandi di spreadsheet.
- Progres tiap topik dan skor terbaik tersimpan di D1; daftar dosen dibatasi maksimum 2.000 akun. Belum ada dashboard unggah modul, pembuat kuis AI interaktif, virtual histology, atau integrasi SIKOLA. Fitur ini direncanakan untuk iterasi berikutnya.
- Integrasi dengan OpenAI dan Cloudflare disediakan sebagai konfigurasi. Status live baru dapat dikonfirmasi sesudah deploy dan uji API sungguhan.

## Pengujian lokal

```bash
node --test tests/backend.test.mjs
```

Tes memakai SQLite lokal sebagai adaptor D1 dan respons OpenAI tiruan; tes memeriksa setup admin, login, otorisasi, progres, pengambilan sumber, kuota, reset sandi, serta pencabutan sesi. Tidak ada permintaan atau biaya API sungguhan.

Dokumentasi resmi:
- GitHub Pages: https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site
- Cloudflare D1: https://developers.cloudflare.com/d1/get-started/
- OpenAI API key safety: https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety
- OpenAI File Search: https://developers.openai.com/api/docs/guides/tools-file-search
