# JB Radio — Jogja Belajar Radio (Balai Tekkomdik DIY)

Platform siaran radio digital multi-platform (**Web Portal + Digital Signage TV On-Air + Aplikasi Mobile Android/Web Expo**) berbasis **Node.js, Express, MySQL, EJS, dan React Native (Expo Router)**.

## Fitur Utama

### 1. Pendengar Publik (Mobile & Web)
- **Live Streaming Audio** langsung ke siaran Jogja Belajar Radio.
- **Jadwal Program Real-Time** untuk 17 program siaran dengan pencocokan otomatis berdasarkan hari tayang (`SETIAP HARI`, `SENIN-JUMAT`, `SABTU-MINGGU`, `SABTU`, `MINGGU`) dan jam lokal WIB.
- **Sapa & Request Lagu (Live Chat)** yang langsung tampil di ruang siaran penyiar.
- **Ulasan & Rating Bintang** pendengar.

### 2. Portal Penyiar Magang
- Dashboard jadwal siaran aktif & kalender global siaran.
- Kontrol status siaran (**Proses → On Air → Selesai**) lengkap dengan timer durasi on-air.
- Upload laporan / naskah siaran (PDF/DOC).
- Pengajuan tambah jadwal & ganti jadwal ke Admin.
- Arsip riwayat siaran selesai.

### 3. Panel Administrator & Digital Signage
- Persetujuan (Setujui / Tolak) pengajuan jadwal & ganti jadwal penyiar.
- Penetapan jadwal penyiar langsung oleh Admin.
- Rekap statistik keaktifan penyiar & arsip naskah siaran.
- Monitoring ulasan & rating pendengar.
- **Monitor TV On-Air (`/on-air-display`)** untuk tampilan layar studio.
- **Form Ulasan Kunjungan (`/ulasan-kunjungan`)**.

## Tech Stack
- **Backend & Web Portal:** Node.js, Express 5, EJS, MySQL (`mysql2`), Multer, Express Session
- **Mobile & Mobile Web:** React Native, Expo Router, TypeScript

## Cara Menjalankan Secara Lokal

### 1. Backend & Web Portal
```bash
npm install
npm run dev
```
Server berjalan di `http://localhost:3000`.

> Pastikan MySQL (Laragon/XAMPP) aktif dengan database `tekkomdik_radio`.

### 2. Aplikasi Mobile & Mobile Web (Expo)
```bash
cd MobileJBRadio
npm install
npm start        # Untuk Android/iOS (Expo Go)
npm run web      # Untuk versi Web Mobile (http://localhost:8081)
```

## Live Demo Portofolio
Versi Live Web Player tersedia di portofolio:
`https://andrefratama2004-arch.github.io/portofolio/apps/jb-radio/`
