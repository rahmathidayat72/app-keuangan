import "dotenv/config";

const BASE = "http://localhost:3000";
const EMAIL = process.env.TEST_ADMIN_EMAIL || "udin@mil.com";
const PASSWORD = process.env.TEST_ADMIN_PASSWORD || "udin12345";

class CookieJar {
  private map = new Map<string, string>();
  setCookie(header: string | undefined) {
    if (!header) return;
    header.split(/,(?=\s*[^;,=\s]+=[^;,=\s]+)/).forEach((chunk) => {
      const [pair] = chunk.split(";");
      const [name, ...rest] = pair.split("=");
      if (name && rest.length) this.map.set(name.trim(), rest.join("=").trim());
    });
  }
  get header() {
    return Array.from(this.map.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }
}

async function login(jar: CookieJar) {
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`, { headers: { cookie: jar.header } });
  const { csrfToken } = await csrfRes.json();
  jar.setCookie(csrfRes.headers.get("set-cookie") ?? undefined);

  const body = new URLSearchParams({
    csrfToken,
    email: EMAIL,
    password: PASSWORD,
    isRegister: "false",
    redirect: "false",
  });
  const res = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      cookie: jar.header,
    },
    body,
    redirect: "manual",
  });
  jar.setCookie(res.headers.get("set-cookie") ?? undefined);
  return res;
}

async function api(jar: CookieJar, path: string, options: RequestInit = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      cookie: jar.header,
      ...(options.headers || {}),
    },
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

function logResult(name: string, pass: boolean, detail: string) {
  console.log(`${pass ? "PASS" : "FAIL"} | ${name} | ${detail}`);
}

async function main() {
  const jar = new CookieJar();
  const loginRes = await login(jar);
  if (loginRes.status !== 302) {
    console.error("Gagal login untuk testing. Pastikan dev server berjalan di port 3000 dan akun admin valid.");
    return;
  }
  console.log("Login admin berhasil (session cookie didapat).");

  // Siapkan data test: wallet dengan saldo kecil & kategori EXPENSE
  const suffix = Date.now().toString(36);
  const walletRes = await api(jar, "/api/wallets", {
    method: "POST",
    body: JSON.stringify({ name: `Test Wallet ${suffix}`, balance: 10000 }),
  });
  const wallet = walletRes.json?.id ? walletRes.json : walletRes.json?.data;
  const walletId = walletRes.json?.id ?? walletRes.json?.data?.id;
  console.log("Create wallet status:", walletRes.status, "id:", walletId);

  const catRes = await api(jar, "/api/categories", {
    method: "POST",
    body: JSON.stringify({ name: `Test Cat ${suffix}`, type: "EXPENSE" }),
  });
  const categoryId = catRes.json?.id ?? catRes.json?.data?.id;
  console.log("Create category status:", catRes.status, "id:", categoryId);

  if (!walletId || !categoryId) {
    console.error("Gagal membuat data test (cek struktur API wallet/category).");
    return;
  }

  // 1. Saldo minus: EXPENSE 50000 > saldo 10000 -> harus ditolak 400
  const expRes = await api(jar, "/api/transactions", {
    method: "POST",
    body: JSON.stringify({
      walletId,
      categoryId,
      amount: 50000,
      type: "EXPENSE",
      description: "uji saldo minus",
    }),
  });
  logResult(
    "Saldo Minus ditolak (EXPENSE > balance)",
    expRes.status === 400 && JSON.stringify(expRes.json).includes("SALDO_INSUFFICIENT"),
    `status=${expRes.status} msg=${expRes.json?.message ?? JSON.stringify(expRes.json)}`
  );

  // 2. Refund otomatis menjadi INCOME & menambah saldo
  const refundRes = await api(jar, "/api/transactions", {
    method: "POST",
    body: JSON.stringify({
      walletId,
      categoryId,
      amount: 3000,
      type: "EXPENSE", // sengaja EXPENSE, harus dipaksa INCOME oleh subType REFUND
      subType: "REFUND",
      description: "uji refund",
    }),
  });
  const refundTx = refundRes.json?.id ? refundRes.json : refundRes.json?.data;
  logResult(
    "Refund diproses sebagai INCOME",
    (refundRes.status === 201 || refundRes.status === 200) && refundTx?.type === "INCOME",
    `status=${refundRes.status} type=${refundTx?.type}`
  );

  // 3. Restore normal: soft-delete wallet lalu restore -> berhasil (200)
  //    Catatan: skenario bentrok nama TIDAK dapat dipicu lewat alur normal karena constraint
  //    `@@unique([householdId, name])` mencegah wallet bernama sama dibuat. Cabang RESTORE_CONFLICT
  //    di endpoint bersifat defensif (diverifikasi benar secara logika di kode).
  const walletDel = await api(jar, `/api/wallets/${walletId}`, { method: "DELETE" });
  const restoreRes = await api(jar, "/api/households/trash/restore", {
    method: "POST",
    body: JSON.stringify({ type: "wallet", id: walletId }),
  });
  logResult(
    "Restore wallet berhasil (non-bentrok)",
    restoreRes.status === 200 && restoreRes.json?.data?.deletedAt === null,
    `status=${restoreRes.status} msg=${restoreRes.json?.message ?? JSON.stringify(restoreRes.json)}`
  );

  // 4. Cleanup data test
  if (refundTx?.id) await api(jar, `/api/transactions/${refundTx.id}`, { method: "DELETE" });
  await api(jar, `/api/wallets/${walletId}`, { method: "DELETE" });
  await api(jar, `/api/categories/${categoryId}`, { method: "DELETE" });
  console.log("Cleanup selesai.");
}

main().catch((e) => {
  console.error("Test script error:", e);
});
