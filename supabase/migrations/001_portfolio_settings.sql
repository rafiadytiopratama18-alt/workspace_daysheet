-- ============================================================================
-- Daysheet Portofolio - Supabase Migration (Admin Settings & Cover Storage)
-- Jalankan seluruh script ini di Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

-- 1. Tabel pengaturan portofolio (card, warna background, top 3 layar PC)
create table if not exists public.portfolio_settings (
  id text primary key default 'main',
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Baris default 'main'
insert into public.portfolio_settings (id, settings)
values ('main', '{}'::jsonb)
on conflict (id) do nothing;

-- Trigger otomatis perbarui kolom updated_at
create or replace function public.set_portfolio_settings_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_portfolio_settings_updated_at on public.portfolio_settings;
create trigger trg_portfolio_settings_updated_at
before update on public.portfolio_settings
for each row
execute function public.set_portfolio_settings_updated_at();

-- 2. Aktifkan Row Level Security (RLS)
-- Publik hanya boleh READ (SELECT). Write/Update hanya lewat server (service_role).
alter table public.portfolio_settings enable row level security;

drop policy if exists "Public can read portfolio settings" on public.portfolio_settings;
create policy "Public can read portfolio settings"
on public.portfolio_settings
for select
to anon, authenticated
using (true);

-- 3. Storage bucket publik untuk upload foto sampul card & layar PC
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'portfolio-covers',
  'portfolio-covers',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
)
on conflict (id) do update
set
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'];

-- Policy publik read-only untuk gambar di bucket portfolio-covers
drop policy if exists "Public can view portfolio covers" on storage.objects;
create policy "Public can view portfolio covers"
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'portfolio-covers');
