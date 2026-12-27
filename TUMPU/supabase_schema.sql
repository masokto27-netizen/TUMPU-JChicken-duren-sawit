-- ============================================================================
-- Skema Database Supabase untuk Tumpu (JChicken)
-- Jalankan script ini di Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Tabel profiles (menyimpan role & nama_lengkap tiap user Supabase Auth)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nama_lengkap text not null,
  email text,
  role text not null default 'user' check (role in ('admin', 'user')),
  cabang text,
  created_at timestamptz not null default now()
);

-- 2. Tabel laporan_waste
create table if not exists public.laporan_waste (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  nama_pelapor text,
  kategori text not null,
  nama_barang text not null,
  jumlah numeric(12, 2) not null,
  satuan text not null,
  alasan text not null,
  foto_url text not null,
  status_verifikasi text not null default 'Pending' check (status_verifikasi in ('Pending', 'Disetujui', 'Ditolak')),
  verified_by text,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

-- 3. Tabel laporan_tf (TF In/Out)
create table if not exists public.laporan_tf (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  nama_pelapor text,
  jenis_tf text not null check (jenis_tf in ('TF In', 'TF Out')),
  kategori text not null,
  nama_barang text not null,
  jumlah numeric(12, 2) not null,
  satuan text not null,
  cabang_tujuan text not null,
  status_tf text not null,
  catatan text,
  foto_url text not null,
  status_verifikasi text not null default 'Pending' check (status_verifikasi in ('Pending', 'Disetujui', 'Ditolak')),
  verified_by text,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

-- 4. Tabel laporan_meal (Meal Karyawan)
create table if not exists public.laporan_meal (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  nama_pelapor text,
  jenis text not null,
  keterangan text not null,
  jumlah integer not null,
  satuan text not null,
  foto_url text not null,
  status_verifikasi text not null default 'Pending' check (status_verifikasi in ('Pending', 'Disetujui', 'Ditolak')),
  verified_by text,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

-- 5. Tabel laporan_sales (Sales Khusus)
create table if not exists public.laporan_sales (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  nama_pelapor text,
  jenis_sales text not null,
  nama_customer text not null,
  nominal numeric(14, 2) not null,
  qty_paket integer not null,
  catatan text,
  foto_url text not null,
  status_verifikasi text not null default 'Pending' check (status_verifikasi in ('Pending', 'Disetujui', 'Ditolak')),
  verified_by text,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

-- Helper function: cek apakah user saat ini adalah admin
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Aktifkan Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.laporan_waste enable row level security;
alter table public.laporan_tf enable row level security;
alter table public.laporan_meal enable row level security;
alter table public.laporan_sales enable row level security;

-- Policy profiles
drop policy if exists "profiles_select_self_or_admin" on public.profiles;
create policy "profiles_select_self_or_admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_insert_admin" on public.profiles;
create policy "profiles_insert_admin" on public.profiles
  for insert with check (public.is_admin() or id = auth.uid());

drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin" on public.profiles
  for update using (public.is_admin());

-- Policy laporan_waste
drop policy if exists "waste_select" on public.laporan_waste;
create policy "waste_select" on public.laporan_waste
  for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "waste_insert" on public.laporan_waste;
create policy "waste_insert" on public.laporan_waste
  for insert with check (user_id = auth.uid());
drop policy if exists "waste_update_admin" on public.laporan_waste;
create policy "waste_update_admin" on public.laporan_waste
  for update using (public.is_admin());

-- Policy laporan_tf
drop policy if exists "tf_select" on public.laporan_tf;
create policy "tf_select" on public.laporan_tf
  for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "tf_insert" on public.laporan_tf;
create policy "tf_insert" on public.laporan_tf
  for insert with check (user_id = auth.uid());
drop policy if exists "tf_update_admin" on public.laporan_tf;
create policy "tf_update_admin" on public.laporan_tf
  for update using (public.is_admin());

-- Policy laporan_meal
drop policy if exists "meal_select" on public.laporan_meal;
create policy "meal_select" on public.laporan_meal
  for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "meal_insert" on public.laporan_meal;
create policy "meal_insert" on public.laporan_meal
  for insert with check (user_id = auth.uid());
drop policy if exists "meal_update_admin" on public.laporan_meal;
create policy "meal_update_admin" on public.laporan_meal
  for update using (public.is_admin());

-- Policy laporan_sales
drop policy if exists "sales_select" on public.laporan_sales;
create policy "sales_select" on public.laporan_sales
  for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "sales_insert" on public.laporan_sales;
create policy "sales_insert" on public.laporan_sales
  for insert with check (user_id = auth.uid());
drop policy if exists "sales_update_admin" on public.laporan_sales;
create policy "sales_update_admin" on public.laporan_sales
  for update using (public.is_admin());

-- 6. Storage Bucket publik: bukti-laporan
insert into storage.buckets (id, name, public)
values ('bukti-laporan', 'bukti-laporan', true)
on conflict (id) do nothing;

drop policy if exists "bukti_laporan_public_read" on storage.objects;
create policy "bukti_laporan_public_read" on storage.objects
  for select using (bucket_id = 'bukti-laporan');

drop policy if exists "bukti_laporan_auth_upload" on storage.objects;
create policy "bukti_laporan_auth_upload" on storage.objects
  for insert with check (bucket_id = 'bukti-laporan' and auth.role() = 'authenticated');

-- ============================================================================
-- Setelah membuat user admin pertama kali via Authentication -> Users di Supabase,
-- jalankan contoh query berikut (ganti UUID & email):
--
-- insert into public.profiles (id, nama_lengkap, email, role, cabang)
-- values ('UUID-USER-ADMIN', 'Nama Manajer', 'admin@jchicken.id', 'admin', 'JChicken UI');
-- ============================================================================
