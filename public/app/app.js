/* =====================================================
   JB RADIO — REAL API CLIENT (Publik, Penyiar & Admin)
   Terhubung langsung ke Backend Node.js + MySQL
   ===================================================== */

const STREAM_URL = "https://live.jbradio.jogjabelajar.org/stream";
const DEFAULT_CLOUD_API = window.location.hostname.endsWith("github.io")
  ? "https://radio-node-self.vercel.app"
  : window.location.origin;
const STORAGE_KEYS = {
  apiBase: "jbradio_api_base_url",
  session: "jbradio_user_session",
  savedAccounts: "jbradio_saved_accounts",
};

const DAY_MAP = { MINGGU: 0, SENIN: 1, SELASA: 2, RABU: 3, KAMIS: 4, JUMAT: 5, SABTU: 6 };
const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

function resolveInitialApiBase() {
  const params = new URLSearchParams(window.location.search);
  const queryApi = params.get("api");
  if (queryApi && /^https?:\/\//i.test(queryApi.trim())) {
    const clean = queryApi.trim().replace(/\/+$/, "");
    try {
      localStorage.setItem(STORAGE_KEYS.apiBase, clean);
    } catch {}
    return clean;
  }

  try {
    const saved = localStorage.getItem(STORAGE_KEYS.apiBase);
    if (saved && /^https?:\/\//i.test(saved) && !/github\.io/i.test(saved)) {
      return saved.replace(/\/+$/, "");
    }
  } catch {}

  const host = window.location.hostname;
  const isLocal =
    host === "localhost" ||
    host === "127.0.0.1" ||
    host.endsWith(".test") ||
    host.endsWith(".local") ||
    /^192\.168\./.test(host) ||
    /^10\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host);

  if (isLocal) {
    return `http://${host}:3000`;
  }

  return DEFAULT_CLOUD_API;
}

let API_URL = resolveInitialApiBase();

function getLocalDateStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isScheduledForDay(jadwalHari, now = new Date()) {
  if (!jadwalHari) return true;
  const norm = String(jadwalHari).trim().toUpperCase();
  if (!norm || norm.includes("SETIAP HARI")) return true;
  const today = now.getDay();
  if (norm.includes("-")) {
    const [startRaw, endRaw] = norm.split("-").map((s) => s.trim());
    const start = DAY_MAP[startRaw];
    const end = DAY_MAP[endRaw];
    if (start !== undefined && end !== undefined) {
      return start <= end ? today >= start && today <= end : today >= start || today <= end;
    }
  }
  return DAY_MAP[norm] === today;
}

function isCurrentlyOnAir(waktuStr, jadwalHari, now = new Date()) {
  if (!isScheduledForDay(jadwalHari, now)) return false;
  if (!waktuStr || !waktuStr.includes("-")) return false;
  const [startStr, endStr] = waktuStr.split("-").map((s) => s.trim().replace(/\./g, ":"));
  const [sh, sm] = startStr.split(":");
  const [eh, em] = endStr.split(":");
  const startDec = parseInt(sh, 10) + parseInt(sm || "0", 10) / 60;
  const endDec = parseInt(eh, 10) + parseInt(em || "0", 10) / 60;
  const nowDec = now.getHours() + now.getMinutes() / 60;
  return nowDec >= startDec && nowDec < endDec;
}

function getWaktuStatus(tanggalStr, waktuStr, now = new Date()) {
  if (!tanggalStr || !waktuStr || !waktuStr.includes("-")) return "SEKARANG";
  try {
    const datePart = String(tanggalStr).includes("T") ? String(tanggalStr).split("T")[0] : String(tanggalStr);
    const [startRaw, endRaw] = waktuStr.split("-");
    const [sh, sm] = startRaw.trim().replace(/\./g, ":").split(":");
    const [eh, em] = endRaw.trim().replace(/\./g, ":").split(":");

    const startTime = new Date(`${datePart}T00:00:00`);
    startTime.setHours(parseInt(sh, 10), parseInt(sm || "0", 10), 0, 0);

    const endTime = new Date(`${datePart}T00:00:00`);
    endTime.setHours(parseInt(eh, 10), parseInt(em || "0", 10), 59, 999);

    if (now < startTime) return "BELUM";
    if (now > endTime) return "TERLEWAT";
    return "SEKARANG";
  } catch {
    return "SEKARANG";
  }
}

function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove("show"), 3200);
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getInitials(name) {
  return String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");
}

function formatTimer(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatTanggalIndoShort(tglStr) {
  if (!tglStr) return "";
  const clean = String(tglStr).includes("T") ? String(tglStr).split("T")[0] : String(tglStr).split(" ")[0];
  const parts = clean.split("-");
  if (parts.length !== 3) return clean;
  const bulan = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agt", "Sep", "Okt", "Nov", "Des"];
  const idx = parseInt(parts[1], 10) - 1;
  return `${parts[2]} ${bulan[idx] || parts[1]} ${parts[0]}`;
}

function formatWibTime(isoStr) {
  if (!isoStr) return "";
  try {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return String(isoStr).replace("T", " ").substring(11, 16);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")} WIB`;
  } catch {
    return "";
  }
}

async function apiRequest(path, options = {}) {
  if (!API_URL) {
    throw new Error("URL server backend belum diatur. Buka Portal Penyiar → Pengaturan URL Server Backend.");
  }
  let token = "";
  try {
    const savedSession = JSON.parse(localStorage.getItem(STORAGE_KEYS.session) || "null");
    if (savedSession && savedSession.token) token = savedSession.token;
  } catch {}

  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== "/api/login") {
    try {
      localStorage.removeItem(STORAGE_KEYS.session);
    } catch {}
    throw new Error("Sesi login berakhir. Silakan login kembali.");
  }
  if (!res.ok && !data.status) {
    throw new Error(data.pesan || `HTTP ${res.status}`);
  }
  return data;
}

