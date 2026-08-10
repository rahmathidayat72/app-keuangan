# Task List for Keuangan Keluarga App

Prioritas disusun dengan fokus pada Frontend terlebih dahulu, diikuti oleh Backend, Database, dan Bot, sesuai permintaan.

## 1. Frontend (Web Dashboard)

### Fase 4 (Web Dashboard MVP)

- [X] **1.1. Setup Project & Desain Dasar**
  - [X] Inisialisasi project Next.js (App Router).
  - [X] Setup Tailwind CSS atau styling framework lainnya.
  - [X] Buat layout dasar dashboard dan navigasi (sidebar/header).
  - [X] Implementasi autentikasi UI: halaman login/logout dengan NextAuth.js (Google Provider).
  - [X] **Referensi Desain:** Integrasikan elemen/layout/styling UI yang sesuai dengan template referensi di folder `/home/rahmath/Documents/rahmath/app_keuangan/design/`.
- [X] **1.2. Modul Overview Analytics UI**
  - [X] Desain dan implementasi UI untuk grafik "Income vs Expense" bulanan/tahunan.
  - [X] Desain dan implementasi UI untuk "Kategori Pengeluaran Terbanyak" (Donut Chart).
  - [X] Integrasi data placeholder untuk sementara.
- [X] **1.3. Modul Pocket Budget Tracker UI**
  - [X] Desain dan implementasi UI "Progress bar" real-time batas penggunaan Kantong per anggota keluarga.
  - [X] Sertakan indikator visual (warna) jika mendekati/melebihi limit.
  - [X] Integrasi data placeholder untuk sementara.
- [X] **1.4. Modul Savings Goal Progress UI**
  - [X] Desain dan implementasi UI untuk menampilkan pencapaian target tabungan keluarga.
  - [X] Integrasi data placeholder untuk sementara.
- [X] **1.5. Modul Trash & Restore UI**
  - [X] Desain dan implementasi halaman khusus untuk Admin melihat daftar transaksi yang ter-soft delete.
  - [X] Implementasi UI untuk aksi "Restore" transaksi.
- [X] **1.6. Implementasi Otorisasi Berbasis Peran (UI)**
  - [X] Atur tampilan UI berdasarkan peran pengguna (Admin vs Member).
  - [X] Member hanya melihat data pribadi, Admin melihat semua data household.
- [X] **1.7. Log Aktivitas (Audit Trail) & Role SUPER_ADMIN**
  - [X] Tambah enum `UserRole.SUPER_ADMIN` (hanya dapat dibuat langsung di database) & hierarki akses (Super Admin dapat akses semua resource Admin/Member).
  - [X] Model `ActivityLog` (householdId, userId, action, entityType, entityId, description, metadata, createdAt) + migrasi via `prisma db push`.
  - [X] Helper `logActivity` di `src/lib/logger.ts` (tidak menggagalkan operasi utama).
  - [X] Pencatatan otomatis log di API: transaction (create/update/delete), wallet, pocket, category, savings goal & allocate, trash restore, remove user.
  - [X] Endpoint `GET /api/activity-logs`: MEMBER ditolak (403), ADMIN scoped per household, SUPER_ADMIN global + filter householdId; pagination & filter entityType.
  - [X] Halaman UI `/dashboard/activity-logs` + menu sidebar (Admin & Super Admin) + badge "SUPER ADMIN".
  - [X] Update otorisasi: `requireRole` hierarki SUPER_ADMIN; `getCurrentUser` tidak wajib household untuk Super Admin; kontrol UI role diperluas ke SUPER_ADMIN (trash, wallets, pockets, settings).

## 2. Backend & Database

### Fase 1 (Infrastruktur Dasar)

- [X] **2.1. Setup Database & ORM**
  - [X] Setup server PostgreSQL.
  - [X] Definisi Prisma Schema untuk semua model (Household, User, Wallet, Pocket, Category, Transaction).
  - [X] Pastikan `deletedAt` dan `createdAt`/`updatedAt` field ada di semua model yang relevan.
  - [X] Tambahkan `currency`, `groupChatId` di `Household`.
  - [X] Tambahkan `subType`, `status`, `source`, `receiptImageUrl`, `confidenceScore` di `Transaction`.
  - [X] Perbarui `User` model: `telegramUserId` sebagai `@unique`.
  - [X] **Perbaikan: Sinkronisasi Skema User:** Pastikan `User.telegramUserId` adalah `@unique` (global unik untuk setiap user Telegram yang pernah berinteraksi), dan hapus `@@unique([householdId, telegramUserId])` jika satu Telegram user hanya bisa terhubung ke satu household. Jika satu Telegram user bisa terhubung ke banyak household, maka `@@unique([householdId, telegramUserId])` tetap diperlukan, tapi `telegramUserId @unique` saja harus dihapus. Untuk kasus ini, diasumsikan satu Telegram user hanya bisa terhubung ke satu household, jadi cukup `telegramUserId @unique`.
  - [X] Tambahkan `@@unique` constraints (`householdId, name` untuk Wallet & Category; `userId, name` untuk Pocket).
  - [X] Jalankan `prisma migrate dev` untuk membuat skema database.
