/**
 * Core helper Tumpu: Supabase client, autentikasi, role guard, upload foto,
 * toast, formatter, lightbox, dan Bottom Navigation Bar.
 */
(function () {
  const cfg = window.TUMPU_CONFIG || {};
  let mainClient = null;
  let secondaryClient = null;

  function isConfigured() {
    if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) return false;
    if (
      cfg.SUPABASE_URL.includes("YOUR_PROJECT_ID") ||
      cfg.SUPABASE_ANON_KEY.includes("YOUR_SUPABASE_ANON_KEY")
    ) {
      return false;
    }
    return true;
  }

  function getSupabase() {
    if (mainClient) return mainClient;
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      throw new Error("Supabase JS SDK belum termuat.");
    }
    mainClient = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
    return mainClient;
  }

  /**
   * Secondary Supabase client dengan persistSession: false.
   * Dipakai Admin di kelola_akun.html saat memanggil auth.signUp()
   * agar sesi login Admin yang sedang aktif tidak ter-logout / terganti.
   */
  function getSecondarySupabase() {
    if (secondaryClient) return secondaryClient;
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      throw new Error("Supabase JS SDK belum termuat.");
    }
    secondaryClient = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: "tumpu-secondary-auth-none"
      }
    });
    return secondaryClient;
  }

  function registerSW() {
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("./sw.js").catch((err) => {
          console.warn("Service worker gagal didaftarkan:", err);
        });
      });
    }
  }

  async function getCurrentSessionAndProfile() {
    if (!isConfigured()) {
      return { session: null, user: null, profile: null, unconfigured: true };
    }
    const sb = getSupabase();
    const { data, error } = await sb.auth.getSession();
    if (error || !data || !data.session) {
      return { session: null, user: null, profile: null, unconfigured: false };
    }

    const user = data.session.user;
    let profile = null;
    try {
      const { data: profData, error: profError } = await sb
        .from("profiles")
        .select("id, nama_lengkap, role, email, cabang")
        .eq("id", user.id)
        .single();
      if (!profError && profData) {
        profile = profData;
      }
    } catch (e) {
      console.warn("Gagal membaca profil:", e);
    }

    if (!profile) {
      profile = {
        id: user.id,
        nama_lengkap: user.user_metadata?.nama_lengkap || user.email?.split("@")[0] || "Pengguna",
        role: user.user_metadata?.role === "admin" ? "admin" : "user",
        email: user.email || "",
        cabang: user.user_metadata?.cabang || ""
      };
    }

    return { session: data.session, user, profile, unconfigured: false };
  }

  async function requireAuth(options = {}) {
    const { adminOnly = false } = options;
    const ctx = await getCurrentSessionAndProfile();

    if (ctx.unconfigured) {
      showToast("Supabase belum dikonfigurasi. Isi config.js terlebih dahulu.", "error", 5000);
      if (!location.pathname.endsWith("login.html")) {
        setTimeout(() => {
          location.replace("login.html");
        }, 600);
      }
      return null;
    }

    if (!ctx.session || !ctx.user) {
      location.replace("login.html");
      return null;
    }

    if (adminOnly && ctx.profile.role !== "admin") {
      showToast("Halaman ini hanya dapat diakses oleh Admin (Manajer / BA).", "error");
      setTimeout(() => {
        location.replace("index.html");
      }, 600);
      return null;
    }

    return ctx;
  }

  async function signOut() {
    try {
      if (isConfigured()) {
        await getSupabase().auth.signOut();
      }
    } catch (err) {
      console.warn("Gagal signOut dari Supabase:", err);
    } finally {
      try {
        sessionStorage.clear();
      } catch (e) {}
      try {
        localStorage.clear();
      } catch (e) {}
      location.replace("login.html");
    }
  }

  /**
   * Upload file foto ke bucket publik Supabase Storage (default: bukti-laporan).
   * Mengembalikan { path, publicUrl }.
   */
  async function uploadPhoto(file, folder) {
    if (!file) throw new Error("File foto wajib dipilih.");
    const sb = getSupabase();
    const bucket = cfg.STORAGE_BUCKET || "bukti-laporan";

    const maxBytes = 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      throw new Error("Ukuran foto maksimal 10 MB.");
    }

    const compressed = await compressImageIfNeeded(file);
    const ext = (compressed.name && compressed.name.split(".").pop()) || "jpg";
    const safeExt = ["jpg", "jpeg", "png", "webp"].includes(ext.toLowerCase()) ? ext.toLowerCase() : "jpg";
    const randomPart = Math.random().toString(36).slice(2, 8);
    const filePath = `${folder}/${Date.now()}_${randomPart}.${safeExt}`;

    const { error: uploadError } = await sb.storage
      .from(bucket)
      .upload(filePath, compressed, {
        cacheControl: "3600",
        upsert: false,
        contentType: compressed.type || "image/jpeg"
      });

    if (uploadError) {
      throw new Error("Gagal upload foto: " + uploadError.message);
    }

    const { data: pubData } = sb.storage.from(bucket).getPublicUrl(filePath);
    return { path: filePath, publicUrl: pubData.publicUrl };
  }

  /**
   * Kompresi ringan di sisi klien untuk foto kamera HP yang besar (> 1.2 MB).
   */
  function compressImageIfNeeded(file) {
    return new Promise((resolve) => {
      if (!file.type || !file.type.startsWith("image/") || file.size <= 1.2 * 1024 * 1024) {
        resolve(file);
        return;
      }

      const reader = new FileReader();
      reader.onerror = () => resolve(file);
      reader.onload = (ev) => {
        const img = new Image();
        img.onerror = () => resolve(file);
        img.onload = () => {
          const maxDim = 1600;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                resolve(file);
                return;
              }
              const newName = file.name.replace(/\.[^.]+$/, "") + ".jpg";
              resolve(new File([blob], newName, { type: "image/jpeg" }));
            },
            "image/jpeg",
            0.8
          );
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function showToast(message, type = "info", duration = 3200) {
    let container = document.getElementById("tumpu-toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "tumpu-toast-container";
      document.body.appendChild(container);
    }

    const styles = {
      success: "bg-teal-700 text-white",
      error: "bg-rose-600 text-white",
      warning: "bg-amber-500 text-white",
      info: "bg-slate-900 text-white"
    };

    const el = document.createElement("div");
    el.className = `tumpu-toast flex items-center gap-2.5 ${styles[type] || styles.info}`;
    el.textContent = message;
    container.appendChild(el);

    setTimeout(() => {
      el.style.transition = "opacity 0.2s ease, transform 0.2s ease";
      el.style.opacity = "0";
      el.style.transform = "translateY(-6px)";
      setTimeout(() => el.remove(), 220);
    }, duration);
  }

  function formatRupiah(value) {
    const num = Number(value || 0);
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(num);
  }

  function formatDateTime(isoString) {
    if (!isoString) return "-";
    const d = new Date(isoString);
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(d);
  }

  function formatDateInputToday() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getStatusBadge(status) {
    const norm = (status || "Pending").toLowerCase();
    if (norm === "disetujui") {
      return `<span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">Disetujui</span>`;
    }
    if (norm === "ditolak") {
      return `<span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">Ditolak</span>`;
    }
    return `<span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">Pending</span>`;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /**
   * Render Bottom Navigation Bar.
   * Item Kelola Akun hanya muncul jika role === "admin".
   */
  function renderBottomNav(activeKey, role) {
    const existing = document.getElementById("tumpu-bottom-nav");
    if (!existing) return;

    const items = [
      {
        key: "beranda",
        href: "index.html",
        label: "Beranda",
        icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5.5v-6.5h-5V21H4a1 1 0 01-1-1v-9.5z"/></svg>`
      },
      {
        key: "lapor",
        href: "lapor.html",
        label: "Lapor",
        icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>`
      },
      {
        key: "riwayat",
        href: "riwayat.html",
        label: "Riwayat",
        icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5h6m-6 4h6m-6 4h4M7 3h10a2 2 0 012 2v14a2 2 0 01-2 2H7a2 2 0 01-2-2V5a2 2 0 012-2z"/></svg>`
      },
      {
        key: "operasional",
        href: "operasional.html",
        label: "Operasional",
        icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h10"/></svg>`
      }
    ];

    if (role === "admin") {
      items.push({
        key: "kelola_akun",
        href: "kelola_akun.html",
        label: "Akun",
        icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"/></svg>`
      });
    }

    existing.className = "bottom-nav";
    existing.innerHTML = `
      <nav aria-label="Navigasi utama" class="grid ${role === "admin" ? "grid-cols-5" : "grid-cols-4"} px-1 pt-1.5">
        ${items
          .map((item) => {
            const isActive = item.key === activeKey;
            return `
              <a href="${item.href}"
                 class="flex flex-col items-center justify-center min-h-[48px] rounded-xl py-1 px-1 transition ${
                   isActive ? "text-[#0F766E] font-bold" : "text-slate-500 hover:text-slate-800 font-medium"
                 }">
                <span class="flex items-center justify-center w-8 h-7 rounded-full ${
                  isActive ? "bg-teal-50" : ""
                }">${item.icon}</span>
                <span class="text-[11px] leading-tight mt-0.5 truncate max-w-full">${item.label}</span>
              </a>
            `;
          })
          .join("")}
      </nav>
    `;
  }

  /**
   * Modal lightbox sederhana untuk melihat bukti foto ukuran penuh.
   */
  function openImageModal(url, caption = "Bukti Foto") {
    let modal = document.getElementById("tumpu-image-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "tumpu-image-modal";
      modal.className =
        "fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm hidden items-center justify-center p-4";
      modal.innerHTML = `
        <div class="relative w-full max-w-lg bg-slate-900 rounded-2xl overflow-hidden shadow-2xl">
          <div class="flex items-center justify-between px-4 py-3 text-white border-b border-white/10">
            <span id="tumpu-modal-caption" class="text-sm font-semibold truncate"></span>
            <button type="button" id="tumpu-modal-close" class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white" aria-label="Tutup">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
            </button>
          </div>
          <div class="bg-black flex items-center justify-center max-h-[75vh] overflow-auto">
            <img id="tumpu-modal-img" src="" alt="Preview" class="max-w-full max-h-[75vh] object-contain" />
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeImageModal();
      });
      modal.querySelector("#tumpu-modal-close").addEventListener("click", closeImageModal);
    }

    modal.querySelector("#tumpu-modal-caption").textContent = caption;
    modal.querySelector("#tumpu-modal-img").src = url;
    modal.classList.remove("hidden");
    modal.classList.add("flex");
  }

  function closeImageModal() {
    const modal = document.getElementById("tumpu-image-modal");
    if (!modal) return;
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }

  /**
   * Helper preview foto untuk input file.
   */
  function bindPhotoPreview(inputEl, previewContainerEl, imgEl, infoEl) {
    if (!inputEl) return;
    inputEl.addEventListener("change", () => {
      const file = inputEl.files && inputEl.files[0];
      if (!file) {
        previewContainerEl?.classList.add("hidden");
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (imgEl) imgEl.src = ev.target.result;
        if (infoEl) {
          const kb = Math.round(file.size / 1024);
          infoEl.textContent = `${file.name} (${kb > 1024 ? (kb / 1024).toFixed(1) + " MB" : kb + " KB"})`;
        }
        previewContainerEl?.classList.remove("hidden");
      };
      reader.readAsDataURL(file);
    });
  }

  /**
   * Helper dropdown options.
   */
  function populateSelect(selectEl, items, placeholder) {
    if (!selectEl) return;
    const opts = [];
    if (placeholder) {
      opts.push(`<option value="">${escapeHtml(placeholder)}</option>`);
    }
    items.forEach((item) => {
      opts.push(`<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`);
    });
    selectEl.innerHTML = opts.join("");
  }

  window.Tumpu = {
    isConfigured,
    getSupabase,
    getSecondarySupabase,
    registerSW,
    getCurrentSessionAndProfile,
    requireAuth,
    signOut,
    uploadPhoto,
    showToast,
    formatRupiah,
    formatDateTime,
    formatDateInputToday,
    getStatusBadge,
    escapeHtml,
    renderBottomNav,
    openImageModal,
    closeImageModal,
    bindPhotoPreview,
    populateSelect
  };

  registerSW();
})();
