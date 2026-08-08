# Product Requirement Document (PRD)
## Sistem Pencatatan Keuangan Keluarga via Telegram Bot & Web Dashboard

---

## 1. Ringkasan Eksekutif & Tujuan Produk
Aplikasi ini dirancang untuk mengatasi hambatan pencatatan keuangan harian keluarga dengan mengintegrasikan **Telegram Bot** sebagai media input berbasis AI (Teks & Foto Struk) dan **Web Dashboard** sebagai pusat analisis keuangan, pengawasan anggaran (**Sistem Kantong**), serta perencanaan tabungan.

**Persona Pengguna Utama:**
*   **Admin (Kepala Keluarga):** Bertanggung jawab atas pengelolaan keuangan keluarga secara keseluruhan, pengawasan anggaran, dan melihat laporan. Memiliki akses penuh ke dashboard web.
*   **Member (Anggota Keluarga):** Bertanggung jawab atas pencatatan pengeluaran pribadi via bot Telegram, pengawasan kantong pribadi, dan melihat ringkasan pengeluaran. Akses dashboard web terbatas pada data pribadinya.

**Tujuan Produk (MVP):**
*   Memastikan pencatatan transaksi harian yang cepat dan akurat melalui Telegram Bot (teks dan foto struk).
*   Menyediakan visibilitas keuangan keluarga melalui Web Dashboard dengan fitur utama analisis Income vs Expense dan progress Kantong.
*   Membangun fondasi sistem yang solid dan skalabel dengan `soft delete` dan `audit trail` untuk integritas data.

### Metrik Keberhasilan MVP:
*   **Kecepatan Input Transaksi via Bot:** Rata-rata < 7 detik per transaksi.
*   **Akurasi AI Parsing (Nominal, Kategori, Wallet):** >= 90%.
*   **Adopsi Fitur Kantong:** > 60% pengguna aktif menggunakan fitur kantong.
*   **Uptime Sistem:** >= 99.5%.

---

## 2. Arsitektur & Tech Stack Spesifikasi
*   **Language / Runtime:** Node.js (TypeScript)
*   **Fullstack Framework:** Next.js (App Router) — Menangani Web Dashboard UI + Webhook API Endpoint
*   **Database & ORM:** PostgreSQL + Prisma ORM
*   **Telegram Bot Engine:** `grammY` framework (Webhook Mode)
*   **AI Engine:** Google Gemini API (`gemini-1.5-flash` untuk Teks & OCR Struk)
*   **Authentication (Web):** NextAuth.js (Primary: Google Provider, Secondary: Credentials/Email Magic Link)
*   **Deployment Target:** Server VPS (Docker / PM2 + Nginx)
*   **UI Design Standard:** Desain dan komponen visual Frontend Web Dashboard WAJIB mengacu dan menyesuaikan dengan aset/template yang berada di folder `/home/rahmath/Documents/rahmath/app_keuangan/design/`.

---

## 3. Skema Database (Prisma Schema with Soft Delete)

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

model Household {
  id           String        @id @default(uuid())
  name         String
  currency     String        @default("IDR") // Default mata uang
  savingsGoal  Decimal       @default(0)
  createdAt    DateTime      @default(now())
  updatedAt    DateTime      @updatedAt
  deletedAt    DateTime?     // Soft Delete

  users        User[]
  wallets      Wallet[]
  categories   Category[]
  transactions Transaction[]
  groupChatId  BigInt?       @unique // ID Group Telegram untuk notifikasi

  @@unique([name]) // Nama Household harus unik
}

model User {
  id             String        @id @default(uuid())
  householdId    String
  household      Household     @relation(fields: [householdId], references: [id])
  telegramUserId BigInt        @unique // Telegram User ID unik secara global
 // Telegram User ID unik secara global
  name           String
  role           Role          @default(MEMBER)
  createdAt      DateTime      @default(now())
  updatedAt      DateTime      @updatedAt
  deletedAt      DateTime?     // Soft Delete

  pockets        Pocket[]
  @@unique([householdId, telegramUserId]) // Satu Telegram User ID hanya bisa terdaftar sekali per Household
}