- [X] **2.2. Implementasi Otentikasi & Otorisasi Backend**
  - [X] Integrasikan NextAuth.js dengan Prisma Adapter.
  - [X] Implementasi logic Role-Based Access Control (RBAC) pada API untuk Admin dan Member.
  - [X] Pastikan endpoint API dilindungi sesuai peran.

### Fase 2, 3, 4 (Core Logic)

- [X] **2.3. API CRUD Dasar**
  - [X] Buat API endpoint untuk membuat, membaca, memperbarui, menghapus (soft delete) Household, Wallet, Category, Pocket.
  - [X] Buat API endpoint untuk membuat, membaca, memperbarui, menghapus (soft delete) Transaction.
  - [X] Implementasi logic `Pocket.usedAmount` sebagai *computed field* (berdasarkan agregasi transaksi EXPENSE).
- [X] **2.4. Integrasi AI (Gemini API)** *(final: menggunakan OpenRouter API dengan model `google/gemini-2.5-flash`; parsing teks terverifikasi 5/5)*
  - [X] Develop service untuk memanggil Google Gemini API untuk parsing teks.
  - [X] Develop service untuk memanggil Google Gemini API untuk OCR dan parsing foto struk.
  - [X] Implementasi logic *fallback* jika AI gagal mengekstrak data atau `confidenceScore` rendah.
- [X] **2.5. Penanganan Edge Cases & Aturan Domain (Backend Logic)**
  - [X] Implementasi aturan penanganan **Refund** (sesuai keputusan final di PRD) — `subType: REFUND` dipaksakan menjadi `INCOME` (menambah saldo wallet); diverifikasi via script test.
  - [X] Implementasi validasi **Saldo Minus** pada Wallet (tolak transaksi EXPENSE jika saldo tidak cukup) — berlaku di POST/PATCH transaksi, service bot (Telegram), alokasi tabungan, dan update field via `/edit`.
  - [X] Implementasi aturan **Perubahan Limit Kantong Tengah Bulan** — `limitAmount` terpisah dari `usedAmount` (dihitung real-time dari EXPENSE dalam periode `startDate`–`endDate`), jadi perubahan limit tidak mengubah penggunaan periode berjalan.
  - [X] Implementasi logic **User Keluar dari Household** (soft delete user dan data terkait tetap ada) — soft delete di `PATCH/DELETE /api/households/users/[id]`.
  - [X] Implementasi logic **Restore Data yang Bentrok** — endpoint restore menolak (409 RESTORE_CONFLICT) jika nama sudah aktif di household.
  - [X] Implementasi **Penanganan Konflik Input (Concurrency)** — semua mutasi saldo wallet memakai Prisma `$transaction` (interactive) dengan increment/decrement atomik sehingga update saldo aman saat banyak transaksi berjalan bersamaan.
  - [X] Bonus penutup celah aturan domain: validasi **Kategori Lintas Tipe** (PRD 6.1) ditolak (400 CATEGORY_TYPE_MISMATCH) di create/PATCH transaksi & service bot; pembuatan **Wallet** & **Pocket** dikunci ke peran ADMIN (PRD 6.2).

## 3. Telegram Bot

### Fase 2 & 3 (Bot Functionality)

- [X] **3.1. Setup Bot Engine**
  - [X] Inisialisasi `grammY` framework.
  - [X] Konfigurasi Webhook untuk Telegram Bot.
- [X] **3.2. Pencatatan Transaksi 1-on-1 (Teks)**
  - [X] Implementasi listener untuk pesan teks bebas.
  - [X] Kirim pesan teks ke backend untuk parsing AI.
  - [X] Implementasi *State Clarification* dengan *Inline Keyboard* jika ada ambiguitas (wallet/pocket).
  - [X] Kirim ringkasan transaksi dan meminta konfirmasi user dengan tombol "Ya / Tidak".
  - [X] Kirim feedback konfirmasi transaksi dan status kantong ke user.
