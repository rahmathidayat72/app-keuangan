"use client";

import { signIn } from "next-auth/react";
import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Cookies from 'js-cookie';

const LoginForm = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [registerRole, setRegisterRole] = useState<"ADMIN" | "MEMBER">("ADMIN");
  const [inviteCode, setInviteCode] = useState("");
  const [householdName, setHouseholdName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);

  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";

  React.useEffect(() => {
    const authError = Cookies.get('auth_error');
    if (authError) {
      if (authError.includes("KODE_INVALID_GOOGLE")) {
        setErrorMsg("Kode undangan keluarga tidak ditemukan! Pastikan kode yang dimasukkan benar.");
      } else if (authError.includes("AccessDenied")) {
        setErrorMsg("Akses ditolak. Silakan coba lagi.");
      } else {
        setErrorMsg("Gagal masuk dengan Google. Silakan coba lagi.");
      }
      Cookies.remove('auth_error');
    }
    const urlError = searchParams.get("error");
    if (urlError) {
      if (urlError.includes("AccessDenied")) {
        setErrorMsg("Akses ditolak. Silakan coba lagi.");
      } else if (urlError.includes("OAuthCallback") || urlError.includes("Configuration")) {
        setErrorMsg("Gagal masuk dengan Google. Periksa konfigurasi Google OAuth (Client Secret & Authorized Redirect URI) di file .env dan Google Cloud Console.");
      } else if (urlError.includes("OAuthSignin") || urlError.includes("OAuthAccountNotLinked")) {
        setErrorMsg("Gagal masuk dengan Google. Akun Google Anda tidak dapat diproses.");
      }
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg(null);

    if (isRegisterMode && registerRole === "MEMBER" && !inviteCode.trim()) {
      setErrorMsg("Kode undangan keluarga wajib diisi untuk mendaftar sebagai Member / Anggota Keluarga!");
      setIsLoading(false);
      return;
    }

    try {
      const payload = isRegisterMode
        ? {
            email,
            password,
            isRegister: "true",
            name: name.trim(),
            registerRole,
            inviteCode: registerRole === "MEMBER" ? inviteCode.trim() : undefined,
            householdName: registerRole === "ADMIN" ? householdName.trim() : undefined,
            redirect: false,
          }
        : {
            email,
            password,
            isRegister: "false",
            redirect: false,
          };

      const res = await signIn("credentials", payload);

      if (res?.error) {
        if (res.error.includes("EMAIL_EXISTS")) {
          setErrorMsg("Email ini sudah terdaftar! Silakan langsung masuk ke akun Anda atau gunakan email lain.");
        } else if (res.error.includes("KODE_INVALID")) {
          setErrorMsg("Kode undangan keluarga tidak ditemukan! Pastikan kode yang dimasukkan benar.");
        } else if (res.error.includes("KODE_REQUIRED")) {
          setErrorMsg("Kode undangan keluarga wajib diisi untuk mendaftar sebagai Anggota Keluarga (Member).");
        } else if (res.error.includes("EMAIL_NOT_FOUND")) {
          setErrorMsg("Email ini belum terdaftar. Silakan buat akun baru terlebih dahulu.");
        } else if (res.error.includes("GOOGLE_ACCOUNT")) {
          setErrorMsg("Akun ini terdaftar via Google. Silakan masuk menggunakan Google.");
        } else if (res.error.includes("INVALID_PASSWORD")) {
          setErrorMsg("Kata sandi yang Anda masukkan salah.");
        } else if (res.error.includes("Email dan password wajib diisi")) {
          setErrorMsg("Email dan password wajib diisi.");
        } else if (res.error.includes("Invalid credentials")) { // Fallback generic
          setErrorMsg("Email atau password salah.");
        } else {
          setErrorMsg("Gagal masuk. Periksa kembali data Anda. Detail: " + res.error);
        }
        setIsLoading(false);
      } else if (res?.ok) {
        window.location.href = callbackUrl;
      }
    } catch (error) {
      setErrorMsg("Terjadi kesalahan sistem. Silakan coba lagi. Detail: " + (error as Error).message);
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
    // Bersihkan cookie sebelumnya
    Cookies.remove('pending_invite_code');
    Cookies.remove('pending_register_role');
    Cookies.remove('pending_household_name');

    if (isRegisterMode && registerRole === "MEMBER") {
      if (!inviteCode.trim()) {
        setErrorMsg("Kode undangan keluarga wajib diisi sebelum melanjutkan dengan Google!");
        setIsLoading(false);
        return;
      }
      // Simpan ke cookie untuk dibaca di backend
      Cookies.set('pending_invite_code', inviteCode.trim(), { expires: 5/1440 }); // 5 menit
      Cookies.set('pending_register_role', 'MEMBER', { expires: 5/1440 });
    } else if (isRegisterMode && registerRole === "ADMIN") {
      Cookies.set('pending_register_role', 'ADMIN', { expires: 5/1440 });
      if (householdName.trim()) {
        Cookies.set('pending_household_name', householdName.trim(), { expires: 5/1440 });
      }
    }
    
    await signIn("google", { callbackUrl }); // callbackUrl tidak perlu parameter lagi
    } catch (error) {
      setErrorMsg("Gagal melakukan autentikasi dengan Google. Detail: " + (error as Error).message);
      setIsLoading(false);
    }
  };

  return (
    <div className="nex-login-shell">
      <div className="nex-login-bg">
        <div className="nex-login-orb nex-login-orb-1"></div>
        <div className="nex-login-orb nex-login-orb-2"></div>
        <div className="nex-login-orb nex-login-orb-3"></div>
        <div className="nex-login-grid"></div>
      </div>

      <div className="nex-login-wrap">
        <div className="nex-login-left">
          <div className="nex-login-brand">
            <div className="nex-login-logo-mark">
              <i className="fas fa-coins"></i>
            </div>
            <div>
              <span className="nex-login-logo-name">Nexmart</span>
              <span className="nex-login-logo-sub">Finance</span>
            </div>
          </div>

          <div className="nex-login-hero">
            <div className="nex-login-hero-badge">
              <span className="nex-login-hero-dot"></span>
              Platform Keuangan Keluarga
            </div>
            <h1 className="nex-login-hero-title">
              Kelola Keuangan<br />
              <span className="nex-login-hero-accent">Keluarga Anda</span>
            </h1>
            <p className="nex-login-hero-desc">
              Pantau pemasukan, pengeluaran, tabungan, dan anggaran keluarga dalam satu dasbor yang cerdas dan intuitif.
            </p>
          </div>

          <div className="nex-login-features">
            {[
              { icon: "fa-chart-pie", label: "Analitik Real-time" },
              { icon: "fa-wallet", label: "Pocket Budget" },
              { icon: "fa-piggy-bank", label: "Goals Tabungan" },
              { icon: "fa-shield-halved", label: "Data Aman & Privat" },
            ].map((f, i) => (
              <div key={f.label} className="nex-login-feature-pill" style={{ animationDelay: `${0.6 + i * 0.1}s` }}>
                <i className={`fas ${f.icon}`}></i>
                <span>{f.label}</span>
              </div>
            ))}
          </div>

          <div className="nex-login-stats-card">
            <div className="nex-login-stat">
              <span className="nex-login-stat-value">Rp 24,5Jt</span>
              <span className="nex-login-stat-label">Total Tabungan</span>
            </div>
            <div className="nex-login-stat-divider"></div>
            <div className="nex-login-stat">
              <span className="nex-login-stat-value" style={{ color: "#2cb877" }}>+12.5%</span>
              <span className="nex-login-stat-label">vs Bulan Lalu</span>
            </div>
            <div className="nex-login-stat-divider"></div>
            <div className="nex-login-stat">
              <span className="nex-login-stat-value" style={{ color: "#ed8e00" }}>4</span>
              <span className="nex-login-stat-label">Kantong Aktif</span>
            </div>
          </div>
        </div>

        <div className="nex-login-right">
          <div className="nex-login-form-card">
            <div className="nex-login-form-header">
              <div className="nex-login-form-icon">
                <i className="fas fa-fingerprint"></i>
              </div>
              <h2 className="nex-login-form-title">
                {isRegisterMode ? "Buat Akun Baru" : "Masuk ke Akun"}
              </h2>
              <p className="nex-login-form-subtitle">
                {isRegisterMode
                  ? "Daftar sebagai Admin (Buat Keluarga) atau Member (Gabung Keluarga)"
                  : "Selamat datang kembali! Masuk untuk melanjutkan."}
              </p>
            </div>

            {errorMsg && (
              <div className="p-3 mb-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                <i className="fas fa-exclamation-circle text-red-500"></i>
                <span>{errorMsg}</span>
              </div>
            )}

            <button type="button" onClick={handleGoogleSignIn} disabled={isLoading} className="nex-login-social-btn">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              <span>Lanjutkan dengan Google</span>
            </button>

            <div className="nex-login-divider">
              <span>atau {isRegisterMode ? "daftar" : "masuk"} dengan email</span>
            </div>

            <form onSubmit={handleSubmit} className="nex-login-form">
              {isRegisterMode && (
                <div className="grid grid-cols-2 gap-2 mb-4 p-1 bg-gray-100/70 rounded-xl border border-gray-200">
                  <button
                    type="button"
                    onClick={() => setRegisterRole("ADMIN")}
                    className={`py-2 px-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                      registerRole === "ADMIN" ? "bg-white text-[var(--theme-color)] shadow-sm" : "text-gray-500 hover:text-gray-700"
                    }`}
                  >
                    <i className="fas fa-crown text-[10px]"></i>
                    <span>Kepala Keluarga</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegisterRole("MEMBER")}
                    className={`py-2 px-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                      registerRole === "MEMBER" ? "bg-white text-[var(--theme-color)] shadow-sm" : "text-gray-500 hover:text-gray-700"
                    }`}
                  >
                    <i className="fas fa-users text-[10px]"></i>
                    <span>Anggota (Member)</span>
                  </button>
                </div>
              )}

              {isRegisterMode && registerRole === "ADMIN" && (
                <div className={`nex-login-field ${focused === "householdName" || householdName ? "focused" : ""}`}>
                  <label htmlFor="login-household" className="nex-login-label">
                    <i className="fas fa-home"></i> Nama Keluarga
                  </label>
                  <div className="nex-login-input-wrap">
                    <input
                      id="login-household"
                      type="text"
                      value={householdName}
                      onChange={(e) => setHouseholdName(e.target.value)}
                      onFocus={() => setFocused("householdName")}
                      onBlur={() => setFocused(null)}
                      placeholder="Contoh: Keluarga Pratama"
                      required
                      className="nex-login-input"
                    />
                  </div>
                </div>
              )}

              {isRegisterMode && registerRole === "MEMBER" && (
                <div className={`nex-login-field ${focused === "inviteCode" || inviteCode ? "focused" : ""}`}>
                  <label htmlFor="login-invite" className="nex-login-label">
                    <i className="fas fa-key"></i> Kode Undangan Keluarga
                  </label>
                  <div className="nex-login-input-wrap">
                    <input
                      id="login-invite"
                      type="text"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                      onFocus={() => setFocused("inviteCode")}
                      onBlur={() => setFocused(null)}
                      placeholder="Contoh: KH-8921A"
                      required
                      className="nex-login-input uppercase tracking-wider"
                    />
                  </div>
                </div>
              )}

              {isRegisterMode && (
                <div className={`nex-login-field ${focused === "name" || name ? "focused" : ""}`}>
                  <label htmlFor="login-name" className="nex-login-label">
                    <i className="fas fa-user"></i> Nama Lengkap
                  </label>
                  <div className="nex-login-input-wrap">
                    <input
                      id="login-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      onFocus={() => setFocused("name")}
                      onBlur={() => setFocused(null)}
                      placeholder="Nama Anda"
                      required
                      className="nex-login-input"
                    />
                  </div>
                </div>
              )}

              <div className={`nex-login-field ${focused === "email" || email ? "focused" : ""}`}>
                <label htmlFor="login-email" className="nex-login-label">
                  <i className="fas fa-envelope"></i> Alamat Email
                </label>
                <div className="nex-login-input-wrap">
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onFocus={() => setFocused("email")}
                    onBlur={() => setFocused(null)}
                    placeholder="nama@email.com"
                    required
                    autoComplete="email"
                    className="nex-login-input"
                  />
                </div>
              </div>

              <div className={`nex-login-field ${focused === "password" || password ? "focused" : ""}`}>
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="nex-login-label">
                    <i className="fas fa-lock"></i> Kata Sandi
                  </label>
                  {!isRegisterMode && <a href="#" className="nex-login-forgot">Lupa sandi?</a>}
                </div>
                <div className="nex-login-input-wrap" style={{ position: "relative" }}>
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onFocus={() => setFocused("password")}
                    onBlur={() => setFocused(null)}
                    placeholder="Min. 8 karakter"
                    required
                    autoComplete={isRegisterMode ? "new-password" : "current-password"}
                    className="nex-login-input"
                    style={{ paddingRight: "44px" }}
                  />
                  <button type="button" className="nex-login-eye-btn" onClick={() => setShowPassword(!showPassword)} tabIndex={-1}>
                    <i className={`fas ${showPassword ? "fa-eye-slash" : "fa-eye"}`}></i>
                  </button>
                </div>
              </div>

              {!isRegisterMode && (
                <label className="nex-login-remember">
                  <input type="checkbox" className="nex-login-checkbox" />
                  <span className="nex-login-checkmark"></span>
                  <span>Ingat saya selama 30 hari</span>
                </label>
              )}

              <button type="submit" className={`nex-login-submit ${isLoading ? "loading" : ""}`} disabled={isLoading}>
                {isLoading ? (
                  <>
                    <span className="nex-login-spinner"></span>
                    Memproses...
                  </>
                ) : (
                  <>
                    <span>{isRegisterMode ? "Daftar Sekarang" : "Masuk Sekarang"}</span>
                    <i className="fas fa-arrow-right"></i>
                  </>
                )}
              </button>
            </form>

            <p className="nex-login-register">
              {isRegisterMode ? "Sudah punya akun?" : "Belum punya akun?"}{" "}
              <button
                type="button"
                onClick={() => {
                  setIsRegisterMode(!isRegisterMode);
                  setErrorMsg(null);
                }}
                className="nex-login-register-link underline bg-transparent border-0 cursor-pointer"
              >
                {isRegisterMode ? "Masuk" : "Daftar Gratis"}
              </button>
            </p>

            <div className="nex-login-trust">
              <span><i className="fas fa-shield-halved"></i> SSL Terenkripsi</span>
              <span><i className="fas fa-lock"></i> Data Privat</span>
              <span><i className="fas fa-star"></i> 4.9 Rating</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#060c1a] text-white">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
            <span className="text-sm font-semibold">Memuat halaman masuk...</span>
          </div>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