model Wallet {
  id           String        @id @default(uuid())
  householdId  String
  household    Household     @relation(fields: [householdId], references: [id])
  name         String        // Contoh: BCA, Cash, Mandiri
  balance      Decimal       @default(0)
  createdAt    DateTime      @default(now())
  updatedAt    DateTime      @updatedAt
  deletedAt    DateTime?     // Soft Delete

  transactions Transaction[]

  @@unique([householdId, name]) // Nama Wallet harus unik per Household
}

model Pocket {
  id           String        @id @default(uuid())
  userId       String
  user         User          @relation(fields: [userId], references: [id])
  name         String        // Contoh: "Kantong Jajan", "Kantong Bensin"
  monthlyLimit Decimal       // Jatah limit bulanan
  // usedAmount   Decimal       @default(0) // Field ini akan menjadi computed, bukan disimpan langsung
  createdAt    DateTime      @default(now())
  updatedAt    DateTime      @updatedAt
  deletedAt    DateTime?     // Soft Delete

  transactions Transaction[]

  @@unique([userId, name]) // Nama Pocket harus unik per User
}

model Category {
  id           String          @id @default(uuid())
  householdId  String
  household    Household       @relation(fields: [householdId], references: [id])
  name         String          // Contoh: Makanan, Transportasi, Gaji
  type         TransactionType // INCOME / EXPENSE
  createdAt    DateTime        @default(now())
  updatedAt    DateTime        @updatedAt
  deletedAt    DateTime?       // Soft Delete

  transactions Transaction[]

  @@unique([householdId, name]) // Nama Category harus unik per Household
}

model Transaction {
  id              String          @id @default(uuid())
  householdId     String
  household       Household       @relation(fields: [householdId], references: [id])
  userId          String
  user            User            @relation(fields: [userId], references: [id])
  walletId        String
  wallet          Wallet          @relation(fields: [walletId], references: [id])
  pocketId        String?
  pocket          Pocket?         @relation(fields: [pocketId], references: [id])
  categoryId      String
  category        Category        @relation(fields: [categoryId], references: [id])
  type            TransactionType // INCOME / EXPENSE
  subType         String?         // Contoh: "Refund", "Gaji Pokok", "Bonus", "Belanja Mingguan"
  amount          Decimal
  description     String?
  rawMessage      String?
  transactionDate DateTime        @default(now())
  createdAt       DateTime        @default(now())
  updatedAt       DateTime        @updatedAt
  deletedAt       DateTime?       // Soft Delete
  status          TransactionStatus @default(COMPLETED) // PENDING_AI_PARSE, COMPLETED, NEEDS_REVIEW
  source          TransactionSource @default(MANUAL)    // MANUAL, TELEGRAM_AI, WEB_DASHBOARD
  receiptImageUrl String?                               // URL gambar struk yang diunggah
  confidenceScore Decimal?                              // Skor kepercayaan hasil parsing AI
}

enum Role {
  ADMIN
  MEMBER
}

enum TransactionType {
  INCOME
  EXPENSE
}

enum TransactionStatus {
  PENDING_AI_PARSE // Sedang menunggu atau diproses AI
  COMPLETED        // Transaksi sudah tercatat dan diverifikasi
  NEEDS_REVIEW     // Membutuhkan review manual (misal: AI gagal parsing)
}

enum TransactionSource {
  MANUAL
  TELEGRAM_AI
  WEB_DASHBOARD
}

