# Portofolio Aryawangi (Static Site)

Versi static site murni (HTML, CSS, dan JS) dari portofolio Aryawangi Rahmawanto, dimigrasi dari versi Rust (Axum + Askama) dan siap langsung di-deploy ke Vercel.

## Struktur Utama

- `data/portfolio.json` — satu-satunya sumber konten (profil, pendidikan, keahlian, pengalaman, proyek, bisnis, kontak).
- `assets/` — seluruh CSS (`styles.css`), JS (`app.js`), `vendor/motion.js`, dan gambar.
- `build.mjs` — skrip build Node.js (tanpa dependency tambahan) yang menghasilkan folder `dist/`.
- `vercel.json` — konfigurasi deploy Vercel (`buildCommand`, `outputDirectory`, `cleanUrls`, rewrite `/health`).
- `web-porto/` — arsip kode Rust (Axum + Askama) lama, tidak ikut di-deploy ke Vercel.

## Cara Update Konten

1. Edit `data/portfolio.json` (dan tambahkan file gambar baru di `assets/` jika ada).
2. Jalankan build lokal (opsional, untuk preview sebelum push):
   ```bash
   node build.mjs
   ```
3. Push ke GitHub agar Vercel otomatis mem-build dan memperbarui situs:
   ```bash
   git add .
   git commit -m "Update portofolio"
   git push
   ```

## Preview Lokal

```bash
node build.mjs
npx serve dist
```