- [X] **3.3. Pencatatan Transaksi 1-on-1 (Foto Struk)**
  - [X] Implementasi listener untuk pesan foto.
  - [X] Kirim foto ke backend untuk OCR dan parsing AI.
  - [X] Implementasi *State Clarification* dengan *Inline Keyboard*.
  - [X] Kirim ringkasan transaksi dan meminta konfirmasi user dengan tombol "Ya / Tidak".
  - [X] Kirim feedback konfirmasi transaksi dan status kantong ke user.
- [X] **3.4. Alur Koreksi Hasil OCR/AI**
  - [X] Implementasi command `/edit` untuk memicu koreksi manual via pertanyaan bot.
- [X] **3.5. Fitur Pengaturan Notifikasi Pengguna**
  - [X] Implementasi perintah bot (e.g., `/settings`) untuk memungkinkan user mengaktifkan/menonaktifkan notifikasi rekap mingguan/bulanan. *(toggle persisten via kolom User.notifyWeekly/notifyMonthly; pengiriman rekap masuk Task 3.6)*
- [X] **3.6. Fitur Grup Telegram (Broadcast & Report)** *(broadcast terjadwal/cron menyusul di fase ops)*
  - [X] Implementasi pengiriman rekap pengeluaran mingguan/bulanan ke grup (`/setgroup` + `recapService`).
  - [X] Implementasi notifikasi "Alert Over-budget".
  - [X] Implementasi notifikasi "Apresiasi Hemat".

## 4. Non-Functional & Deployment

### Fase 5 (Deployment & Observability)

- [ ] **4.1. Deployment Setup**
  - [ ] Konfigurasi VPS.
  - [ ] Setup Docker untuk aplikasi Next.js (termasuk backend dan bot).
  - [ ] Konfigurasi Nginx sebagai reverse proxy dan SSL (Let's Encrypt).
  - [ ] Setup PM2 untuk manajemen proses aplikasi Node.js.
- [ ] **4.2. Keamanan**
  - [ ] Pastikan penggunaan TLS.
  - [ ] Manajemen environment variables untuk kredensial sensitif.
  - [ ] Penerapan sanitasi input.
- [ ] **4.3. Strategi Backup & Pemulihan**
  - [ ] Implementasi backup database harian otomatis ke S3.
  - [ ] Dokumentasi prosedur pemulihan data.
- [ ] **4.4. Rate Limiting**
  - [ ] Konfigurasi rate limiting pada Webhook Telegram dan panggilan Gemini API.
- [ ] **4.5. Observability**
  - [ ] Integrasi Sentry untuk error tracking.
  - [ ] Setup Prometheus/Grafana untuk monitoring metrik.
  - [ ] Setup ELK Stack untuk agregasi log.
- [ ] **4.6. Retry & Idempotency**
  - [ ] Implementasi retry mechanism dengan exponential backoff untuk webhook dan eksternal API calls.
  - [ ] Pastikan proses transaksi didesain idempotent.
- [ ] **4.7. Performance Testing**
  - [ ] Lakukan performance testing untuk memenuhi target respons bot < 1 detik dan load dashboard < 2 detik.

## 5. Dokumentasi & Pengujian

### Cross-cutting

- [ ] **5.1. Dokumentasi Bot Interaction Guide**
  - [ ] Buat dokumen terpisah "Telegram Bot Interaction Guide" dengan contoh lengkap.
- [ ] **5.2. Dokumentasi Test Plan & Cases**
  - [ ] Buat dokumen terpisah "Test Plan & Test Cases".
  - [ ] Siapkan sample data untuk pengujian (skenario positif dan negatif).
- [ ] **5.3. Metrik Akurasi AI**
  - [ ] Definisikan dan siapkan pengujian metrik akurasi OCR/AI (min 90%).
  - [ ] Rencanakan proses *human-in-the-loop review*.
- [ ] **5.4. UAT Checklist**
  - [ ] Buat checklist untuk User Acceptance Testing (Admin & Member).
- [ ] **5.5. Definition of Done (DoD)**
  - [ ] Tentukan DoD spesifik untuk setiap task (implementasi, unit/integrasi test, code review, dokumentasi).
- [ ] **5.6. Estimasi Biaya**
  - [ ] Buat dokumen terpisah untuk estimasi biaya operasional bulanan.