document.addEventListener("DOMContentLoaded", () => {
  const todayStr = getLocalDateStr();

  // === STATE DARI DATABASE REAL (ZERO DUMMY) ===
  let programList = [];
  let jadwalGlobalList = [];
  let chatList = [];
  let reviewList = [];
  let penyiarJadwalList = [];
  let penyiarRiwayatList = [];
  let adminPengajuanList = [];
  let adminPenyiarStats = [];

  let session = null;
  try {
    session = JSON.parse(localStorage.getItem(STORAGE_KEYS.session) || "null");
  } catch {}

  // === PENGATURAN URL SERVER BACKEND ===
  const apiBaseInput = document.getElementById("apiBaseInput");
  const apiBaseStatus = document.getElementById("apiBaseStatus");

  function syncApiStatusLabel() {
    if (apiBaseInput) apiBaseInput.value = API_URL;
    if (apiBaseStatus) {
      apiBaseStatus.textContent = API_URL
        ? `Terhubung ke: ${API_URL}`
        : "Belum diatur. Masukkan URL HTTPS backend Node.js kamu.";
    }
  }
  syncApiStatusLabel();

  document.getElementById("saveApiBaseBtn")?.addEventListener("click", () => {
    const val = (apiBaseInput?.value || "").trim().replace(/\/+$/, "");
    if (!val || !/^https?:\/\//i.test(val)) {
      showToast("Masukkan URL server yang valid (contoh: https://xxx.trycloudflare.com)");
      return;
    }
    API_URL = val;
    try {
      localStorage.setItem(STORAGE_KEYS.apiBase, API_URL);
    } catch {}
    syncApiStatusLabel();
    showToast("URL Server disimpan! Memuat data dari database...");
    refreshAllPublicData();
  });

  // === VIEW SWITCHER ===
  const portalActionBtn = document.getElementById("portalActionBtn");
  const portalActionLabel = document.getElementById("portalActionLabel");

  // === MULTI-ACCOUNT SAVED ACCOUNTS HELPER ===
  function loadSavedAccounts() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.savedAccounts) || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }

  function saveSavedAccounts(list) {
    try {
      localStorage.setItem(STORAGE_KEYS.savedAccounts, JSON.stringify(list));
    } catch {}
  }

  function upsertSavedAccount(acct) {
    if (!acct || !acct.id) return;
    const list = loadSavedAccounts().filter((a) => String(a.id) !== String(acct.id));
    list.unshift({
      id: acct.id,
      nama: acct.nama,
      universitas: acct.universitas || "Kampus Mitra",
      role: acct.role === "admin" ? "admin" : "user",
      tanggal_mulai: acct.tanggal_mulai || "",
      tanggal_selesai: acct.tanggal_selesai || "",
      token: acct.token || "",
    });
    saveSavedAccounts(list.slice(0, 8));
  }

  function removeSavedAccount(id) {
    const list = loadSavedAccounts().filter((a) => String(a.id) !== String(id));
    saveSavedAccounts(list);
    if (session && String(session.id) === String(id)) {
      session = null;
      try {
        localStorage.removeItem(STORAGE_KEYS.session);
      } catch {}
    }
    renderSavedAccounts();
  }

  function renderSavedAccounts() {
    const sec = document.getElementById("savedAccountsSection");
    const listEl = document.getElementById("savedAccountsList");
    const formWrap = document.getElementById("portalLoginFormWrap");
    const toggleBtn = document.getElementById("toggleLoginFormBtn");
    if (!sec || !listEl) return;

    const accounts = loadSavedAccounts();
    if (accounts.length === 0) {
      sec.hidden = true;
      if (formWrap) formWrap.hidden = false;
      return;
    }

    sec.hidden = false;
    if (formWrap) formWrap.hidden = true;
    if (toggleBtn) toggleBtn.textContent = "+ Masuk dengan akun lain";

    listEl.innerHTML = accounts
      .map((a) => {
        const isAdmin = a.role === "admin";
        const roleLabel = isAdmin ? "Administrator" : "Penyiar";
        return `
          <div class="saved-account-card">
            <button type="button" class="saved-account-main" data-quick-login="${escapeHtml(a.id)}">
              <div class="saved-account-avatar">${escapeHtml(getInitials(a.nama))}</div>
              <div class="saved-account-info">
                <strong>${escapeHtml(a.nama)}</strong>
                <span class="saved-account-role ${isAdmin ? "admin" : "user"}">${roleLabel}</span>
              </div>
            </button>
            <button type="button" class="saved-account-del" data-del-account="${escapeHtml(a.id)}" title="Hapus akun" aria-label="Hapus akun">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
        `;
      })
      .join("");

    listEl.querySelectorAll("[data-quick-login]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.getAttribute("data-quick-login");
        const found = loadSavedAccounts().find((x) => String(x.id) === String(targetId));
        if (!found) return;
        session = { ...found };
        try {
          localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(session));
        } catch {}
        showToast(`Masuk sebagai ${session.nama}`);
        switchAppView(session.role === "admin" ? "admin" : "penyiar");
      });
    });

    listEl.querySelectorAll("[data-del-account]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const targetId = btn.getAttribute("data-del-account");
        const found = loadSavedAccounts().find((x) => String(x.id) === String(targetId));
        if (!window.confirm(`Hapus akun "${found?.nama || ""}" dari daftar login cepat?`)) return;
        removeSavedAccount(targetId);
        showToast("Akun dihapus dari daftar perangkat.");
      });
    });
  }

  document.getElementById("toggleLoginFormBtn")?.addEventListener("click", () => {
    const formWrap = document.getElementById("portalLoginFormWrap");
    const toggleBtn = document.getElementById("toggleLoginFormBtn");
    if (!formWrap) return;
    formWrap.hidden = !formWrap.hidden;
    if (toggleBtn) {
      toggleBtn.textContent = formWrap.hidden
        ? "+ Login Akun Lain (Admin / Penyiar)"
        : "Sembunyikan Form Login";
    }
    if (!formWrap.hidden) document.getElementById("loginNama")?.focus();
  });

  // Migrate existing active session into saved accounts list automatically
  if (session && session.id) {
    upsertSavedAccount(session);
  }

  function syncAccountInfoUI() {
    if (!session) return;
    const pAvatar = document.getElementById("akunPenyiarAvatar");
    const pNama = document.getElementById("akunPenyiarNama");
    const pRole = document.getElementById("akunPenyiarRole");
    if (pAvatar) pAvatar.textContent = getInitials(session.nama);
    if (pNama) pNama.textContent = session.nama;
    if (pRole) pRole.textContent = `${session.role === "admin" ? "Administrator" : "Penyiar"} · ${session.universitas || "JB Radio"}`;
  }

  function switchAppView(viewName) {
    document.querySelectorAll(".app-view").forEach((v) => {
      v.classList.toggle("active", v.id === `view-${viewName}`);
    });

    if (viewName === "public") {
      portalActionLabel.textContent = session
        ? session.role === "admin"
          ? "Admin"
          : "Portal"
        : "Portal";
    } else {
      portalActionLabel.textContent = "Live";
    }

    if (viewName === "login") renderSavedAccounts();
    if (viewName === "penyiar") {
      syncAccountInfoUI();
      fetchPenyiarDashboard();
    }
    if (viewName === "admin") fetchAdminDashboard();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openPortalFromAnywhere() {
    const isPublicActive = document.getElementById("view-public").classList.contains("active");
    if (isPublicActive) {
      // Selalu tampilkan Portal Hub agar user bisa pilih akun tersimpan (Admin/Penyiar) atau login akun baru!
      switchAppView("login");
    } else {
      switchAppView("public");
    }
  }

  portalActionBtn.addEventListener("click", openPortalFromAnywhere);
  document.getElementById("mobilePortalBtn")?.addEventListener("click", openPortalFromAnywhere);

  document.getElementById("brandHomeBtn")?.addEventListener("click", () => switchAppView("public"));
  document.getElementById("backToPublicFromLogin")?.addEventListener("click", () => switchAppView("public"));

  // === LOGIN ASLI (NAMA + PASSWORD VIA /api/login) ===
  const togglePassBtn = document.getElementById("togglePassBtn");
  const loginPasswordInput = document.getElementById("loginPassword");
  togglePassBtn?.addEventListener("click", () => {
    const isPass = loginPasswordInput.type === "password";
    loginPasswordInput.type = isPass ? "text" : "password";
    togglePassBtn.style.color = isPass ? "var(--text)" : "var(--subtle)";
  });

  document.getElementById("portalLoginForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nama = document.getElementById("loginNama").value.trim();
    const password = loginPasswordInput.value;
    if (!nama || !password) {
      showToast("Nama Pengguna dan Password wajib diisi!");
      return;
    }

    const submitBtn = document.getElementById("loginSubmitBtn");
    submitBtn.disabled = true;
    submitBtn.textContent = "Memeriksa...";

    try {
      const json = await apiRequest("/api/login", {
        method: "POST",
        body: JSON.stringify({ nama, password }),
      });

      if (json.status === "sukses" && json.data) {
        session = {
          id: json.data.id,
          nama: json.data.nama,
          universitas: json.data.universitas || "Kampus Mitra",
          role: json.data.role === "admin" ? "admin" : "user",
          tanggal_mulai: json.data.tanggal_mulai || "",
          tanggal_selesai: json.data.tanggal_selesai || "",
          token: json.token || "",
        };
        try {
          localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(session));
        } catch {}
        upsertSavedAccount(session);
        loginPasswordInput.value = "";
        showToast(`Selamat datang, ${session.nama}!`);
        switchAppView(session.role === "admin" ? "admin" : "penyiar");
      } else {
        showToast(json.pesan || "Nama Pengguna atau Password salah.");
      }
    } catch (err) {
      showToast(err.message || "Gagal terhubung ke server backend.");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "MASUK PORTAL";
    }
  });

  function handleLogout() {
    if (!window.confirm("Yakin ingin keluar ke tampilan pendengar?")) return;
    session = null;
    try {
      localStorage.removeItem(STORAGE_KEYS.session);
    } catch {}
    stopOnAirTimer();
    const accModal = document.getElementById("accountModal");
    if (accModal) accModal.hidden = true;
    showToast("Berhasil keluar ke tampilan pendengar.");
    switchAppView("public");
  }

  document.getElementById("penyiarLogoutBtn")?.addEventListener("click", handleLogout);
  document.getElementById("penyiarAkunLogoutBtn")?.addEventListener("click", handleLogout);
  document.getElementById("adminLogoutBtn")?.addEventListener("click", handleLogout);
  document.getElementById("adminModalLogoutBtn")?.addEventListener("click", handleLogout);

  document.getElementById("penyiarBackToListenerBtn")?.addEventListener("click", () => switchAppView("public"));
  document.getElementById("adminBackToListenerBtn")?.addEventListener("click", () => {
    const accModal = document.getElementById("accountModal");
    if (accModal) accModal.hidden = true;
    switchAppView("public");
  });

  // Modal Akun Admin
  const accountModal = document.getElementById("accountModal");
  document.getElementById("adminAccountBtn")?.addEventListener("click", () => {
    if (!accountModal) return;
    const sub = document.getElementById("accountModalSub");
    if (sub && session) sub.textContent = `${session.nama} (Administrator)`;
    accountModal.hidden = false;
  });
  document.getElementById("closeAccountX")?.addEventListener("click", () => {
    if (accountModal) accountModal.hidden = true;
  });
  accountModal?.addEventListener("click", (e) => {
    if (e.target === accountModal) accountModal.hidden = true;
  });

  // Handler Ganti Password (untuk Penyiar & Admin)
  async function submitChangePassword(oldId, newId, confirmId, btnId, closeModal = false) {
    const oldEl = document.getElementById(oldId);
    const newEl = document.getElementById(newId);
    const confEl = document.getElementById(confirmId);
    const btn = document.getElementById(btnId);

    const password_lama = oldEl?.value || "";
    const password_baru = newEl?.value || "";
    const konfirmasi = confEl?.value || "";

    if (!password_lama || !password_baru) {
      showToast("Password lama dan password baru wajib diisi.");
      return;
    }
    if (password_baru.length < 4) {
      showToast("Password baru minimal 4 karakter.");
      return;
    }
    if (password_baru !== konfirmasi) {
      showToast("Konfirmasi password baru tidak cocok.");
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.textContent = "Menyimpan...";
    }
    try {
      const res = await apiRequest("/api/ganti-password", {
        method: "POST",
        body: JSON.stringify({ password_lama, password_baru }),
      });
      if (res.status === "sukses") {
        if (oldEl) oldEl.value = "";
        if (newEl) newEl.value = "";
        if (confEl) confEl.value = "";
        if (closeModal && accountModal) accountModal.hidden = true;
        showToast("Password berhasil diperbarui!");
      } else {
        showToast(res.pesan || "Gagal mengganti password.");
      }
    } catch (err) {
      showToast(err.message || "Gagal mengganti password.");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Simpan Password Baru";
      }
    }
  }

  document.getElementById("penyiarChangePassForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    submitChangePassword("pOldPass", "pNewPass", "pConfirmPass", "pChangePassBtn", false);
  });

  document.getElementById("adminChangePassForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    submitChangePassword("aOldPass", "aNewPass", "aConfirmPass", "aChangePassBtn", true);
  });

  // === AUDIO STREAMING ===
  const studioLayout = document.querySelector(".studio-layout");
  const audio = new Audio();
  audio.preload = "none";
  audio.volume = 0.9;

  let isPlaying = false;
  let isBuffering = false;
  let currentMobileView = "live";

  const playToggleBtn = document.getElementById("playToggleBtn");
  const miniPlayBtn = document.getElementById("miniPlayBtn");
  const miniPlayer = document.getElementById("miniPlayer");
  const miniIconPlay = document.getElementById("miniIconPlay");
  const miniIconPause = document.getElementById("miniIconPause");
  const penyiarPlayBtn = document.getElementById("penyiarPlayBtn");
  const penyiarIconPlay = document.getElementById("penyiarIconPlay");
  const penyiarIconPause = document.getElementById("penyiarIconPause");
  const penyiarIconLoading = document.getElementById("penyiarIconLoading");
  const vinylDisc = document.getElementById("vinylDisc");
  const equalizer = document.getElementById("equalizer");
  const iconPlay = document.getElementById("iconPlay");
  const iconPause = document.getElementById("iconPause");
  const iconLoading = document.getElementById("iconLoading");
  const streamStatus = document.getElementById("streamStatus");
  const volumeSlider = document.getElementById("volumeSlider");
  const volumeLabel = document.getElementById("volumeLabel");

  volumeSlider.value = "90";
  volumeLabel.textContent = "90%";

  function setExclusiveIcon(playEl, pauseEl, loadEl, playing, buffering) {
    if (playEl) {
      playEl.hidden = playing || buffering;
      playEl.style.display = !playing && !buffering ? "block" : "none";
    }
    if (pauseEl) {
      pauseEl.hidden = !playing || buffering;
      pauseEl.style.display = playing && !buffering ? "block" : "none";
    }
    if (loadEl) {
      loadEl.hidden = !buffering;
      loadEl.style.display = buffering ? "inline-block" : "none";
    }
  }

  function syncPlayerUI() {
    setExclusiveIcon(iconPlay, iconPause, iconLoading, isPlaying, isBuffering);
    setExclusiveIcon(penyiarIconPlay, penyiarIconPause, penyiarIconLoading, isPlaying, isBuffering);
    penyiarPlayBtn?.classList.toggle("playing", isPlaying);

    vinylDisc.classList.toggle("spinning", isPlaying);
    equalizer.classList.toggle("active", isPlaying);

    if (miniIconPlay && miniIconPause) {
      miniIconPlay.style.display = isPlaying ? "none" : "block";
      miniIconPause.style.display = isPlaying ? "block" : "none";
    }
    if (miniPlayer) {
      miniPlayer.hidden = !(isPlaying && currentMobileView !== "live");
    }

    if (isBuffering) {
      streamStatus.textContent = "Menghubungkan transmisi audio...";
    } else if (isPlaying) {
      streamStatus.textContent = "Mengudara langsung";
    } else {
      streamStatus.textContent = "Ketuk piringan untuk memutar siaran langsung";
    }
  }

  function togglePlayback() {
    if (!isPlaying && !isBuffering) {
      isBuffering = true;
      syncPlayerUI();
      audio.src = STREAM_URL;
      audio.load();
      audio
        .play()
        .then(() => {
          isBuffering = false;
          isPlaying = true;
          syncPlayerUI();
        })
        .catch(() => {
          isBuffering = false;
          isPlaying = false;
          syncPlayerUI();
          showToast("Stream sedang offline atau diblokir browser. Coba klik lagi.");
        });
    } else {
      audio.pause();
      audio.src = "";
      isBuffering = false;
      isPlaying = false;
      syncPlayerUI();
    }
  }

  playToggleBtn.addEventListener("click", togglePlayback);
  miniPlayBtn?.addEventListener("click", togglePlayback);
  penyiarPlayBtn?.addEventListener("click", togglePlayback);

  volumeSlider.addEventListener("input", (e) => {
    const pct = parseInt(e.target.value, 10);
    audio.volume = Math.max(0, Math.min(1, pct / 100));
    volumeLabel.textContent = `${pct}%`;
  });

  // === NAVIGATION PUBLIK ===
  function activateRightPanel(panelName) {
    document.querySelectorAll(".studio-tab").forEach((b) => {
      const active = b.dataset.panel === panelName;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll(".studio-panel").forEach((p) => {
      p.classList.toggle("active", p.id === `panel-${panelName}`);
    });
  }

  function setMobileView(viewName) {
    currentMobileView = viewName;
    if (studioLayout) studioLayout.dataset.mobileView = viewName;
    document.querySelectorAll(".mnav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.mobileTab === viewName);
    });
    if (viewName !== "live") activateRightPanel(viewName);
    syncPlayerUI();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  document.querySelectorAll(".studio-tab").forEach((btn) => {
    btn.addEventListener("click", () => activateRightPanel(btn.dataset.panel));
  });
  document.querySelectorAll(".mnav-btn").forEach((btn) => {
    btn.addEventListener("click", () => setMobileView(btn.dataset.mobileTab));
  });
  document.querySelectorAll("[data-mobile-goto]").forEach((btn) => {
    btn.addEventListener("click", () => setMobileView(btn.dataset.mobileGoto));
  });

  // === PUBLIC DATA FETCHING (100% DARI MYSQL API) ===
  let jadwalFilter = "today";

  async function refreshPublicSchedule() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const clockText = document.getElementById("liveClockText");
    if (clockText) clockText.textContent = `${hh}:${mm} WIB`;
    const todayInfoEl = document.getElementById("todayInfoText");
    if (todayInfoEl) todayInfoEl.textContent = `Hari ini: ${DAY_NAMES[now.getDay()]}, pukul ${hh}:${mm} WIB`;

    if (!API_URL) {
      document.getElementById("scheduleList").innerHTML =
        '<div class="empty-state">Server backend belum terhubung.<br/>Buka <strong>Portal Penyiar → ⚙️ Pengaturan URL Server Backend</strong> untuk menyambungkan ke database MySQL.</div>';
      return;
    }

    try {
      const [jadwalRes, globalRes] = await Promise.all([
        apiRequest("/api/jadwal"),
        apiRequest("/api/jadwal-global").catch(() => null),
      ]);
      programList = Array.isArray(jadwalRes.program) ? jadwalRes.program : [];
      jadwalGlobalList =
        globalRes && Array.isArray(globalRes.data)
          ? globalRes.data
          : Array.isArray(jadwalRes.jadwal_terisi)
            ? jadwalRes.jadwal_terisi
            : [];

      updateActiveBroadcastUI(now);
      renderPublicSchedule(now);
    } catch (err) {
      document.getElementById("scheduleList").innerHTML = `<div class="empty-state">Gagal memuat jadwal dari server (${escapeHtml(err.message)}).</div>`;
    }
  }

  function updateActiveBroadcastUI(now = new Date()) {
    const today = getLocalDateStr(now);
    const todaySlots = jadwalGlobalList.filter((item) => {
      const tgl = item.tanggal ? String(item.tanggal).split("T")[0] : "";
      return tgl === today;
    });

    const liveSlot = todaySlots.find((s) => s.status === "On Air");
    const timedSlot = todaySlots.find((s) => {
      const master = programList.find(
        (p) =>
          p.id === s.program_id ||
          String(p.program_siaran || "").toLowerCase().trim() === String(s.nama_acara || "").toLowerCase().trim()
      );
      return isCurrentlyOnAir(s.waktu, master?.jadwal, now);
    });
    const masterProg = programList.find((p) => isCurrentlyOnAir(p.waktu, p.jadwal, now));

    const titleEl = document.getElementById("activeShowTitle");
    const miniTitleEl = document.getElementById("miniShowTitle");
    const metaEl = document.getElementById("activeShowMeta");
    const genreEl = document.getElementById("activeShowGenre");

    const chosen = liveSlot || timedSlot;
    if (chosen) {
      const title = chosen.nama_acara || "JB RADIO - SUARA EDUKASI";
      const host = String(chosen.nama_penyiar || "JB RADIO").toUpperCase();
      titleEl.textContent = title;
      if (miniTitleEl) miniTitleEl.textContent = title;
      metaEl.textContent = `Penyiar: ${host} · ${chosen.waktu || ""} WIB`;
      genreEl.textContent = chosen.jenis_musik || "Jogja Belajar Radio";
    } else if (masterProg) {
      titleEl.textContent = masterProg.program_siaran;
      if (miniTitleEl) miniTitleEl.textContent = masterProg.program_siaran;
      metaEl.textContent = `Penyiar: JB RADIO · ${masterProg.waktu} WIB`;
      genreEl.textContent = masterProg.jenis_musik || "Edukasi & Hiburan";
    } else {
      titleEl.textContent = "JB RADIO - SUARA EDUKASI";
      if (miniTitleEl) miniTitleEl.textContent = "JB RADIO - SUARA EDUKASI";
      metaEl.textContent = "Penyiar: JB RADIO · Balai Tekkomdik DIY";
      genreEl.textContent = "Suara Edukasi & Hiburan DIY";
    }
  }

  function renderPublicSchedule(now = new Date()) {
    const container = document.getElementById("scheduleList");
    if (programList.length === 0) {
      container.innerHTML = '<div class="empty-state">Belum ada data program siaran di database.</div>';
      return;
    }

    const today = getLocalDateStr(now);
    const list =
      jadwalFilter === "today"
        ? programList.filter((p) => isScheduledForDay(p.jadwal, now))
        : programList;

    container.innerHTML = list
      .map((p) => {
        const assigned = jadwalGlobalList.find((g) => {
          const tgl = g.tanggal ? String(g.tanggal).split("T")[0] : "";
          return (
            tgl === today &&
            String(g.nama_acara || "").toLowerCase().trim() === String(p.program_siaran || "").toLowerCase().trim()
          );
        });
        const live = assigned?.status === "On Air" || isCurrentlyOnAir(p.waktu, p.jadwal, now);
        const host = assigned?.nama_penyiar ? String(assigned.nama_penyiar).toUpperCase() : "JB RADIO";
        return `
          <article class="prog-card ${live ? "active-now" : ""}">
            <div>
              ${live ? '<div class="onair-pill">● SEDANG SIARAN</div>' : ""}
              <div class="prog-top">
                <div class="prog-name">${escapeHtml(p.program_siaran)}</div>
                <span class="time-pill">${escapeHtml(p.waktu || "-")}</span>
              </div>
            </div>
            <div class="prog-footer">
              <span>🎙️ ${escapeHtml(host)} · ${escapeHtml(p.jenis_musik || "-")}</span>
              <span class="day-tag">${escapeHtml(p.jadwal || "SETIAP HARI")}</span>
            </div>
          </article>
        `;
      })
      .join("");
  }

  document.querySelectorAll("[data-jfilter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      jadwalFilter = btn.dataset.jfilter;
      document.querySelectorAll("[data-jfilter]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderPublicSchedule(new Date());
    });
  });

  // === LIVE CHAT / REQUEST LAGU (REAL API) ===
  async function refreshPublicChats() {
    if (!API_URL) return;
    try {
      const json = await apiRequest("/api/pesan/live");
      chatList = json.status === "sukses" && Array.isArray(json.data) ? json.data : [];
      renderChats();
    } catch {}
  }

  function renderChats() {
    const listEl = document.getElementById("chatList");
    const badgeEl = document.getElementById("chatCountBadge");
    const penyiarFeed = document.getElementById("penyiarChatFeed");
    if (badgeEl) badgeEl.textContent = String(chatList.length);

    const html =
      chatList.length === 0
        ? '<div class="empty-state">Belum ada pesan atau request lagu hari ini. Jadilah yang pertama!</div>'
        : chatList
            .map((c) => {
              const jam = formatWibTime(c.created_at);
              return `
                <div class="feed-card">
                  <div class="feed-top">
                    <div class="feed-author">
                      <div class="avatar-circle">${escapeHtml(getInitials(c.nama))}</div>
                      <div>
                        <strong>${escapeHtml(c.nama)}</strong>
                        <small>(${escapeHtml(c.wilayah)})</small>
                      </div>
                    </div>
                    <span class="feed-time">${escapeHtml(jam)}</span>
                  </div>
                  <p class="feed-body">${escapeHtml(c.pesan)}</p>
                </div>
              `;
            })
            .join("");

    if (listEl) listEl.innerHTML = html;
    if (penyiarFeed) penyiarFeed.innerHTML = html;
  }

  document.getElementById("chatForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const nama = document.getElementById("chatNama").value.trim();
    const wilayah = document.getElementById("chatWilayah").value.trim();
    const pesan = document.getElementById("chatPesan").value.trim();
    if (!nama || !wilayah || !pesan) return;

    try {
      const json = await apiRequest("/api/pesan/kirim", {
        method: "POST",
        body: JSON.stringify({ nama, wilayah, pesan }),
      });
      if (json.status === "sukses") {
        document.getElementById("chatPesan").value = "";
        showToast("Pesan & request berhasil tersimpan ke database studio!");
        refreshPublicChats();
      } else {
        showToast(json.pesan || "Gagal mengirim pesan.");
      }
    } catch (err) {
      showToast(err.message || "Gagal terhubung ke server.");
    }
  });

  // === ULASAN & RATING (REAL API) ===
  async function refreshPublicReviews() {
    if (!API_URL) return;
    try {
      const json = await apiRequest("/api/ulasan-publik");
      reviewList = json.status === "sukses" && Array.isArray(json.data) ? json.data : [];
      renderReviews();
    } catch {}
  }

  function renderReviews() {
    const listEl = document.getElementById("reviewList");
    const adminListEl = document.getElementById("adminUlasanList");
    const avgEl = document.getElementById("avgRatingText");
    const totalEl = document.getElementById("totalReviewText");
    const mobileSub = document.getElementById("mobileRatingSub");

    const avg =
      reviewList.length > 0
        ? (reviewList.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviewList.length).toFixed(1)
        : "0.0";

    if (avgEl) avgEl.textContent = avg;
    if (totalEl) totalEl.textContent = `${reviewList.length} ulasan pendengar`;
    if (mobileSub) mobileSub.textContent = `Nilai pengalaman mendengarkan (★ ${avg} · ${reviewList.length} ulasan)`;

    const html =
      reviewList.length === 0
        ? '<div class="empty-state">Belum ada ulasan di database.</div>'
        : reviewList
            .map((r) => {
              const ratingNum = Math.max(1, Math.min(5, Number(r.rating || 5)));
              const stars = "★".repeat(ratingNum) + "☆".repeat(5 - ratingNum);
              const tgl = r.created_at ? String(r.created_at).replace("T", " ").substring(0, 16) : "";
              return `
                <div class="feed-card">
                  <div class="feed-top">
                    <div class="feed-author">
                      <div class="avatar-circle">${escapeHtml(getInitials(r.nama_pendengar))}</div>
                      <div>
                        <strong>${escapeHtml(r.nama_pendengar)}</strong>
                        <small>· ${escapeHtml(tgl)}</small>
                      </div>
                    </div>
                    <span class="feed-stars">${stars}</span>
                  </div>
                  <p class="feed-body">"${escapeHtml(r.komentar)}"</p>
                </div>
              `;
            })
            .join("");

    if (listEl) listEl.innerHTML = html;
    if (adminListEl) adminListEl.innerHTML = html;
  }

  // MODAL ULASAN
  const reviewModal = document.getElementById("reviewModal");
  const ratingLabel = document.getElementById("ratingLabel");
  let selectedRating = 5;

  function renderStars() {
    document.querySelectorAll(".star-btn").forEach((btn) => {
      btn.classList.toggle("active", parseInt(btn.dataset.star, 10) <= selectedRating);
    });
    ratingLabel.textContent = `${selectedRating} dari 5 Bintang`;
  }

  document.querySelectorAll(".star-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedRating = parseInt(btn.dataset.star, 10);
      renderStars();
    });
  });

  const openReviewModal = () => (reviewModal.hidden = false);
  const closeReviewModal = () => (reviewModal.hidden = true);

  ["openReviewBtn", "openReviewBtnMobile", "openReviewBtn2"].forEach((id) => {
    document.getElementById(id)?.addEventListener("click", openReviewModal);
  });
  ["closeReviewBtn", "closeReviewX"].forEach((id) => {
    document.getElementById(id)?.addEventListener("click", closeReviewModal);
  });
  reviewModal.addEventListener("click", (e) => {
    if (e.target === reviewModal) closeReviewModal();
  });

  document.getElementById("reviewForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const nama_pendengar = document.getElementById("reviewNama").value.trim();
    const komentar = document.getElementById("reviewKomentar").value.trim();
    if (!nama_pendengar || !komentar) return;

    try {
      const json = await apiRequest("/api/ulasan", {
        method: "POST",
        body: JSON.stringify({ nama_pendengar, rating: selectedRating, komentar }),
      });
      if (json.status === "sukses") {
        document.getElementById("reviewNama").value = "";
        document.getElementById("reviewKomentar").value = "";
        selectedRating = 5;
        renderStars();
        closeReviewModal();
        showToast("Ulasan & rating berhasil tersimpan ke database!");
        refreshPublicReviews();
      } else {
        showToast(json.pesan || "Gagal menyimpan ulasan.");
      }
    } catch (err) {
      showToast(err.message || "Gagal terhubung ke server.");
    }
  });

  // =========================================================
  // PORTAL PENYIAR MAGANG (100% REAL MYSQL API)
  // =========================================================
  let onAirTimerId = null;
  let onAirSeconds = 0;
  let finishingRiwayatId = null;
  let ajukanType = "tambah";

  function stopOnAirTimer() {
    if (onAirTimerId) clearInterval(onAirTimerId);
    onAirTimerId = null;
    onAirSeconds = 0;
    const el = document.getElementById("penyiarTimer");
    if (el) el.textContent = "00:00:00";
  }

  function startOnAirTimer() {
    if (onAirTimerId) return;
    onAirTimerId = setInterval(() => {
      onAirSeconds++;
      const el = document.getElementById("penyiarTimer");
      if (el) el.textContent = formatTimer(onAirSeconds);
    }, 1000);
  }

  document.querySelectorAll("[data-ptab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.ptab;
      document.querySelectorAll("[data-ptab]").forEach((b) => b.classList.toggle("active", b.dataset.ptab === target));
      document.querySelectorAll('[id^="ppanel-"]').forEach((p) => p.classList.toggle("active", p.id === `ppanel-${target}`));
    });
  });

  document.querySelectorAll("[data-ajukan-type]").forEach((btn) => {
    btn.addEventListener("click", () => {
      ajukanType = btn.dataset.ajukanType;
      document.querySelectorAll("[data-ajukan-type]").forEach((b) => b.classList.toggle("active", b.dataset.ajukanType === ajukanType));
      document.getElementById("ajukanTambahFields").hidden = ajukanType !== "tambah";
      document.getElementById("ajukanGantiFields").hidden = ajukanType !== "ganti";
    });
  });

  async function fetchPenyiarDashboard() {
    if (!session) return;
    const cleanName = String(session.nama || "Penyiar").trim().toUpperCase();
    const cleanCampus = String(session.universitas || "Kampus Mitra").replace(/[\r\n]+/g, " ").trim().toUpperCase();
    document.getElementById("penyiarNamaTitle").textContent = cleanName;
    document.getElementById("penyiarKampusTitle").textContent = cleanCampus;
    const avatarEl = document.getElementById("penyiarAvatar");
    if (avatarEl) avatarEl.textContent = getInitials(cleanName);

    const magangEl = document.getElementById("penyiarMasaMagang");
    if (magangEl) {
      const mulai = formatTanggalIndoShort(session.tanggal_mulai);
      const selesai = formatTanggalIndoShort(session.tanggal_selesai);
      magangEl.textContent =
        mulai && selesai ? `🗓️ ${mulai} s/d ${selesai}` : "🗓️ Siklus Magang Aktif";
    }

    syncPushSubscriptionSilent();

    try {
      const [jadwalUserRes, riwayatRes, progRes] = await Promise.all([
        apiRequest(`/api/jadwal/${session.id}`),
        apiRequest(`/api/riwayat/${session.id}`),
        apiRequest("/api/jadwal"),
      ]);

      penyiarJadwalList = Array.isArray(jadwalUserRes.jadwal_terisi) ? jadwalUserRes.jadwal_terisi : [];
      penyiarRiwayatList = Array.isArray(riwayatRes.riwayat_selesai) ? riwayatRes.riwayat_selesai : [];
      if (Array.isArray(progRes.program)) programList = progRes.program;

      renderPenyiarDashboard();
      refreshPublicChats();
    } catch (err) {
      showToast(err.message || "Gagal memuat data penyiar dari server.");
    }
  }

  function renderPenyiarDashboard() {
    const today = getLocalDateStr();
    const nonSelesai = penyiarJadwalList.filter((s) => s.status_kehadiran !== "Selesai");
    // Pisahkan jadwal aktif (hari ini / mendatang / On Air / Pending) dari jadwal lama yang sudah terlewat
    const activeList = nonSelesai.filter((s) => {
      const tgl = s.tanggal ? String(s.tanggal).split("T")[0] : "";
      return s.status_kehadiran === "On Air" || s.status_kehadiran === "Pending" || !tgl || tgl >= today;
    });
    const expiredList = nonSelesai.filter((s) => {
      const tgl = s.tanggal ? String(s.tanggal).split("T")[0] : "";
      return s.status_kehadiran !== "On Air" && s.status_kehadiran !== "Pending" && tgl && tgl < today;
    });

    const currentLive = activeList.find((s) => s.status_kehadiran === "On Air");

    const onAirCard = document.getElementById("penyiarOnAirCard");
    const finishBtn = document.getElementById("penyiarFinishActiveBtn");
    if (currentLive) {
      onAirCard.classList.add("is-live");
      document.getElementById("penyiarOnAirBadge").textContent = "● On Air";
      document.getElementById("penyiarOnAirShow").textContent = currentLive.nama_acara || "Program Siaran";
      document.getElementById("penyiarOnAirSub").textContent = `${currentLive.waktu || "-"} WIB · Sesi sedang berlangsung`;
      finishBtn.hidden = false;
      finishBtn.onclick = () => openNaskahModal(currentLive);
      startOnAirTimer();
    } else {
      onAirCard.classList.remove("is-live");
      document.getElementById("penyiarOnAirBadge").textContent = "Standby";
      document.getElementById("penyiarOnAirShow").textContent = "Tidak ada sesi On Air aktif";
      document.getElementById("penyiarOnAirSub").textContent = "Pilih jadwal hari ini di bawah untuk mulai siaran.";
      finishBtn.hidden = true;
      stopOnAirTimer();
    }

    const jadwalEl = document.getElementById("penyiarJadwalList");
    if (activeList.length === 0) {
      jadwalEl.innerHTML = '<div class="empty-state">Tidak ada jadwal aktif hari ini atau mendatang.</div>';
    } else {
      jadwalEl.innerHTML = activeList
        .map((s) => {
          const status = s.status_kehadiran || "Proses";
          const statusWaktu = getWaktuStatus(s.tanggal, s.waktu);
          let statusClass = "proses";
          let btnLabel = "Mulai On Air";

          if (status === "On Air") {
            statusClass = "onair";
            btnLabel = "Akhiri Sesi";
          } else if (status === "Pending") {
            statusClass = "pending";
            btnLabel = "Pending";
          } else if (statusWaktu === "BELUM") {
            statusClass = "belum";
            btnLabel = "Belum Mulai";
          } else if (statusWaktu === "TERLEWAT") {
            statusClass = "expired";
            btnLabel = "Terlewat";
          }

          return `
            <article class="prog-card ${status === "On Air" ? "active-now" : ""}">
              <div class="prog-top">
                <div class="prog-name">${escapeHtml(s.nama_acara)}</div>
                <button type="button" class="status-action-btn ${statusClass}" data-toggle-riwayat="${s.id}">
                  ${btnLabel}
                </button>
              </div>
              <div class="prog-footer">
                <span>${escapeHtml(s.tanggal)} · ${escapeHtml(s.waktu)} WIB</span>
                <span class="day-tag">${escapeHtml(status)}</span>
              </div>
            </article>
          `;
        })
        .join("");

      jadwalEl.querySelectorAll("[data-toggle-riwayat]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = Number(btn.dataset.toggleRiwayat);
          const item = activeList.find((x) => Number(x.id) === id);
          if (!item) return;
          if (item.status_kehadiran === "Pending") {
            showToast("Jadwal masih menunggu persetujuan Admin.");
            return;
          }
          if (item.status_kehadiran === "On Air") {
            openNaskahModal(item);
            return;
          }
          // Disiplin jam siaran: tidak bisa On Air sebelum jamnya atau jika sudah terlewat
          const statusWaktu = getWaktuStatus(item.tanggal, item.waktu);
          if (statusWaktu === "BELUM") {
            showToast(`Belum waktunya! Siaran dijadwalkan pukul ${item.waktu} WIB.`);
            return;
          }
          if (statusWaktu === "TERLEWAT") {
            showToast("Waktu siaran sudah habis (terlewat). Tidak dapat memulai On Air.");
            return;
          }
          try {
            const json = await apiRequest("/api/update-status", {
              method: "POST",
              body: JSON.stringify({
                riwayat_id: item.id,
                status_kehadiran: "On Air",
                pengguna_id: session.id,
              }),
            });
            if (json.status === "sukses") {
              showToast("Status diubah menjadi On Air!");
              fetchPenyiarDashboard();
              refreshPublicSchedule();
            } else {
              showToast(json.pesan || "Gagal mengubah status.");
            }
          } catch (err) {
            showToast(err.message || "Gagal update status.");
          }
        });
      });
    }

    // Jadwal Terlewat (lama) dipisahkan rapi agar tidak menyangkut di jadwal aktif
    const expiredBox = document.getElementById("penyiarExpiredBox");
    const expiredSummary = document.getElementById("penyiarExpiredSummary");
    const expiredEl = document.getElementById("penyiarExpiredList");
    if (expiredBox && expiredEl && expiredSummary) {
      expiredBox.hidden = expiredList.length === 0;
      expiredSummary.textContent = `Jadwal Terlewat (${expiredList.length})`;
      expiredEl.innerHTML = expiredList
        .map(
          (s) => `
          <article class="prog-card">
            <div class="prog-top">
              <div class="prog-name">${escapeHtml(s.nama_acara)}</div>
              <span class="status-action-btn expired">Terlewat</span>
            </div>
            <div class="prog-footer">
              <span>${escapeHtml(s.tanggal)} · ${escapeHtml(s.waktu)} WIB</span>
            </div>
          </article>
        `
        )
        .join("");
    }

    const riwayatEl = document.getElementById("penyiarRiwayatList");
    if (penyiarRiwayatList.length === 0) {
      riwayatEl.innerHTML = '<div class="empty-state">Belum ada riwayat siaran selesai.</div>';
    } else {
      riwayatEl.innerHTML = penyiarRiwayatList
        .map((s) => {
          const catatanBersih = String(s.catatan_penyiar || "-")
            .replace(/Tgl:\s*[\d-]+\s*\|\s*/gi, "")
            .trim();
          const fileLink = s.file_laporan
            ? `<a href="${API_URL}/uploads/${encodeURIComponent(s.file_laporan)}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:6px;margin-top:8px;padding:7px 12px;border-radius:8px;background:#ecfdf5;border:1px solid #a7f3d0;color:#047857;font-size:12px;font-weight:700;text-decoration:none;">Buka Naskah (${escapeHtml(s.file_laporan)}) &rarr;</a>`
            : `<span style="display:inline-block;margin-top:6px;font-size:11.5px;color:#94a3b8;">Tidak ada file naskah</span>`;
          return `
            <div class="feed-card">
              <div class="feed-top">
                <strong style="color:#022c22;">${escapeHtml(s.nama_acara)}</strong>
                <span class="status-action-btn selesai">Selesai</span>
              </div>
              <p class="feed-body">${escapeHtml(s.tanggal)} · ${escapeHtml(s.waktu)} WIB<br/>${escapeHtml(catatanBersih || "-")}</p>
              ${fileLink}
            </div>
          `;
        })
        .join("");
    }

    const progSelect = document.getElementById("ajukanProgram");
    if (progSelect) {
      progSelect.innerHTML = programList
        .map((p) => `<option value="${p.id}">${escapeHtml(p.program_siaran)} (${escapeHtml(p.waktu)})</option>`)
        .join("");
    }
    const tglInput = document.getElementById("ajukanTanggal");
    if (tglInput && !tglInput.value) tglInput.value = todayStr;

    const lamaSelect = document.getElementById("ajukanJadwalLama");
    if (lamaSelect) {
      const eligible = activeList.filter((s) => s.status_kehadiran !== "Pending");
      lamaSelect.innerHTML =
        eligible.length > 0
          ? eligible
              .map((s) => `<option value="${s.jadwal_id_master || s.jadwal_id}">${escapeHtml(s.nama_acara)} (${escapeHtml(s.tanggal)})</option>`)
              .join("")
          : '<option value="">Tidak ada jadwal aktif untuk diganti</option>';
    }
  }

  // Modal Upload Naskah (Base64 ke /api/submit-laporan-naskah-saja)
  const naskahModal = document.getElementById("naskahModal");
  function openNaskahModal(item) {
    finishingRiwayatId = item.id;
    document.getElementById("naskahShowLabel").textContent = `Acara: ${item.nama_acara || "Siaran"}`;
    naskahModal.hidden = false;
  }
  const closeNaskahModal = () => (naskahModal.hidden = true);
  document.getElementById("closeNaskahBtn")?.addEventListener("click", closeNaskahModal);
  document.getElementById("closeNaskahX")?.addEventListener("click", closeNaskahModal);

  document.getElementById("naskahForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fileInput = document.getElementById("naskahFileInput");
    const file = fileInput.files?.[0];
    if (!file) {
      showToast("Pilih file naskah siaran (PDF/DOC) terlebih dahulu!");
      return;
    }

    try {
      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const json = await apiRequest("/api/submit-laporan-naskah-saja", {
        method: "POST",
        body: JSON.stringify({
          riwayat_id: String(finishingRiwayatId),
          naskah_nama: file.name,
          naskah_data: base64,
        }),
      });

      if (json.status === "sukses") {
        fileInput.value = "";
        closeNaskahModal();
        stopOnAirTimer();
        showToast("Laporan naskah berhasil diunggah ke server & database!");
        fetchPenyiarDashboard();
        refreshPublicSchedule();
      } else {
        showToast(json.pesan || "Gagal menyimpan laporan.");
      }
    } catch (err) {
      showToast(err.message || "Gagal mengunggah naskah.");
    }
  });

  // Pengajuan Jadwal Baru / Ganti Jadwal (Real API)
  document.getElementById("penyiarAjukanForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!session) return;
    const catatan_penyiar = document.getElementById("ajukanCatatan").value.trim();
    if (!catatan_penyiar) return;

    try {
      if (ajukanType === "tambah") {
        const tanggal_siaran = document.getElementById("ajukanTanggal").value || todayStr;
        const program_siaran_id = Number(document.getElementById("ajukanProgram").value);
        const json = await apiRequest("/api/tambah-jadwal-mobile", {
          method: "POST",
          body: JSON.stringify({
            pengguna_id: session.id,
            tanggal_siaran,
            program_siaran_id,
            catatan_penyiar,
          }),
        });
        showToast(json.pesan || "Pengajuan jadwal terkirim ke Admin!");
      } else {
        const jadwal_lama_id = Number(document.getElementById("ajukanJadwalLama").value);
        if (!jadwal_lama_id) {
          showToast("Pilih jadwal aktif yang ingin diganti.");
          return;
        }
        const json = await apiRequest("/api/ganti-jadwal-mobile", {
          method: "POST",
          body: JSON.stringify({
            pengguna_id: session.id,
            jadwal_lama_id,
            catatan_penyiar,
          }),
        });
        showToast(json.pesan || "Pengajuan ganti jadwal terkirim ke Admin!");
      }
      document.getElementById("ajukanCatatan").value = "";
      fetchPenyiarDashboard();
    } catch (err) {
      showToast(err.message || "Gagal mengirim pengajuan.");
    }
  });

  document.getElementById("penyiarOpenCalBtn")?.addEventListener("click", () => {
    switchAppView("public");
    setMobileView("jadwal");
    activateRightPanel("jadwal");
  });

  // =========================================================
  // PANEL ADMINISTRATOR (100% REAL MYSQL API)
  // =========================================================
  document.querySelectorAll("[data-atab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.atab;
      document.querySelectorAll("[data-atab]").forEach((b) => b.classList.toggle("active", b.dataset.atab === target));
      document.querySelectorAll('[id^="apanel-"]').forEach((p) => p.classList.toggle("active", p.id === `apanel-${target}`));
    });
  });

  async function fetchAdminDashboard() {
    try {
      const [ulasanRes, statRes, progRes, globalRes, pengajuanRes] = await Promise.all([
        apiRequest("/api/admin/ulasan"),
        apiRequest("/api/admin/penyiar-statistik"),
        apiRequest("/api/jadwal"),
        apiRequest("/api/jadwal-global"),
        apiRequest("/api/admin/pengajuan-list"),
      ]);

      reviewList = Array.isArray(ulasanRes.data) ? ulasanRes.data : [];
      adminPenyiarStats = (Array.isArray(statRes.data) ? statRes.data : [])
        .filter((p) => String(p.nama || "").trim().toLowerCase() !== "admin")
        .map((p) => ({
          ...p,
          nama: String(p.nama || "").trim(),
          universitas: String(p.universitas || "Kampus Mitra").replace(/[\r\n]+/g, " ").trim() || "Kampus Mitra",
        }));
      programList = Array.isArray(progRes.program) ? progRes.program : [];
      jadwalGlobalList = Array.isArray(globalRes.data) ? globalRes.data : [];
      adminPengajuanList = Array.isArray(pengajuanRes.data) ? pengajuanRes.data : [];

      renderAdminDashboard();
    } catch (err) {
      showToast(err.message || "Gagal memuat data Admin dari database.");
    }
  }

  function renderAdminDashboard() {
    const avg =
      reviewList.length > 0
        ? (reviewList.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviewList.length).toFixed(1)
        : "0.0";

    document.getElementById("adminStatRating").textContent = avg;
    document.getElementById("adminStatUlasan").textContent = String(reviewList.length);
    document.getElementById("adminStatPending").textContent = String(adminPengajuanList.length);
    document.getElementById("adminStatPenyiar").textContent = String(adminPenyiarStats.length);

    // 1. Pengajuan Pending
    const pengajuanEl = document.getElementById("adminPengajuanList");
    if (adminPengajuanList.length === 0) {
      pengajuanEl.innerHTML = '<div class="empty-state">Tidak ada pengajuan jadwal pending saat ini. ✅</div>';
    } else {
      pengajuanEl.innerHTML = adminPengajuanList
        .map(
          (item) => `
          <div class="feed-card">
            <div class="feed-top">
              <strong>🎙️ ${escapeHtml(item.nama_penyiar)}</strong>
              <span class="time-pill">📅 ${escapeHtml(item.tanggal)}</span>
            </div>
            <p class="feed-body">📻 ${escapeHtml(item.nama_acara)} (${escapeHtml(item.waktu)})<br/>📝 "${escapeHtml(item.catatan_penyiar)}"</p>
            <div class="approval-actions">
              <button type="button" class="btn-approve" data-approve-j="${item.jadwal_id}" data-approve-r="${item.riwayat_id}">Setujui ✓</button>
              <button type="button" class="btn-reject" data-reject-j="${item.jadwal_id}" data-reject-r="${item.riwayat_id}">Tolak ✕</button>
            </div>
          </div>
        `
        )
        .join("");

      pengajuanEl.querySelectorAll("[data-approve-j]").forEach((btn) => {
        btn.addEventListener("click", () => prosesPengajuan(Number(btn.dataset.approveJ), Number(btn.dataset.approveR), "Setuju"));
      });
      pengajuanEl.querySelectorAll("[data-reject-j]").forEach((btn) => {
        btn.addEventListener("click", () => prosesPengajuan(Number(btn.dataset.rejectJ), Number(btn.dataset.rejectR), "Tolak"));
      });
    }

    // 2. Select Penyiar & Program (100% dari MySQL)
    const selPenyiar = document.getElementById("adminSelectPenyiar");
    if (selPenyiar) {
      selPenyiar.innerHTML = adminPenyiarStats
        .map((p) => `<option value="${p.id}">${escapeHtml(p.nama)} (${escapeHtml(p.universitas || "Kampus Mitra")})</option>`)
        .join("");
    }
    const selProg = document.getElementById("adminSelectProgram");
    if (selProg) {
      selProg.innerHTML = programList
        .map((p) => `<option value="${p.id}">${escapeHtml(p.program_siaran)} (${escapeHtml(p.waktu)})</option>`)
        .join("");
    }
    const adminTgl = document.getElementById("adminTanggal");
    if (adminTgl && !adminTgl.value) adminTgl.value = todayStr;

    // 3. Rekap Penyiar
    renderAdminPenyiarList();

    // 4. Kalender Monitoring
    const filterTgl = document.getElementById("adminFilterTanggal");
    if (filterTgl && !filterTgl.value) filterTgl.value = todayStr;
    renderAdminKalender(filterTgl.value || todayStr);

    renderReviews();
  }

  async function prosesPengajuan(jadwal_id, riwayat_id, aksi) {
    try {
      const json = await apiRequest("/api/admin/proses-pengajuan", {
        method: "POST",
        body: JSON.stringify({ jadwal_id, riwayat_id, aksi }),
      });
      showToast(json.pesan || `Pengajuan di-${aksi}.`);
      fetchAdminDashboard();
    } catch (err) {
      showToast(err.message || "Gagal memproses pengajuan.");
    }
  }

  function renderAdminPenyiarList() {
    const q = (document.getElementById("adminSearchPenyiar")?.value || "").toLowerCase();
    const list = adminPenyiarStats.filter(
      (p) =>
        String(p.nama || "").toLowerCase().includes(q) ||
        String(p.universitas || "").toLowerCase().includes(q)
    );

    const el = document.getElementById("adminPenyiarList");
    if (list.length === 0) {
      el.innerHTML = '<div class="empty-state">Tidak ada data penyiar dari database.</div>';
      return;
    }

    el.innerHTML = list
      .map((p) => {
        const total = Number(p.total_siaran_selesai || 0);
        return `
          <div class="feed-card">
            <div class="feed-top">
              <div class="feed-author">
                <div class="avatar-circle">${escapeHtml(getInitials(p.nama))}</div>
                <div>
                  <strong>${escapeHtml(p.nama)}</strong>
                  <small>${escapeHtml(p.universitas || "Kampus Mitra")}</small>
                </div>
              </div>
              <span class="status-action-btn ${total > 0 ? "selesai" : "pending"}">
                ${total > 0 ? `Aktif · ${total} Sesi` : "Belum Siaran"}
              </span>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function renderAdminKalender(targetDate) {
    const el = document.getElementById("adminKalenderList");
    el.innerHTML = programList
      .map((p) => {
        const found = jadwalGlobalList.find((g) => {
          const tgl = g.tanggal ? String(g.tanggal).split("T")[0] : "";
          return (
            tgl === targetDate &&
            String(g.nama_acara || "").toLowerCase().trim() === String(p.program_siaran || "").toLowerCase().trim()
          );
        });
        return `
          <article class="prog-card ${found ? "active-now" : ""}">
            <div class="prog-top">
              <div class="prog-name">${escapeHtml(p.program_siaran)}</div>
              <span class="time-pill">${escapeHtml(p.waktu)}</span>
            </div>
            <div class="prog-footer">
              <span>🎙️ ${escapeHtml(found ? found.nama_penyiar : "Belum Ditugaskan")}</span>
              <span class="day-tag">${escapeHtml(found ? found.status : "Kosong")}</span>
            </div>
          </article>
        `;
      })
      .join("");
  }

  document.getElementById("adminSearchPenyiar")?.addEventListener("input", renderAdminPenyiarList);
  document.getElementById("adminFilterTanggal")?.addEventListener("change", (e) => renderAdminKalender(e.target.value));

  document.getElementById("adminTetapkanForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pengguna_id = Number(document.getElementById("adminSelectPenyiar").value);
    const tanggal_siaran = document.getElementById("adminTanggal").value;
    const program_siaran_id = Number(document.getElementById("adminSelectProgram").value);
    if (!pengguna_id || !tanggal_siaran || !program_siaran_id) return;

    try {
      const json = await apiRequest("/api/admin/tambah-jadwal", {
        method: "POST",
        body: JSON.stringify({ pengguna_id, tanggal_siaran, program_siaran_id }),
      });
      showToast(json.pesan || "Jadwal berhasil ditetapkan!");
      if (json.status === "sukses") fetchAdminDashboard();
    } catch (err) {
      showToast(err.message || "Gagal menetapkan jadwal.");
    }
  });

  // Auto-fill tanggal default untuk form Auto-Jadwal
  const autoTglInput = document.getElementById("autoTanggalMulai");
  if (autoTglInput && !autoTglInput.value) {
    autoTglInput.value = getLocalDateStr();
  }

  document.getElementById("adminAutoJadwalForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const tanggal_mulai = document.getElementById("autoTanggalMulai").value;
    const jumlah_hari = Number(document.getElementById("autoJumlahHari").value || 1);
    const jam_kerja_saja = document.getElementById("autoJamKerja").value === "true";
    const submitBtn = document.getElementById("autoJadwalSubmitBtn");
    const resultEl = document.getElementById("autoJadwalResult");
    if (!tanggal_mulai) return;

    submitBtn.disabled = true;
    submitBtn.textContent = "Menyusun Jadwal Adil...";

    try {
      const json = await apiRequest("/api/admin/auto-jadwal", {
        method: "POST",
        body: JSON.stringify({ tanggal_mulai, jumlah_hari, jam_kerja_saja }),
      });
      showToast(json.pesan || "Auto-penjadwalan selesai!");

      if (resultEl) {
        if (json.status === "sukses" && Array.isArray(json.detail) && json.detail.length > 0) {
          resultEl.hidden = false;
          resultEl.innerHTML = `
            <div class="auto-sched-summary">${escapeHtml(json.pesan)}</div>
            <div class="auto-sched-list">
              ${json.detail
                .map(
                  (d) => `
                  <div class="auto-sched-item">
                    <div>
                      <strong>${escapeHtml(d.penyiar)}</strong>
                      <span>${escapeHtml(d.program)}</span>
                    </div>
                    <div class="auto-sched-meta">
                      <span class="auto-sched-time">${escapeHtml(d.tanggal)} · ${escapeHtml(d.waktu)}</span>
                      <span class="auto-sched-count">${d.beban_sebelum}x → ${d.beban_sesudah}x</span>
                    </div>
                  </div>
                `
                )
                .join("")}
            </div>
          `;
        } else {
          resultEl.hidden = false;
          resultEl.innerHTML = `<div class="auto-sched-summary">${escapeHtml(json.pesan || "Tidak ada slot kosong.")}</div>`;
        }
      }

      if (json.status === "sukses") {
        fetchAdminDashboard();
        refreshPublicSchedule();
      }
    } catch (err) {
      showToast(err.message || "Gagal membuat jadwal otomatis.");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Buat Jadwal Otomatis Sekarang";
    }
  });

  document.getElementById("adminResetJadwalBtn")?.addEventListener("click", async () => {
    const ok = window.confirm(
      "Yakin ingin menghapus SEMUA jadwal & riwayat siaran lama?\n\nAkun penyiar, program siaran, pesan, dan ulasan tetap aman."
    );
    if (!ok) return;

    const btn = document.getElementById("adminResetJadwalBtn");
    btn.disabled = true;
    btn.textContent = "Menghapus...";
    try {
      const json = await apiRequest("/api/admin/reset-jadwal", { method: "POST" });
      showToast(json.pesan || "Semua jadwal & riwayat berhasil dihapus!");
      const resultEl = document.getElementById("autoJadwalResult");
      if (resultEl) {
        resultEl.hidden = true;
        resultEl.innerHTML = "";
      }
      if (json.status === "sukses") {
        fetchAdminDashboard();
        refreshPublicSchedule();
      }
    } catch (err) {
      showToast(err.message || "Gagal menghapus jadwal.");
    } finally {
      btn.disabled = false;
      btn.textContent = "Hapus Semua";
    }
  });

  // === PWA INSTALL & SERVICE WORKER ===
  const installCard = document.getElementById("installAppCard");
  const installBtn = document.getElementById("installAppBtn");
  let deferredInstallPrompt = null;

  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  if (isStandalone && installCard) {
    installCard.hidden = true;
  }

  if ("serviceWorker" in navigator) {
    let swRefreshing = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (swRefreshing) return;
      swRefreshing = true;
      window.location.reload();
    });
    navigator.serviceWorker
      .register("./sw.js", { updateViaCache: "none" })
      .then((reg) => {
        reg.update().catch(() => {});
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") {
            reg.update().catch(() => {});
          }
        });
      })
      .catch(() => {});
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (installCard && !isStandalone) installCard.hidden = false;
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    if (installCard) installCard.hidden = true;
    showToast("Aplikasi JB Radio berhasil terpasang di perangkat Anda!");
  });

  installBtn?.addEventListener("click", async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      if (choice && choice.outcome === "accepted") {
        showToast("Memasang aplikasi JB Radio...");
      }
      return;
    }

    const ua = navigator.userAgent || "";
    const isIOS = /iPhone|iPad|iPod/i.test(ua);
    if (isIOS) {
      window.alert(
        "Cara Install JB Radio di iPhone/iPad:\n\n1. Ketuk tombol Share (ikon kotak panah ke atas) di bawah Safari.\n2. Pilih 'Add to Home Screen' (Tambahkan ke Layar Utama).\n3. Ketuk 'Add'."
      );
    } else {
      window.alert(
        "Cara Install JB Radio:\n\n1. Ketuk menu titik tiga (⋮) di pojok kanan atas browser.\n2. Pilih 'Install app' atau 'Tambahkan ke layar utama'.\n3. Ketuk 'Install'."
      );
    }
  });

  // === WEB PUSH NOTIFICATION SUBSCRIPTION (Untuk Pengingat Siaran) ===
  function urlBase64ToUint8Array(base64String) {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  const enablePushBtn = document.getElementById("penyiarEnablePushBtn");

  async function syncPushSubscriptionSilent() {
    if (!session || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (!sub) return;
      const res = await apiRequest("/api/push/subscribe", {
        method: "POST",
        body: JSON.stringify({ subscription: sub.toJSON ? sub.toJSON() : sub, silent: true }),
      });
      if (res && res.status === "sukses" && enablePushBtn) {
        enablePushBtn.textContent = "Notif Aktif";
      }
    } catch {
      // Abaikan error silent sync
    }
  }

  enablePushBtn?.addEventListener("click", async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      showToast("Browser ini belum mendukung Push Notification. Install app ke Layar Utama terlebih dahulu.");
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        showToast("Izin notifikasi ditolak. Aktifkan di pengaturan browser/HP.");
        return;
      }

      enablePushBtn.textContent = "Menghubungkan...";
      const keyRes = await apiRequest("/api/push/public-key");
      if (!keyRes || keyRes.status !== "sukses" || !keyRes.publicKey) {
        enablePushBtn.textContent = "Aktifkan Notif";
        showToast("Kunci notifikasi (VAPID) belum diatur di Vercel.");
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyRes.publicKey),
        });
      }

      const saveRes = await apiRequest("/api/push/subscribe", {
        method: "POST",
        body: JSON.stringify({ subscription: sub.toJSON ? sub.toJSON() : sub }),
      });

      if (saveRes.status === "sukses") {
        enablePushBtn.textContent = "Notif Aktif";
        showToast("Notifikasi siaran aktif! Cek pop-up notifikasi di HP kamu.");
      } else {
        enablePushBtn.textContent = "Aktifkan Notif";
        showToast(saveRes.pesan || "Gagal menyimpan langganan notifikasi.");
      }
    } catch (err) {
      enablePushBtn.textContent = "Aktifkan Notif";
      showToast(err.message || "Gagal mengaktifkan notifikasi.");
    }
  });

  // === ANTI-ZOOM GLOBAL (iOS Safari, Android Chrome, Xiaomi/Samsung Browser) ===
  document.addEventListener("gesturestart", (e) => e.preventDefault(), { passive: false });
  document.addEventListener("gesturechange", (e) => e.preventDefault(), { passive: false });
  document.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
      }
    },
    { passive: false }
  );
  let lastTouchEndTime = 0;
  document.addEventListener(
    "touchend",
    (e) => {
      const now = Date.now();
      const tag = (e.target && e.target.tagName) || "";
      if (now - lastTouchEndTime <= 300 && !["INPUT", "TEXTAREA", "SELECT", "BUTTON", "A"].includes(tag)) {
        e.preventDefault();
      }
      lastTouchEndTime = now;
    },
    { passive: false }
  );

  // === INIT ===
  function refreshAllPublicData() {
    refreshPublicSchedule();
    refreshPublicChats();
    refreshPublicReviews();
  }

  syncPlayerUI();
  switchAppView("public");
  refreshAllPublicData();
  setInterval(refreshPublicSchedule, 30000);
  setInterval(refreshPublicChats, 5000);
});
