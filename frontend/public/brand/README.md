# Aset Brand & Logo LokaKavling

Folder ini menyimpan aset logo resmi untuk aplikasi **LokaKavling**. Komponen `<BrandLogo />` di `frontend/src/components/shared/BrandLogo.tsx` memuat file dari `/brand/` secara otomatis dengan fallback SVG inline agar tampilan tidak pernah pecah.

## Struktur File

- `logo-mark.svg` — Ikon monogram **LK** berbentuk persegi (digunakan di sidebar collapse, header mobile, dan badge).
- `logo-full.svg` — Kombinasi mark **LK** + wordmark *LokaKavling* (digunakan di Landing Page, halaman login, dan header).
- `../favicon/favicon.svg` & `../favicon/favicon.ico` — Favicon browser (`32x32`).
- `../favicon/og-cover.png` — Social preview image (`1200x630`) untuk Open Graph & Twitter card.

## Cara Mengganti dengan Logo Hasil Generate (Gemini / Desainer)

1. Generate atau siapkan versi final logo (SVG lebih disarankan agar tajam di layar Retina; PNG transparan resolusi minimal `512x512` juga didukung).
2. Timpa file `logo-mark.svg` (dan/atau `logo-full.svg`) di folder ini dengan nama file yang sama.
3. Jika ingin mengganti favicon, perbarui `frontend/public/favicon/favicon.svg` dan jalankan ulang konversi `favicon.ico` (PNG/ICO 32x32).
4. Hard-refresh browser (`Ctrl+Shift+R`) atau rebuild container Docker agar aset terbaru termuat.

## Prompt Generate Logo Gemini (Siap Pakai)

Gunakan prompt berikut di Gemini Image Generation untuk menghasilkan monogram final yang selaras dengan palet **Architectural Warm Editorial** (`DESIGN.md`):

> "Minimalist geometric monogram logo combining the letters 'L' and 'K' forming an architectural house roofline and modern land plot grid, clean vector flat design, balanced stroke weight, deep forest slate (#14332D) and warm terracotta gold (#C87D32) accent on pure white background, sharp edges, no text, no 3D gradients, scalable corporate real estate ERP brand mark, centered square composition."
