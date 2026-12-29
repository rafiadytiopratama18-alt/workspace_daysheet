-- ============================================================================
-- Daysheet Portofolio - Supabase Migration (Admin Settings)
-- Jalankan script ini di Supabase Dashboard -> SQL Editor -> Run
-- Catatan: Upload foto sampul memakai Cloudflare R2 (binding PORTFOLIO_R2)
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

-- 2. Aktifkan Row Level Security (RLS) & Grant Privileges
-- Publik hanya boleh READ (SELECT). Write/Update hanya lewat server (service_role).
grant usage on schema public to anon, authenticated, service_role;
grant select on table public.portfolio_settings to anon, authenticated;
grant select, insert, update, delete on table public.portfolio_settings to service_role;

alter table public.portfolio_settings enable row level security;

drop policy if exists "Public can read portfolio settings" on public.portfolio_settings;
create policy "Public can read portfolio settings"
on public.portfolio_settings
for select
to anon, authenticated
using (true);
