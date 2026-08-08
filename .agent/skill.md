# Standar Operasional & Aturan Kerja (SOP) - Keuangan Keluarga App

Dokumen ini adalah panduan kerja utama agar pengembangan aplikasi berjalan konsisten, terstruktur, dan sesuai dengan dokumen perencanaan (`.agent/PRD.md`) serta urutan pekerjaan (`.agent/taks-list.md`).

---

## 1. Prinsip Utama & Keselarasan Dokumen

* **Kepatuhan pada PRD:** Seluruh tugas yang dikerjakan di `.agent/taks-list.md` WAJIB mengacu dan sesuai dengan spesifikasi serta keputusan di `.agent/PRD.md`.
* **Prioritas Eksekusi:** Pengerjaan WAJIB mengikuti urutan hirarki di `.agent/taks-list.md`:
  1. **Frontend UI (Web Dashboard)** – Tampilan UI & mock/placeholder data terlebih dahulu.
  2. **Backend & Database** – Next.js API Routes, Prisma Schema, NextAuth.js, RBAC.
  3. **Telegram Bot Engine** – `grammY` framework & Google Gemini AI.
  4. **Non-Functional, Integration & Deployment**.
  5. **Dokumentasi & Pengujian**.

---

## 2. Standar Pengkodean (Coding Standards)

* **Language & Architecture:**
  * Menggunakan **TypeScript** strict mode.
  * Mengikuti konvensi Next.js App Router (pemisahan Client Components `use client` dan Server Components yang jelas).
  * Menjaga kode bersih tanpa komentar berlebihan pada file kode.
* **Integritas Data & Domain Rules:**
  * Seluruh query database wajib menangani soft delete (`deletedAt: null`).
  * Kolom turunan seperti `Pocket.usedAmount` dihitung secara *real-time/computed*, tidak disimpan sebagai state statis.

---

## 3. Konfirmasi Perubahan Besar & Query Database Berisiko

* **Wajib Konfirmasi Pengguna:** 
  Sebelum menjalankan query berisiko (contoh: `prisma migrate reset`, penghapusan tabel/data, atau penyesuaian skema besar) serta refactoring skala besar pada codebase, **WAJIB memberi tahu dan meminta persetujuan pengguna terlebih dahulu**.
* **Pencatatan Perubahan:** 
  Setiap perubahan besar atau query yang telah disetujui pengguna wajib dicatat rinciannya di file laporan pengerjaan harian.

---

## 4. Sistem Pelaporan Pengerjaan (Progress Reporting)

* **Lokasi Folder Laporan:** `/home/rahmath/Documents/rahmath/app_keuangan/.agent/report/`
* **Format Nama File:** Berdasarkan tanggal pengerjaan: `YYYY-MM-DD.md` (contoh: `2026-08-05.md`).
* **Pengerjaan Terjeda / Multi-Sesi:** Jika pekerjaan dilakukan pada tanggal yang sama tetapi terjeda atau dilanjutkan di sesi lain, laporan **TETAP ditulis di file tanggal yang sama** (`YYYY-MM-DD.md`) dengan menambahkan (*append*) bagian header timestamp sesi baru.
* **Struktur Isi Laporan:**
  ```markdown
  # Progress Report - YYYY-MM-DD

  ## [HH:MM WIB] Sesi Pengerjaan #X
  - **Task ID / Fitur:** (misal: Task 1.1 Setup Project Next.js)
  - **Perubahan Teknis / File:** 
    - Created: `src/...`
    - Modified: `...`
  - **Query / Perubahan Besar (jika ada):** (dicatat jika ada eksekusi query/skema)
  - **Hasil Verifikasi:** Typecheck / Lint / Test status
  - **Status Task:** Completed / In Progress
  - **Langkah Selanjutnya:** (Task berikutnya dari taks-list.md)
  ```

---

## 5. Alur Kerja Standar per Task (SOP Step-by-Step)

1. **Ambil Task:** Pilih 1 task sesuai urutan prioritas di `.agent/taks-list.md`.
2. **Kesesuaian PRD:** Pastikan detail spesifikasi dibaca dari `.agent/PRD.md`.
3. **Konfirmasi (Jika Ada Perubahan Besar):** Minta izin ke pengguna jika membutuhkan query/skema/refactoring besar.
4. **Eksekusi & Verifikasi Kode:** Tulis kode dan jalankan verifikasi (typecheck/lint).
5. **Catat Laporan:** Buat atau perbarui file laporan di `.agent/report/YYYY-MM-DD.md`.
6. **Update Task List:** Perbarui status di `.agent/taks-list.md`.