```

---

## 4. Modul Utama & Alur Kerja

### 4.1 Modul Telegram Bot (Interaction Layer)
**Alur Kerja Utama: Pencatatan Transaksi via Bot (Teks/Foto Struk)**

1.  **Input Pengguna (Teks/Foto Struk):**
    *   User mengirimkan pesan teks bebas (e.g., "beli kopi 25rb BNI kantong jajan") atau foto struk belanja.
    *   **User Story:** "Sebagai Anggota Keluarga (Member), saya ingin bisa mencatat pengeluaran saya dengan cepat melalui pesan teks di Telegram."
    *   **User Story:** "Sebagai Anggota Keluarga (Member), saya ingin bisa mencatat pengeluaran saya dengan mengirimkan foto struk di Telegram."
    *   **Acceptance Criteria (Teks):**
        *   Sistem berhasil mengekstrak nominal, kategori, wallet, dan pocket dengan akurasi >= 90%.
        *   Jika satu atau lebih informasi tidak terdeteksi, bot akan meminta klarifikasi.
    *   **Acceptance Criteria (Foto Struk):**
        *   Sistem berhasil melakukan OCR dan mengekstrak nominal total dari struk dengan akurasi >= 90%.
        *   Jika kategori/wallet/pocket tidak terdeteksi dari OCR atau metadata, bot akan meminta klarifikasi.
        *   Gambar struk diunggah ke penyimpanan cloud dan URL-nya disimpan di `receiptImageUrl`.

2.  **Gemini AI Parsing & State Clarification:**
    *   Bot menggunakan Gemini AI untuk mengekstrak `amount`, `category`, `wallet`, `pocket`, dan `description` dari input (teks/OCR struk).
    *   Jika AI tidak dapat mengidentifikasi salah satu dari `wallet` atau `pocket` (misal: karena user punya lebih dari satu wallet), bot akan mengirimkan *Inline Keyboard* dengan daftar pilihan yang relevan untuk user pilih.
    *   **User Story:** "Sebagai Anggota Keluarga (Member), saya ingin bot membantu saya memilih kategori/wallet/pocket jika tidak jelas dari input awal."
    *   **Acceptance Criteria:**
        *   Bot menampilkan maksimal 5 opsi pilihan *inline keyboard* jika ada ambiguitas.
        *   Pilihan yang ditampilkan harus relevan dengan `householdId` dan `userId` user.

3.  **Feedback & Status Kantong:**
    *   Setelah transaksi tersimpan ke database, bot membalas dengan ringkasan transaksi (nominal, kategori, wallet, pocket) dan **sisa jatah di Kantong user tersebut** untuk periode budgeting berjalan.
    *   **User Story:** "Sebagai Anggota Keluarga (Member), saya ingin segera tahu ringkasan transaksi dan sisa budget kantong setelah mencatat pengeluaran."
    *   **Acceptance Criteria:**
        *   Respon bot harus muncul dalam < 1 detik setelah konfirmasi akhir transaksi.
        *   Ringkasan mencakup `nominal`, `kategori`, `wallet`, `pocket` (jika ada), dan `sisa jatah kantong`.

**Alur Kerja Tambahan: Grup Telegram Keluarga (Broadcast & Report)**

1.  **Rekap Pengeluaran:** Bot mengirimkan rekap pengeluaran mingguan/bulanan ke grup Telegram keluarga.
2.  **Alert Over-budget:** Bot mengirimkan pengingat jika ada anggota keluarga yang pengeluarannya melebihi batas Kantong (disesuaikan dengan peran ADMIN).
3.  **Apresiasi Hemat:** Pesan ucapan selamat bagi anggota yang berhasil menahan pengeluaran di bawah target bulanan.

### 4.2 Modul Web Dashboard (Analytical Layer)
*   **Overview Analytics:**
    *   Grafik *Income vs Expense* bulanan/tahunan.
    *   Kategori Pengeluaran Terbanyak (*Donut Chart*).
    *   **User Story (Admin):** "Sebagai Admin, saya ingin melihat gambaran umum keuangan keluarga secara grafis agar mudah memahami pola pengeluaran."
*   **Pocket Budget Tracker:**
    *   *Progress bar* real-time batas penggunaan Kantong per anggota keluarga, dengan indikator visual (warna) jika mendekati/melebihi limit.
    *   **User Story (Admin/Member):** "Sebagai Admin/Member, saya ingin melacak penggunaan kantong saya secara real-time agar tidak melebihi batas anggaran."
*   **Savings Goal Progress:** Pencapaian target tabungan keluarga.
*   **Trash & Restore (Soft Delete Management):**
    *   Halaman khusus bagi ADMIN untuk melihat dan mengembalikan transaksi yang ter-soft delete.
    *   **User Story (Admin):** "Sebagai Admin, saya ingin dapat melihat dan mengembalikan data transaksi yang terhapus secara tidak sengaja."
*   **AI Financial Tips:** Rekomendasi cara penghematan otomatis berdasarkan tren transaksi bulan sebelumnya (Fitur Fase Lanjut, bukan MVP).

### UI Design Standard & Reference:
Desain dan komponen visual Frontend Web Dashboard WAJIB mengacu dan menyesuaikan dengan aset/template yang berada di folder `/home/rahmath/Documents/rahmath/app_keuangan/design/`.

---

## 5. Tahapan Pengembangan (Roadmap)
*   **Fase 1 (Infrastruktur Dasar):**
    *   Setup Infrastructure, PostgreSQL, & Prisma Schema (termasuk Soft Delete, Timestamps, dan skema yang telah diperluas).
    *   Implementasi mekanisme otentikasi NextAuth.js (Google Provider).
*   **Fase 2 (Telegram Bot MVP):**
    *   Integrasi Gemini API & Telegram Bot 1-on-1 Conversation Flow (`grammY`) untuk pencatatan transaksi teks.
    *   Implementasi *State Clarification* dengan *Inline Keyboard*.
    *   Implementasi `usedAmount` sebagai *computed field* di sisi aplikasi/database view.
    *   Pengujian akurasi AI parsing.
*   **Fase 3 (Telegram Bot Lanjutan & Notifikasi):**
    *   Pencatatan transaksi via foto struk (OCR).
    *   Implementasi broadcast rekap pengeluaran mingguan/bulanan di Grup Telegram.
    *   Implementasi notifikasi *Alert Over-budget* dan *Apresiasi Hemat*.
    *   Setup Monthly Cron Jobs.
*   **Fase 4 (Web Dashboard MVP):**
    *   Web Dashboard UI (Overview Analytics: Grafik Income vs Expense, Kategori Terbanyak).
    *   Pocket Budget Tracker (Progress bar real-time).
    *   Trash/Restore Feature untuk transaksi.
    *   Otorisasi berbasis peran untuk akses dashboard.
*   **Fase 5 (Deployment & Non-Functional):**
    *   VPS Deployment (Docker, PM2, Nginx, SSL).
    *   Implementasi logging, monitoring, dan strategi backup.
    *   Pengujian performa dan keamanan.
*   **Fase 6 (Fitur Lanjutan):**
    *   AI Financial Tips.
    *   Fitur Transfer Antar Wallet.
    *   Transaksi Berulang.
    *   Fitur Split Bill.
    *   Penanganan Refund, dll.

---

## 6. Detail & Keputusan Implementasi
### 6.1 Aspek Fungsional & Pengguna (Keputusan Final)
*   **Persona Pengguna & Peran:** (Sudah dijelaskan di Bagian 1)
*   **User Stories & Alur Pengguna (User Flows):** (Sudah dijelaskan di Bagian 4.1 dan 4.2)
*   **Kriteria Penerimaan (Acceptance Criteria):** (Sudah dijelaskan di Bagian 4.1)
*   **Prioritas Fitur & MVP (Minimum Viable Product):** (Sudah dijelaskan di Bagian 1 dan 5)
*   **Definisi "Sukses" per Modul:** (Sudah dijelaskan di Bagian 1)
*   **Penanganan Edge Cases & Aturan Domain:**
    *   **Refund:** Ditetapkan sebagai transaksi `INCOME` dengan kategori khusus "Refund" (type INCOME), atau mengurangi `EXPENSE` asli jika dalam periode yang sama. Default: `INCOME`.
    *   **Saldo Minus:** Wallet tidak dapat memiliki saldo negatif. Sistem akan menolak transaksi jika `balance` tidak mencukupi, kecuali untuk `transactionType: INCOME`.
    *   **Kategori Lintas Tipe:** Setiap `Category` hanya dapat memiliki satu `type` (`INCOME` atau `EXPENSE`). Jika perlu, buat dua kategori terpisah (misal: "Gaji (INCOME)", "Gaji (EXPENSE - untuk potong gaji)").
    *   **Perubahan Limit Kantong Tengah Bulan:** Perubahan `monthlyLimit` akan berlaku efektif mulai periode budgeting bulan berikutnya. `usedAmount` saat ini tidak akan terpengaruh.
    *   **User Keluar dari Household:** Data `User` akan di-soft delete. Transaksi dan kantong yang terkait dengan user tersebut akan tetap ada untuk `audit trail`, namun tidak dapat diakses atau diubah oleh user yang sudah keluar. Data tersebut bisa di-restore oleh ADMIN.
    *   **Restore Data yang Bentrok:** Jika mencoba mengembalikan data yang ter-soft delete dan terdapat bentrok (misal: `name` wallet yang sama di `householdId` yang sama), sistem akan menolak `restore` dan meminta ADMIN untuk melakukan resolusi manual (misal: mengganti nama wallet).

### 6.2 Arsitektur & Teknis Lanjutan (Keputusan Final)
*   **Detail Mekanisme Otentikasi & Otorisasi:**
    *   **NextAuth.js:** Menggunakan Google Provider sebagai metode otentikasi utama untuk kemudahan pengguna. Opsi Credentials (Email/Password) akan ditambahkan di fase lanjutan jika diperlukan.
    *   **Otorisasi Berbasis Peran:**
        *   **ADMIN:** Dapat membuat/mengelola `Household`, mengundang/menghapus `MEMBER`, melihat semua `Transaction`, `Wallet`, `Pocket` di `Household`, melakukan `soft delete`/`restore`.
        *   **MEMBER:** Hanya dapat melihat `Transaction`, `Wallet`, `Pocket` miliknya sendiri di `Household` tersebut. Dapat mencatat transaksi.
*   **Alur Bisnis yang Lebih Lengkap (Keputusan Final):**
    *   **Edit/Hapus Transaksi:**
        *   **Edit:** Transaksi dapat diedit dalam waktu 24 jam setelah dibuat. Setelah itu, hanya ADMIN yang dapat mengedit.
        *   **Hapus:** Transaksi akan di-soft delete. Hanya ADMIN yang memiliki akses ke halaman `Trash & Restore`.
    *   **Transfer Antar Wallet:** Fitur ini tidak termasuk dalam MVP. Akan dipertimbangkan di Fase 6.
    *   **Transaksi Berulang (Recurring Transactions):** Fitur ini tidak termasuk dalam MVP. Akan dipertimbangkan di Fase 6.
    *   **Split Bill:** Fitur ini tidak termasuk dalam MVP. Akan dipertimbangkan di Fase 6.
    *   **Koreksi Hasil OCR/AI:** Setelah bot membalas ringkasan transaksi, user dapat membalas dengan "/edit" untuk memicu mode koreksi manual via serangkaian pertanyaan bot.
    *   **Fallback Mekanisme Saat AI Gagal:** Jika Gemini AI gagal mengekstrak data (misal: `confidenceScore` rendah atau respon error dari API), bot akan secara otomatis meminta user untuk menginput data secara manual melalui serangkaian pertanyaan terstruktur.
    *   **Penanganan Konflik Input (Concurrency):** Sistem akan menggunakan mekanisme `queue` untuk memproses input transaksi secara sequential dari satu user untuk menghindari konflik. Untuk transaksi dari user berbeda, akan diproses paralel namun dengan `optimistic locking` pada update saldo wallet/pocket.
*   **Skema Database Lebih Matang (Revisi Final):**
    *   Field `currency`, `status`, `source`, `receiptImageUrl`, `confidenceScore`, `groupChatId` telah ditambahkan.
    *   `Pocket.usedAmount` akan dihitung `realtime` dari total `amount` transaksi `EXPENSE` dalam `budgetPeriod` berjalan yang terhubung ke `pocketId` tersebut.

### 6.3 Non-Functional Requirements (Keputusan Final)
*   **Keamanan:**
    *   Menggunakan TLS untuk semua komunikasi.
    *   Sensitif data (token API, kredensial DB) disimpan di `environment variables`.
    *   Penerapan sanitasi input untuk mencegah SQL Injection/XSS.
*   **Strategi Backup & Pemulihan Data:** Backup database harian otomatis ke S3. Prosedur pemulihan akan didokumentasikan dan diuji setiap bulan.
*   **Rate Limiting:** Menerapkan *rate limiting* pada Telegram Webhook dan panggilan Gemini API untuk mencegah penyalahgunaan dan mematuhi batasan penyedia.
*   **Performa:** Target respons bot < 1 detik, load dashboard < 2 detik untuk data 6 bulan.
*   **Observability:** Menggunakan Sentry untuk error tracking, Prometheus/Grafana untuk monitoring metrik, dan ELK Stack untuk agregasi log.
*   **Retry & Idempotency:** Webhook akan memiliki *retry mechanism* dengan *exponential backoff*. Proses transaksi akan didesain *idempotent* menggunakan `transactionId` unik.
*   **SLA (Service Level Agreement):** Uptime >= 99.5% per bulan.
*   **Estimasi Biaya:** Akan dibuat dokumen terpisah untuk estimasi biaya bulanan API (Gemini), VPS, dan storage.

### 6.4 Pengalaman Pengguna (UX) & Validasi (Keputusan Final)
*   **Definisi UX yang Jelas:**
    *   **Contoh Command Bot & Respon:** Akan dibuat dokumen terpisah "Telegram Bot Interaction Guide" dengan contoh lengkap.
    *   **Alur Konfirmasi Transaksi:** Setelah parsing, bot akan menampilkan ringkasan transaksi dan meminta user konfirmasi dengan tombol *inline keyboard* "Ya / Tidak".
    *   **Pesan Error yang Jelas:** Pesan error akan informatif, mengarahkan user ke solusi, dan menghindari jargon teknis.
    *   **State Kosong/Loading di Dashboard:** Desain akan menyertakan ilustrasi/pesan yang ramah untuk keadaan tanpa data, dan *skeleton loader* untuk loading state.
    *   **Notifikasi yang Bisa Diatur Pengguna:** Pengguna dapat mengaktifkan/menonaktifkan notifikasi rekap mingguan/bulanan melalui perintah bot (e.g., "/settings").
*   **Kriteria QA & Validasi:**
    *   **Test Scenarios & Test Cases:** Akan dibuat dokumen terpisah "Test Plan & Test Cases".
    *   **Sample Data untuk Pengujian:** Akan disiapkan set data uji yang representatif.
    *   **Metrik Akurasi OCR/AI yang Terukur:** Minimum 90% akurasi pada data uji yang telah ditentukan. Akan ada proses *human-in-the-loop review* untuk transaksi dengan `confidenceScore` rendah.
    *   **UAT (User Acceptance Testing) Checklist:** Akan dibuat checklist untuk pengujian oleh persona ADMIN dan MEMBER.
    *   **Definisi "Done" yang Jelas per Fase:** Setiap item dalam roadmap akan memiliki "Definition of Done" spesifik yang meliputi: implementasi, pengujian unit/integrasi, review kode, dan dokumentasi.
