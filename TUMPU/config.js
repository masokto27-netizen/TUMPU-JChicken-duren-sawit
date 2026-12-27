/**
 * Konfigurasi Utama Tumpu (JChicken)
 *
 * Ganti nilai SUPABASE_URL dan SUPABASE_ANON_KEY dengan kredensial proyek Supabase Anda:
 * Dashboard Supabase -> Project Settings -> API -> Project URL & anon/publishable key.
 */
window.TUMPU_CONFIG = {
  SUPABASE_URL: "https://obdusxjlbzmkwdoabycs.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_ZohtLSYoAtR7aYPuC8m_1Q_UIM50EQU",
  STORAGE_BUCKET: "bukti-laporan",
  APP_NAME: "Tumpu",
  BRAND_NAME: "JChicken",
  BRANCHES: [
    "JChicken UI",
    "Cibinong",
    "Kramat Jati",
    "Pejaten",
    "Priuk",
    "Sunter",
    "Cempaka Putih"
  ],
  WASTE_CATEGORIES: ["Daging", "Sayuran", "Benda Lainnya"],
  WASTE_UNITS: ["KG", "PCS", "ML"],
  TF_CATEGORIES: [
    "Daging",
    "Sayuran",
    "Minuman",
    "Bumbu & Saus",
    "Packaging",
    "Benda Lainnya"
  ],
  TF_UNITS: ["KG", "PCS", "ML", "PACK", "BOTOL"],
  MEAL_TYPES: ["Daging", "Snack", "Minuman"],
  MEAL_UNITS: ["PCS", "Porsi"],
  SALES_TYPES: ["Sales BIG ORDER", "Reservasi", "KOL"]
};
